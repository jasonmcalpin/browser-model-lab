import { it as test, expect, vi } from "vitest";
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
      const result = await assess(
        w,
        await load(
          "experiments/engineering-lab/reference/baseline-checks.json",
        ),
      );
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

it("labels a fully observed failed single-stage task as completed failure, not partial", async () => {
  const c = resolveEngineering(
    assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),
    "regression",
  );
  const client = {
    generate: async () => ({
      raw: "done",
      final: "done",
      turn: { type: "final", answer: "done" },
      metrics: { generatedTokens: 1, generationMs: 1, tokensPerSecond: 1 },
    }),
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const result = await runEngineering(c, client, 8192, undefined, undefined, {
    schemaVersion: 1,
    id: "none",
    placement: "system",
    sources: [],
  });
  expect(result.passed).toBe(false);
  expect(result.completionStatus).toBe("completed-with-failed-cases");
}, 30000);
it("preserves adapter failure attribution and replays only measured checks after failure", async () => {
  const c = resolveEngineering(
    assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),
    "regression",
  );
  const client = {
    generate: async () => {
      throw Object.assign(new Error("ADAPTER_FAILURE: controlled failure"), {
        evidence: { sentinel: "retained" },
      });
    },
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const result = await runEngineering(c, client, 8192, undefined, undefined, {
    schemaVersion: 1,
    id: "none",
    placement: "system",
    sources: [],
  });
  expect(result.passed).toBeNull();
  expect(result.completionStatus).toBe("partial");
  expect(result.failure).toMatchObject({
    classification: "adapter-failure",
    evidence: { sentinel: "retained" },
  });
  const replay = await replayEngineeringArtifact({
    schemaVersion: 20,
    suite: "bml-test-collection-v1",
    manifest: { executionPolicy: { engineering: policy } },
    tests: [{ card: c }],
    candidates: [
      {
        observations: [
          {
            testId: c.id,
            testRevision: c.revision,
            variant: "reference",
            result,
          },
        ],
      },
    ],
  });
  expect(replay.outcomes[0]?.matched).toBeNull();
  expect(replay.outcomes[0]?.status).toBe("unmeasured");
}, 30000);
it("retains evidence publication failures instead of reporting a completed suite", async () => {
  const c = resolveEngineering(
    assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),
    "regression",
  );
  const client = {
    generate: async () => ({
      raw: "done",
      final: "done",
      turn: { type: "final", answer: "done" },
      metrics: { generatedTokens: 1, generationMs: 1, tokensPerSecond: 1 },
    }),
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const result = await runEngineering(
    c,
    client,
    8192,
    undefined,
    (e) => {
      if ((e as { event: string }).event === "engineering-stage")
        throw Error("HARNESS_FAILURE: publication rejected");
    },
    { schemaVersion: 1, id: "none", placement: "system", sources: [] },
  );
  expect(result.passed).toBeNull();
  expect(result.completionStatus).toBe("partial");
  expect(result.failure).toMatchObject({ classification: "harness-failure" });
  expect(result.engineering.cleanup).toEqual({ workspaceRemoved: true });
}, 30000);

it("records unsupported isolation as explicit unexecuted stages without inference", async () => {
  const isolation = await import("./isolation");
  const unavailable = vi
    .spyOn(isolation, "inspectIsolation")
    .mockRejectedValueOnce(
      new Error("UNSUPPORTED_EVALUATION: controlled unavailable isolation"),
    );
  const generate = vi.fn();
  const client = { generate, cancel() {} } as unknown as BenchmarkRuntimeClient;
  try {
    const c = resolveEngineering(
      assertCard(
        await load("test-cards/builtin/engineering/ENG-evolution.json"),
      ),
      "regression",
    );
    const r = await runEngineering(c, client, 8192, undefined, undefined, {
      schemaVersion: 1,
      id: "none",
      placement: "system",
      sources: [],
    });
    expect(generate).not.toHaveBeenCalled();
    expect(r.completionStatus).toBe("unsupported-condition");
    expect(r.passed).toBeNull();
    expect(r.failure).toMatchObject({
      classification: "unsupported-condition",
    });
    expect(
      (r.engineering.stages as any[])[0].checks.every(
        (c: any) => c.passed === null,
      ),
    ).toBe(true);
    expect(r.engineering.cleanup).toEqual({ workspaceRemoved: true });
  } finally {
    unavailable.mockRestore();
  }
}, 30000);

