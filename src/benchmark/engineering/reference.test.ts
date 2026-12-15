import { it as test, expect } from "vitest";
const it =
  process.env.BML_ENGINEERING_ISOLATION_TESTS === "1" ? test : test.skip;
import { readFile, readdir } from "node:fs/promises";
import { EngineeringWorkspace } from "./workspace";
import { assess } from "./acceptance";
import { runEngineering } from "./execution";
import { replayEngineeringArtifact } from "./replay";
import policy from "../../../gauntlets/engineering/policy.json";
import {
  assertCard,
  resolveEngineering,
  preview,
} from "../test-cards/core.mjs";
import { parseModelTurn } from "../scoring";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
import type { GenerationResult } from "../types";
const root = new URL("../../../", import.meta.url);
const load = async (p: string) =>
  JSON.parse(await readFile(new URL(p, root), "utf8"));
it("independently verifies both starting architectures and all ideal reference stages, including alternative fixtures", async () => {
  const embedded = assertCard(
    await load("test-cards/builtin/engineering/ENG-evolution.json"),
  );
  if (embedded.input.kind !== "engineering") throw Error("fixture");
  for (const kind of ["embedded", "defined"]) {
    const c = resolveEngineering(
      assertCard(
        await load(`test-cards/builtin/engineering/ENG-evolution.json`),
      ),
      kind === "embedded" ? "reference" : "defined",
    );
    if (c.input.kind !== "engineering") throw Error("fixture");
    const w = await EngineeringWorkspace.create(c.input.project.files);
    try {
      const result = await assess(w, c.input.stages[0]!.visibleChecks);
      expect(result.every((r) => r.passed === true)).toBe(true);
    } finally {
      await w.dispose();
    }
  }
  for (let i = 0; i < embedded.input.stages.length; i++) {
    const snapshot = await load(
        `experiments/engineering-lab/reference/S${i + 1}.json`,
      ),
      before = i
        ? await load(`experiments/engineering-lab/reference/S${i}.json`)
        : { files: embedded.input.project.files };
    const w = await EngineeringWorkspace.create(snapshot.files);
    try {
      const checks = await assess(
        w,
        embedded.input.stages[i]!.checks,
        undefined,
        before.files,
      );
      expect(
        checks.filter((c) => c.passed !== true),
        embedded.input.stages[i]!.id,
      ).toEqual([]);
    } finally {
      await w.dispose();
    }
  }
}, 120000);
it("uses the existing tool loop, preserves actual stage state, snapshots and guidance, and keeps hidden oracles out of requests", async () => {
  const card = assertCard(
    await load("test-cards/builtin/engineering/ENG-evolution.json"),
  );
  if (card.input.kind !== "engineering") throw Error("fixture");
  const input = card.input;
  input.stages = input.stages.slice(0, 2);
  delete input.variants;
  const requests: string[] = [];
  let stage = 0,
    turn = 0;
  const fake = {
    generate: async (request: any): Promise<GenerationResult> => {
      requests.push(JSON.stringify(request));
      const n = turn++ % 3;
      let calls: import("arcanai").ToolCall[] = [];
      if (n === 0) {
        stage++;
        const ref = await load(
          `experiments/engineering-lab/reference/S${stage}.json`,
        );
        calls = Object.entries(ref.files).map(([path, content], i) => ({
          id: `stage${stage}-${i}`,
          name: "workspace_write",
          arguments: { path, content: content as string },
        }));
      }
      if (n === 1)
        calls = [
          { id: `verify-${stage}`, name: "workspace_verify", arguments: {} },
        ];
      const text = n === 2 ? "Completed" : "Working";
      return {
        raw: text,
        final: text,
        turn:
          n === 2
            ? { type: "final", answer: "Completed" }
            : parseModelTurn(text)!,
        toolHistoryCalls: calls,
        metrics: {
          generatedTokens: 4,
          generationMs: 1,
          tokensPerSecond: 4,
          termination: "EOS",
        },
      };
    },
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const guidance = await load(
    "experiments/engineering-lab/guidance/selected-skills.json",
  );
  const result = await runEngineering(
    card,
    fake,
    8192,
    undefined,
    () => {},
    guidance,
  );
  expect(result.passed).toBe(true);
  const replay = await replayEngineeringArtifact({
    schemaVersion: 20,
    suite: "bml-test-collection-v1",
    manifest: { executionPolicy: { engineering: policy } },
    tests: [{ card }],
    candidates: [
      {
        observations: [
          {
            testId: card.id,
            testRevision: card.revision,
            variant: "reference",
            result,
          },
        ],
      },
    ],
  });
  expect(replay.outcomes.every((o) => o.matched === true)).toBe(true);

  expect(JSON.stringify(result)).toContain("workspaceRemoved");
  const stages = result.engineering.stages as any[];
  expect(stages[1].before.digest).toBe(stages[0].after.digest);
  const view = JSON.stringify(preview(card));
  expect(view).not.toContain("missing-name");
  expect(requests.every((s) => !s.includes("independent-definition"))).toBe(
    true,
  );
  expect(requests[0]).toContain(
    guidance.sources[0].content.slice(0, 40).replaceAll("\n", "\\n"),
  );
  expect(
    (await readdir("/tmp")).filter((n) =>
      n.startsWith("bml-engineering-runner-"),
    ),
  ).toEqual([]);
}, 60000);
it("preserves a failed project and records subsequent blocked stages without an ideal reset", async () => {
  const card = assertCard(
    await load("test-cards/builtin/engineering/ENG-evolution.json"),
  );
  if (card.input.kind !== "engineering") throw Error("fixture");
  card.input.stages = card.input.stages.slice(0, 2);
  delete card.input.variants;
  const fake = {
    generate: async () => ({
      raw: "done",
      final: "done",
      turn: { type: "final", answer: "done" },
      metrics: { generatedTokens: 1, generationMs: 1, tokensPerSecond: 1 },
    }),
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const result = await runEngineering(card, fake, 8192, undefined, undefined, {
    schemaVersion: 1,
    id: "none",
    placement: "system",
    sources: [],
  });
  const s = result.engineering.stages as any[];
  expect(s[0].passed).toBe(false);
  expect(s[1].completionStatus).toBe("unexecuted-prerequisite-failure");
  expect(s[1].before.digest).toBe(s[0].after.digest);
  expect(result.passed).toBeNull();
}, 30000);
