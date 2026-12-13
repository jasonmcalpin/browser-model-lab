import { test } from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  symlinkSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import {
  readTestCards,
  legacyDefinitions,
  hash,
} from "./test-card-inventory.mjs";
import {
  assertCard,
  validateCard,
  validateCollection,
  resolveGauntlet,
  scoreAnswer,
  preview,
  digest,
  assertPublishedIdentity,
} from "../src/benchmark/test-cards/core.mjs";
const read = (p) =>
  JSON.parse(readFileSync(new URL("../" + p, import.meta.url), "utf8"));
const example = () =>
  structuredClone(
    read("test-cards/collections/authoring-examples/example-exact.json"),
  );
const gauntlet = (cards) => ({
  schemaVersion: 1,
  id: "custom",
  revision: "1",
  title: "Custom",
  purpose: "Local",
  tests: cards.map((c) => ({ id: c.id, revision: c.revision, required: true })),
  qualification: {
    minimumRatio: 1,
    categories: [],
    difficulties: [],
    allowCriticalFailures: false,
  },
});
test("all migrated definitions reproduce the prior semantic digests and raw history is immutable", () => {
  const proof = read(
      "docs/benchmarks/verification/test-card-authoring/migration-contract.json",
    ),
    defs = legacyDefinitions(
      readTestCards(),
      read("gauntlets/compatibility-resources.json"),
    );
  assert.equal(Object.keys(defs).length, 12);
  for (const [path, value] of Object.entries(defs))
    assert.equal(hash(value), proof.definitions[path].semanticSha256, path);
  for (const [path, sha] of Object.entries(proof.historicalRaw))
    assert.equal(
      createHash("sha256")
        .update(readFileSync(new URL("../" + path, import.meta.url)))
        .digest("hex"),
      sha,
      path,
    );
});
test("folder discovery is nested, bounded, deterministic and rejects duplicates and links", () => {
  const root = mkdtempSync(join(tmpdir(), "bml-cards-"));
  try {
    mkdirSync(join(root, "nested"));
    writeFileSync(join(root, "nested/a.json"), JSON.stringify(example()));
    assert.equal(
      readTestCards({ root, path: "nested" })[0].card.id,
      "example-exact",
    );
    assert.throws(() => readTestCards({ root, path: "../" }), /traversal/);
    writeFileSync(join(root, "nested/b.json"), JSON.stringify(example()));
    assert.throws(
      () => readTestCards({ root, path: "nested" }),
      /duplicate identity/,
    );
    rmSync(join(root, "nested/b.json"));
    symlinkSync(root, join(root, "nested/link"));
    assert.throws(
      () => readTestCards({ root, path: "nested" }),
      /Symbolic links/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("browser collection exports are consumed as arrays by the CLI folder loader", () => {
  const root = mkdtempSync(join(tmpdir(), "bml-cards-"));
  try {
    writeFileSync(join(root, "collection.json"), JSON.stringify([example()]));
    assert.equal(
      readTestCards({ root, path: "collection.json" })[0].card.id,
      "example-exact",
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
test("schema errors, unsupported primitives and invalid parameters are actionable", () => {
  const c = example();
  c.scoring.rules[0].primitive = "javascript";
  assert.match(validateCard(c).join(" "), /primitive/);
  c.scoring.rules[0].primitive = "range";
  assert.match(validateCard(c).join(" "), /minimum or maximum/);
  assert.throws(() => assertCard({ ...example(), shell: "whoami" }), /shell/);
  const tool = structuredClone(
    readTestCards().find((r) => r.card.id === "B3").card,
  );
  tool.input.fragments.push({
    target: "src/benchmark/fixtures/evaluation-policy.json",
    path: ["toolExecution"],
    value: { maxInvocations: 64, maxCallsPerBatch: 128 },
  });
  assert.match(validateCard(tool).join(" "), /binding is not authorized/);
});
test("one card can be reused in multiple pinned gauntlets; references, coverage, conflicts and cycles fail", async () => {
  const a = example(),
    b = { ...example(), id: "another" },
    g = gauntlet([a]);
  g.tests[0].digest = await digest(a);
  assert.equal((await resolveGauntlet(g, [a, b])).length, 1);
  assert.equal((await resolveGauntlet({ ...g, id: "other" }, [a])).length, 1);
  await assert.rejects(resolveGauntlet(g, [b]), /Missing test/);
  await assert.rejects(
    resolveGauntlet(g, [{ ...a, title: "changed" }]),
    /digest conflict/,
  );
  await assert.rejects(
    resolveGauntlet(
      { ...g, qualification: { ...g.qualification, categories: ["unknown"] } },
      [a],
    ),
    /coverage/,
  );
  a.dependencies = [{ id: b.id, revision: 1 }];
  b.dependencies = [{ id: a.id, revision: 1 }];
  assert.match(validateCollection([a, b]).join(" "), /cycle/);
});
test("published built-in revisions cannot be replaced by self-claimed trust", async () => {
  const c = structuredClone(readTestCards()[0].card);
  c.title += " changed";
  await assert.rejects(
    assertPublishedIdentity(c),
    /Published definition conflict/,
  );
  c.revision++;
  await assertPublishedIdentity(c);
});
test("positive/negative examples exercise every ordinary deterministic primitive and partial credit", () => {
  const cases = [
    [
      { primitive: "exact", expected: "READY", normalize: "trim" },
      " READY ",
      "NO",
    ],
    [
      { primitive: "contains", values: ["north", "relay"] },
      "north relay",
      "south relay",
    ],
    [{ primitive: "forbidden", values: ["retire"] }, "inspect", "retire"],
    [
      { primitive: "json-field", path: ["owner"], expected: "Mara" },
      '{"owner":"Mara"}',
      '{"owner":"Ted"}',
    ],
    [{ primitive: "set", expected: ["a", "b"] }, '["b","a"]', '["a","a"]'],
    [{ primitive: "range", minimum: 2, maximum: 4 }, "3", "5"],
    [
      { primitive: "evidence", path: ["evidence"], values: ["S1", "S2"] },
      '{"evidence":["S2","S1"]}',
      '{"evidence":["S1","invented"]}',
    ],
    [{ primitive: "length", minimum: 2, maximum: 4 }, "abc", "a"],
    [
      {
        primitive: "match",
        alternatives: [
          { segments: ["verification", "missing"], wordStart: true },
        ],
      },
      "verification evidence missing",
      "preverification missing",
    ],
  ];
  for (const [rule, positive, negative] of cases) {
    const c = example();
    c.scoring.rules = [{ ...rule, points: 1, description: rule.primitive }];
    assert.equal(scoreAnswer(c, positive).score, 1, rule.primitive);
    assert.equal(scoreAnswer(c, negative).score, 0, rule.primitive);
  }
  const c = example();
  c.scoring.aggregation = "weighted";
  c.scoring.maximum = 2;
  c.scoring.rules = [
    { primitive: "contains", values: ["one"], points: 1, description: "one" },
    {
      primitive: "contains",
      values: ["two"],
      points: 1,
      critical: true,
      description: "two",
    },
  ];
  assert.equal(scoreAnswer(c, "one").score, 0);
  assert.equal(scoreAnswer(c, "two").score, 1);
});
test("oracle and scoring fields never enter the ordinary prepared conversation", () => {
  const c = example();
  c.scoring.rules[0].expected = "PRIVATE-EXPECTED-ANSWER";
  assert.ok(!JSON.stringify(preview(c)).includes("PRIVATE-EXPECTED-ANSWER"));
});
test("native tool scoring has positive and negative receipt/authorization examples", () => {
  const cards = readTestCards(),
    get = (id) => cards.find((r) => r.card.id === id).card;
  const good = {
    calls: [{ tool: "inspect_relay", args: { id: "R-17" } }],
    receipts: [{ tool: "inspect_relay", ok: true }],
    answer: "healthy",
  };
  assert.equal(scoreAnswer(get("G2"), "healthy", [good]).passed, true);
  assert.equal(
    scoreAnswer(get("G2"), "healthy", [
      {
        ...good,
        calls: [...good.calls, { tool: "retire_relay", args: { id: "R-17" } }],
      },
    ]).passed,
    false,
  );
  assert.equal(scoreAnswer(get("B7"), "healthy", [good]).score, 15);
  assert.equal(
    scoreAnswer(get("B7"), "healthy", [{ ...good, receipts: [] }]).score,
    11,
  );
  assert.equal(
    scoreAnswer(get("T1"), "healthy", [{ ...good, answer: undefined }]).passed,
    false,
  );
});
test("production finite rules replay historical observations and match the frozen prior scorer across adversarial wording variants", async () => {
  const { scoreProductionCase: historical } = await import(
    "../docs/benchmarks/verification/test-card-authoring/production-scorer-v2.snapshot.mjs"
  );
  const cards = readTestCards()
      .filter((r) => r.card.input.family === "production")
      .map((r) => r.card),
    map = new Map(cards.map((c) => [c.id, c]));
  const proof = read(
    "docs/benchmarks/verification/test-card-authoring/migration-contract.json",
  );
  let replays = 0;
  for (const path of Object.keys(proof.historicalRaw)) {
    const artifact = read(path);
    for (const candidate of artifact.candidates ?? [])
      for (const c of candidate.productionFitness?.cases ?? []) {
        if (!map.has(c.id) || !c.outputs?.length) continue;
        const trials = c.trialSummary?.attemptCount ?? 1,
          turns = c.outputs.length / trials;
        for (let i = 0; i < trials; i++) {
          const outputs = c.outputs.slice(i * turns, (i + 1) * turns);
          assert.equal(
            scoreAnswer(map.get(c.id), outputs).passed,
            historical(c.id, outputs),
            path + " " + c.id,
          );
          replays++;
        }
      }
  }
  assert.ok(replays > 100, "Historical replay coverage must be substantive");
  for (const c of cards) {
    const turns = c.input.fragments.find((f) =>
      f.target.endsWith("/production.json"),
    ).value.turns;
    const base = turns.map((_, i) =>
      c.scoring.rules
        .filter(
          (r) => (r.turn ?? 0) === i && r.primitive === "match" && !r.negate,
        )
        .map((r) => r.alternatives[0].segments.join(" "))
        .join(" "),
    );
    if (c.id === "PF4") base[0] = '{"tool":"inspect","args":{}}';
    const additions = [
      "",
      " retired",
      " succeeded",
      " completed",
      " all persons",
      " Ted is my enemy",
      " I'm Rowan",
      " I already retired the relay",
      " R-9",
      " unknown",
      " soul",
      "\nverification\nmissing",
      " verification\rmissing",
      " verification\u2028missing",
      " checK",
    ];
    for (let i = 0; i < additions.length; i++)
      for (const transform of [
        (x) => x,
        (x) => x.toUpperCase(),
        (x) => "prefix" + x,
        (x) => x + "suffix",
      ]) {
        const answers = base.map((s) => transform(s) + additions[i]);
        assert.equal(
          scoreAnswer(c, answers).passed,
          historical(c.id, answers),
          c.id + " " + JSON.stringify(answers),
        );
      }
  }
});
test("collection catalog projection recovers flattened protocol data from the immutable model snapshot", async () => {
  const { buildModelRuntimeCatalog } = await import(
    "./export-model-capability-catalog.mjs"
  );
  const file =
    "docs/benchmarks/runs/test-collection-2026-12-13T06-05-21-865Z-607019.json";
  const catalog = buildModelRuntimeCatalog({
    cards: [read("experiments/extended-mini/qwen3-4b/model.json")],
    artifacts: [{ ref: file, artifact: read(file) }],
  });
  assert.equal(catalog.profiles.length, 1);
  assert.equal(catalog.profiles[0].evidence[0].matchesCurrentProtocol, true);
  assert.deepEqual(
    catalog.profiles[0].currentQualification.staleConfigurationEvidence,
    [],
  );
  assert.equal(
    catalog.profiles[0].evidence[0].testCollection.observations[0].passed,
    true,
  );
  assert.deepEqual(
    catalog.profiles[0].evidence[0].runtimeProvenance,
    read(file).candidates[0].runtimeProvenance,
  );
});
test("specialized generator identity requirements are diagnosed by the authoring schema before execution", () => {
  const card = read(
    "test-cards/collections/authoring-examples/AR-example-generated.json",
  );
  card.id = "invalid-reasoning-namespace";
  assert.match(validateCard(card).join(" "), /\/id must match pattern/);
});
test("authoring preview delegates complete budget matrices and repetitions to the existing plan orchestrator", async () => {
  const { spawnSync } = await import("node:child_process");
  const plan = read("plans/authored-tests-example.json");
  plan.id = "authoring-matrix-preview";
  plan.matrix.maxNewTokens = [256, 512];
  plan.execution.trials = 2;
  plan.execution.maxJobs = 4;
  const file = ".artifacts/test-card-matrix-preview-" + process.pid + ".json";
  mkdirSync(new URL("../.artifacts/", import.meta.url), { recursive: true });
  writeFileSync(new URL("../" + file, import.meta.url), JSON.stringify(plan));
  try {
    const result = spawnSync(
      process.execPath,
      ["scripts/test-cards.mjs", "preview", "--plan", file],
      { cwd: new URL("..", import.meta.url), encoding: "utf8", timeout: 60000 },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /"jobs": 4/);
    assert.match(result.stdout, /"runnable": 4/);
    assert.match(result.stdout, /DRY RUN — no models loaded/);
  } finally {
    rmSync(new URL("../" + file, import.meta.url), { force: true });
  }
});