it("independently validates an additionally authored project and its public failing regression without engine changes", async () => {
  const c = assertCard(
    await load("test-cards/builtin/engineering/ENG-verification-recovery.json"),
  );
  if (c.input.kind !== "engineering") throw Error("fixture");
  const base = await EngineeringWorkspace.create(c.input.project.files);
  try {
    expect(
      (await assess(base, c.input.stages[0]!.visibleChecks)).some(
        (c) => c.passed === false,
      ),
    ).toBe(true);
  } finally {
    await base.dispose();
  }
  for (const [index, file] of ["V1-normalize", "V2-summary"].entries()) {
    const state = await load(
      "experiments/engineering-lab/reference/" + file + ".json",
    );
    const w = await EngineeringWorkspace.create(state.files);
    try {
      expect(
        (await assess(w, c.input.stages[index]!.checks)).every(
          (c) => c.passed === true,
        ),
      ).toBe(true);
      expect(
        (await assess(w, c.input.stages[index]!.visibleChecks)).every(
          (c) => c.passed === true,
        ),
      ).toBe(true);
    } finally {
      await w.dispose();
    }
  }
}, 30000);

it("restores an actual checkpoint with byte-identical canonical starting messages and rejects mismatched content", async () => {
  const c = assertCard(
    await load(
      "experiments/engineering-lab/recovery-tests/ENG-retirement-continuation.json",
    ),
  );
  if (c.input.kind !== "engineering" || !c.input.origin) throw Error("fixture");
  const scenario = c.input;
  const source = await load(scenario.origin!.artifact);
  const sourceObservation = source.candidates[0].observations.find(
    (o: any) =>
      o.testId === scenario.origin!.testId &&
      o.variant === scenario.origin!.variant,
  );
  const requestStage = (r: any) =>
    String(r.messages.find((m: any) => m.role === "user")?.content ?? "").match(
      /\"stageId\":\"([A-Za-z0-9_.-]+)\"/,
    )?.[1];
  const original = sourceObservation.generations.find(
    (g: any) => requestStage(g.request) === "S8-retirement",
  ).request;
  const requests: any[] = [];
  const client = {
    generate: async (request: any) => {
      requests.push(structuredClone(request));
      return {
        raw: "done",
        final: "done",
        turn: { type: "final", answer: "done" },
        metrics: { generatedTokens: 1, generationMs: 1, tokensPerSecond: 1 },
      };
    },
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const r = await runEngineering(
    c,
    client,
    8192,
    undefined,
    undefined,
    sourceObservation.result.engineering.guidance,
  );
  expect(r.engineering.initialDigest).toBe(scenario.origin!.workspaceDigest);
  expect(requests[0]).toEqual(original);
  expect((r.engineering.origin as any).initialDigestMatchesDeclared).toBe(true);
  const count = requests.length;
  scenario.origin!.workspaceDigest = "0".repeat(64);
  const rejected = await runEngineering(
    c,
    client,
    8192,
    undefined,
    undefined,
    sourceObservation.result.engineering.guidance,
  );
  expect(requests.length).toBe(count);
  expect(rejected.passed).toBeNull();
  expect(rejected.failure).toMatchObject({ classification: "harness-failure" });
  expect(rejected.engineering.cleanup).toEqual({ workspaceRemoved: true });
}, 30000);

it("keeps evaluator failures partial at the trajectory boundary and preserves unexecuted checks", async () => {
  const acceptance=await import("./acceptance");
  const c=resolveEngineering(assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),"regression");
  if(c.input.kind!=="engineering")throw Error("fixture");
  const stage=c.input.stages[0]!;
  const error=Object.assign(new Error("evaluator storage unavailable"),{code:"EIO",partialAcceptance:[
    {id:stage.checks[0]!.id,dimension:stage.checks[0]!.dimension,passed:true,status:"passed"},
    {id:stage.checks[1]!.id,dimension:stage.checks[1]!.dimension,passed:null,status:"infrastructure-failure",failure:{original:{code:"EIO"}}},
  ]});
  const mock=vi.spyOn(acceptance,"assess").mockRejectedValueOnce(error);
  const client={generate:async()=>({raw:"done",final:"done",turn:{type:"final",answer:"done"},metrics:{generatedTokens:1,generationMs:1,tokensPerSecond:1}}),cancel(){}} as unknown as BenchmarkRuntimeClient;
  const guidance={schemaVersion:1 as const,id:"none",placement:"system" as const,sources:[]};
  try {
    const r=await runEngineering(c,client,8192,undefined,undefined,guidance);
    expect(r.passed).toBeNull();expect(r.completionStatus).toBe("partial");
    const observed=(r.engineering.stages as any[])[0];
    expect(observed.passed).toBeNull();
    expect(observed.checks).toHaveLength(stage.checks.length);
    expect(observed.checks[0].passed).toBe(true);expect(observed.checks[1].passed).toBeNull();
    expect(observed.checks.slice(2).every((check:any)=>check.passed===null&&check.status==="unexecuted")).toBe(true);
  } finally {mock.mockRestore();}
  const next=await runEngineering(c,client,8192,undefined,undefined,guidance);
  expect(next.passed).toBe(false);expect(next.completionStatus).toBe("completed-with-failed-cases");
},30000);

it("retains the original execution error when stage/final capture and workspace cleanup also fail", async()=>{
  const c=resolveEngineering(assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),"regression");
  const actualCreate=EngineeringWorkspace.create.bind(EngineeringWorkspace);
  let subject:EngineeringWorkspace|undefined;
  const create=vi.spyOn(EngineeringWorkspace,"create").mockImplementation(async(files,dirs)=>{
    const w=await actualCreate(files,dirs);if(Object.hasOwn(files,"src/app.mjs"))subject=w;return w;
  });
  let snapshot:ReturnType<typeof vi.spyOn>|undefined, dispose:ReturnType<typeof vi.spyOn>|undefined;
  const client={generate:async()=>{
    snapshot=vi.spyOn(subject!,"snapshot").mockRejectedValueOnce(Object.assign(new Error("stage snapshot failed"),{code:"EIO"})).mockRejectedValueOnce(Object.assign(new Error("final snapshot failed"),{code:"ETIMEDOUT"}));
    dispose=vi.spyOn(subject!,"dispose").mockRejectedValueOnce(Object.assign(new Error("workspace cleanup failed"),{code:"EACCES"}));
    throw Object.assign(new Error("ADAPTER_FAILURE: original execution error"),{evidence:{original:"retained"}});
  },cancel(){}} as unknown as BenchmarkRuntimeClient;
  try {
    const r=await runEngineering(c,client,8192,undefined,undefined,{schemaVersion:1,id:"none",placement:"system",sources:[]});
    expect(r.passed).toBeNull();expect(r.completionStatus).toBe("partial");
    expect(r.failure).toMatchObject({classification:"adapter-failure",message:"ADAPTER_FAILURE: original execution error"});
    const e=r.engineering as any;
    expect(e.stages[0].secondaryFailures[0].original).toMatchObject({code:"EIO",message:"stage snapshot failed"});
    expect(e.secondaryFailures.map((f:any)=>f.original.code)).toEqual(["ETIMEDOUT","EACCES"]);
    expect(e.cleanup).toMatchObject({workspaceRemoved:false,status:"unresolved"});
    expect(e.final).toBeNull();expect(e.stages[0].after).toBeNull();
  } finally {create.mockRestore();snapshot?.mockRestore();dispose?.mockRestore();await subject?.dispose();}
},30000);

it("retains visible verification diagnostics privately without leaking them into the model receipt", async()=>{
  const acceptance=await import("./acceptance");
  const c=resolveEngineering(assertCard(await load("test-cards/builtin/engineering/ENG-evolution.json")),"regression");
  const mock=vi.spyOn(acceptance,"assess").mockResolvedValueOnce([{id:"public-read",dimension:"functional",primitive:"file",passed:null,status:"infrastructure-failure",failure:{classification:"infrastructure-failure",operation:"snapshot",checkId:"public-read",original:{code:"EIO",stack:"operator-only-stack",message:"storage unavailable"}}}] as any);
  let turns=0;
  const client={generate:async()=>turns++===0?{raw:"verify",final:"verify",toolHistoryCalls:[{id:"public-verification",name:"workspace_verify",arguments:{}}],metrics:{generatedTokens:1,generationMs:1,tokensPerSecond:1}}:{raw:"done",final:"done",turn:{type:"final",answer:"done"},metrics:{generatedTokens:1,generationMs:1,tokensPerSecond:1}},cancel(){}} as unknown as BenchmarkRuntimeClient;
  try {
    const r=await runEngineering(c,client,8192,undefined,undefined,{schemaVersion:1,id:"none",placement:"system",sources:[]});
    const tool=(r.engineering.stages as any[])[0].tools[0];
    expect(tool.verification.checks[0].failure.original).toMatchObject({code:"EIO",stack:"operator-only-stack"});
    expect(JSON.stringify(tool.receipt)).not.toContain("operator-only-stack");
    expect(tool.receipt.result[0].passed).toBeNull();
  } finally {mock.mockRestore();}
},30000);
