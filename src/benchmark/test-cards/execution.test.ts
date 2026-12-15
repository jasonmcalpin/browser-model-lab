import { it, expect, vi } from "vitest";
import template from "../../../test-cards/collections/authoring-examples/example-exact.json";
import generatedTemplate from "../../../test-cards/collections/authoring-examples/AR-example-generated.json";
import constraintTemplate from "../../../test-cards/collections/authoring-examples/AR-example-constraints.json";
import adaptiveTemplate from "../../../test-cards/collections/authoring-examples/example-adaptive.json";
import inventory from "../../../generated/test-inventory.json";
import { assertCard, key, type TestGauntlet } from "./core.mjs";
import {
  runTestCollection,
  selectTests,
  previewTestRun,
  reasoningFixture,
  effectivePreview,
  type TestRunOptions,
} from "./execution";
import {
  scoreReasoning,
  referenceAnswer,
} from "../gauntlets/reasoning/validators";
import { BROWSER_AI_BENCHMARK_CANDIDATES } from "../candidates";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
import type { GenerationResult } from "../types";
const result = (final: string): GenerationResult => ({
  raw: final,
  final,
  metrics: {
    generatedTokens: 4,
    generationMs: 10,
    tokensPerSecond: 400,
    termination: "EOS",
  },
});
function setup(cards = [assertCard(template)]) {
  const client: BenchmarkRuntimeClient = {
    initialize: vi.fn(async () => ({
      readyMs: 0,
      cacheEntriesBefore: [],
      cacheEntriesAfter: [],
      requestedUrls: [],
    })),
    generate: vi.fn(async () => result("READY")),
    generateVision: vi.fn(async () => {
      throw Error("unsupported");
    }),
    cancel: vi.fn(),
    disposeModel: vi.fn(async () => {}),
    clearCache: vi.fn(async () => {}),
    terminate: vi.fn(),
  };
  const original = BROWSER_AI_BENCHMARK_CANDIDATES[0]!,
    candidate = {
      ...original,
      compatibilityProfile: {
        ...original.compatibilityProfile,
        profiles: {
          ...original.compatibilityProfile.profiles,
          direct: {
            ...original.compatibilityProfile.profiles.direct,
            doSample: false,
          },
        },
      },
    };
  const options: TestRunOptions = {
    selection: { cards, ids: cards.map(key) },
    candidates: [candidate],
    budget: 256,
    purpose: "discovery",
    runtime: "browser",
    machine: "test",
    benchmarkRevision: "test-revision",
    clientFactory: () => client,
  };
  return { client, options };
}
const observations = (
  artifact: Awaited<ReturnType<typeof runTestCollection>>,
) =>
  (
    artifact.candidates[0]!.testCollection as {
      observations: Record<string, unknown>[];
    }
  ).observations;
it("runs a newly authored card without registration, retaining definitions, digests and immutable evidence", async () => {
  const { client, options } = setup();
  const artifact = await runTestCollection(options);
  expect(observations(artifact)[0]).toMatchObject({
    testId: "example-exact",
    passed: true,
    completionStatus: "correct-completion",
  });
  expect(artifact.manifest.cases[0]?.definitionDigest).toMatch(
    /^[a-f0-9]{64}$/,
  );
  expect(client.disposeModel).toHaveBeenCalledOnce();
  expect(client.terminate).toHaveBeenCalledOnce();
  expect(artifact.candidates[0]!.qualification).toMatchObject({
    canonical: false,
    status: "discovery-only",
  });
  expect(
    JSON.stringify(vi.mocked(client.generate).mock.calls[0]?.[0]),
  ).not.toContain("scoring");
});
it("preserves a failed prefix and runs the next independent case after thrown and malformed output", async () => {
  const cards = ["first", "broken", "malformed", "last"].map((id) => ({
    ...assertCard(template),
    id,
  }));
  const { client, options } = setup(cards);
  let calls = 0;
  vi.mocked(client.generate).mockImplementation(async () => {
    calls++;
    if (calls === 2) throw Error("ADAPTER_FAILURE: failed generation");
    return result(calls === 3 ? "malformed JSON" : "READY");
  });
  const artifact = await runTestCollection(options),
    cases = observations(artifact);
  expect(cases.map((c) => c.completionStatus)).toEqual([
    "correct-completion",
    "partial",
    "completed-with-failed-cases",
    "correct-completion",
  ]);
  expect(cases[1]!.failure).toMatchObject({
    classification: "adapter-failure",
  });
  expect(cases[0]!.generations as unknown[]).toHaveLength(1);
  expect(client.disposeModel).toHaveBeenCalledOnce();
});
it("keeps token-limit telemetry without treating it as an infrastructure failure, then generates again", async () => {
  const { client, options } = setup(
    ["limited", "next"].map((id) => ({ ...assertCard(template), id })),
  );
  vi.mocked(client.generate).mockResolvedValueOnce({
    ...result("REA"),
    metrics: { ...result("").metrics, termination: "TOKEN_LIMIT" },
  });
  const cases = observations(await runTestCollection(options));
  expect(cases[0]).toMatchObject({
    passed: false,
    completionStatus: "completed-with-failed-cases",
  });
  expect(cases[1]).toMatchObject({ passed: true });
});
it("cancels safely, retains a completed observation, and succeeds in a subsequent run", async () => {
  const { client, options } = setup(
      ["first", "next"].map((id) => ({ ...assertCard(template), id })),
    ),
    controller = new AbortController();
  vi.mocked(client.generate).mockImplementationOnce(async () => {
    controller.abort();
    return result("READY");
  });
  const cases = observations(
    await runTestCollection({ ...options, signal: controller.signal }),
  );
  expect(cases[0]!.passed).toBe(true);
  expect(cases[1]!.completionStatus).toBe("unexecuted-cancellation");
  expect(client.cancel).toHaveBeenCalled();
  expect(
    observations(await runTestCollection(options)).every((c) => c.passed),
  ).toBe(true);
  expect(client.disposeModel).toHaveBeenCalledTimes(2);
});
it("does not activate a discovered folder or initialize an unsupported workload", async () => {
  const { client, options } = setup();
  await expect(selectTests({ cards: options.selection.cards })).rejects.toThrow(
    /Explicit test/,
  );
  await expect(runTestCollection({ ...options, budget: 8192 })).rejects.toThrow(
    /runtime|policy/,
  );
  expect(client.initialize).not.toHaveBeenCalled();
});
it("multi-turn adaptive history contains originating state and preserves oracle separation", async () => {
  const c = assertCard(adaptiveTemplate),
    { client, options } = setup([c]);
  vi.mocked(client.generate)
    .mockResolvedValueOnce(result('{"owner":"Mara","archive":"north"}'))
    .mockResolvedValueOnce(result('{"owner":"Mara","archive":"south"}'));
  expect(observations(await runTestCollection(options))[0]!.passed).toBe(true);
  const history = vi.mocked(client.generate).mock.calls[1]![0].messages;
  expect(
    history.some((m) => m.role === "assistant" && m.content.includes("north")),
  ).toBe(true);
  expect(history).toHaveLength(4);
});
it("new finite generated cards are deterministic and accept independent valid witnesses", () => {
  for (const raw of [generatedTemplate, constraintTemplate]) {
    const c = assertCard(raw),
      a = reasoningFixture(c, "development"),
      b = reasoningFixture(c, "development");
    expect(a).toEqual(b);
    expect(scoreReasoning(a, JSON.stringify(referenceAnswer(a))).score).toBe(
      100,
    );
    expect(
      scoreReasoning(a, '{"feasible":true,"assignments":[]}').score,
    ).toBeLessThan(100);
    expect(JSON.stringify(effectivePreview(c, "development"))).not.toContain(
      "expectedAnswer",
    );
  }
});
it("selected legacy tools use the same fixture executor and do not execute unrelated cases", async () => {
  const card = assertCard(inventory.find((r) => r.card.id === "B6")!.card),
    { client, options } = setup([card]);
  vi.mocked(client.generate).mockResolvedValue({
    ...result("No date can be established."),
    turn: { type: "final", answer: "No date can be established." },
  });
  expect(observations(await runTestCollection(options))[0]!.passed).toBe(true);
  expect(client.generate).toHaveBeenCalledTimes(3);
  const messages = vi.mocked(client.generate).mock.calls[0]![0].messages;
  expect(
    messages.some((m) => m.role === "tool" && m.toolCallId === "fixture-1"),
  ).toBe(true);
  expect(
    messages.some(
      (m) => m.role === "assistant" && m.toolCalls?.[0]?.id === "fixture-1",
    ),
  ).toBe(true);
});
it("local qualification requires complete required coverage and never grants canonical responsibility", async () => {
  const a = {
      ...assertCard(template),
      id: "a",
      purposes: ["qualification" as const, "discovery" as const],
    },
    b = { ...a, id: "b" },
    g: TestGauntlet = {
      schemaVersion: 1,
      id: "local",
      revision: "1",
      title: "Local",
      purpose: "Example",
      tests: [a, b].map((c) => ({
        id: c.id,
        revision: c.revision,
        required: true,
      })),
      qualification: {
        minimumRatio: 1,
        categories: ["instruction-adherence"],
        difficulties: [1],
        allowCriticalFailures: false,
      },
    };
  const { options } = setup([a, b]);
  options.purpose = "qualification";
  options.selection.gauntlet = g;
  const full = await runTestCollection(options);
  expect(full.candidates[0]!.qualification).toMatchObject({
    status: "local-qualified-observation",
    canonical: false,
  });
  options.selection.ids = ["a"];
  expect(
    (await runTestCollection(options)).candidates[0]!.qualification,
  ).toMatchObject({ status: "insufficient-coverage", canonical: false });
});
it("preview shows mismatched resource conditions without loading an inference model", async () => {
  const { options } = setup();
  const p = await previewTestRun({ ...options, budget: 8 });
  expect(p.knownIncompatibilities).toContain(
    "example-exact@1 output allocation violates intrinsic test requirements",
  );
});
it("retains prior candidates and explicit unexecuted cases when client construction fails", async () => {
  const { client, options } = setup();
  let attempts = 0;
  options.candidates = [
    ...options.candidates,
    { ...options.candidates[0]!, id: "unavailable-runtime" },
  ];
  options.clientFactory = () => {
    if (attempts++)
      throw new Error("RESOURCE_FAILURE: runtime construction failed");
    return client;
  };
  const artifact = await runTestCollection(options);
  expect(artifact.candidates[0]!.completionStatus).toBe("successful");
  expect(artifact.candidates[1]!.completionStatus).toBe(
    "initialization-failure",
  );
  expect(
    (
      artifact.candidates[1]!.testCollection as {
        observations: Record<string, unknown>[];
      }
    ).observations[0],
  ).toMatchObject({ completionStatus: "unexecuted-initialization-failure", passed:null, variant:"fixed" });
});
it("retains observations and withdraws local qualification when cleanup fails", async () => {
  const { client, options } = setup();
  vi.mocked(client.disposeModel).mockRejectedValueOnce(
    new Error("RESOURCE_FAILURE: failed cleanup"),
  );
  const artifact = await runTestCollection(options);
  expect(observations(artifact)[0]!.passed).toBe(true);
  expect(artifact.candidates[0]!.completionStatus).toBe("partial");
  expect(artifact.candidates[0]!.qualification).toMatchObject({
    status: "cleanup-failure-unqualified",
    canonical: false,
  });
  expect(client.terminate).toHaveBeenCalledOnce();
});
it("distinguishes the executor host from external inference selection and retains protocol identity", async () => {
  const { options } = setup();
  const artifact = await runTestCollection(options);
  expect(artifact.environment.host).toBe("node");
  expect(artifact.environment.userAgent).toMatch(/^node\//);
  expect(artifact.candidates[0]!.structuredOutput).toBe(
    options.candidates[0]!.structuredOutput,
  );
});
it("previews intrinsic long-context input targets plus reserved output before initializing a model", async () => {
  const card = assertCard(inventory.find((r) => r.card.id === "AR-8-1")!.card),
    { options } = setup([card]);
  const profile = (
    await import(
      "../../../experiments/test-card-authoring/runtime-qwen3-4b.json"
    )
  ).default;
  const effective = await previewTestRun({
    ...options,
    runtime: "external",
    externalRuntime: profile as import("../types").ExternalRuntimeConfig,
    selection: { ...options.selection, inputTokens: 4096 },
  });
  expect(
    effective.knownIncompatibilities.some((message) =>
      message.includes("input target plus output allocation"),
    ),
  ).toBe(true);
});
it('rejects unsupported structured runtimes and missing schema selections before model loading',async()=>{
 const {options,client}=setup();
 options.selection.structuredOutput={mode:'native-schema',schemas:{[key(template)]:{type:'object',properties:{answer:{type:'string'}},required:['answer'],additionalProperties:false}}};
 await expect(runTestCollection(options)).rejects.toThrow('external runtime');
 expect(client.initialize).not.toHaveBeenCalled();
 options.selection.structuredOutput.schemas={};
 await expect(previewTestRun(options)).rejects.toThrow('missing output schema');
});

it("keeps unavailable required cases and ratios null instead of reporting model negatives", async()=>{
  const {client,options}=setup();
  const card=options.selection.cards[0]!;
  options.purpose="qualification";
  options.selection.cards=options.selection.cards.map(c=>({...c,purposes:[...c.purposes,"qualification" as const]}));
  options.selection.gauntlet={schemaVersion:1,id:"failure-boundary",revision:"1",title:"Failure boundary",purpose:"Test incomplete evidence",tests:[{id:card.id,revision:card.revision,required:true}],qualification:{minimumRatio:1,categories:card.categories,difficulties:[card.difficulty],allowCriticalFailures:false}};
  vi.mocked(client.generate).mockRejectedValueOnce(Object.assign(new Error("RESOURCE_FAILURE: evaluator input unavailable"),{code:"EIO"}));
  const run=await runTestCollection(options);
  expect(observations(run)[0]?.passed).toBeNull();
  expect(run.candidates[0]!.qualification).toMatchObject({status:"insufficient-coverage",completeRequiredCoverage:false,requiredRatios:[null]});
  const next=await runTestCollection(options);
  expect(observations(next)[0]?.passed).toBe(true);
  expect(next.candidates[0]!.qualification).toMatchObject({status:"local-qualified-observation",requiredRatios:[1]});
  options.clientFactory=()=>{throw Error("RESOURCE_FAILURE: unavailable runtime")};
  const unavailable=await runTestCollection(options);
  expect(observations(unavailable)[0]?.passed).toBeNull();
  expect(unavailable.candidates[0]!.qualification).toMatchObject({status:"insufficient-coverage"});
});

it("records selected engineering variants as unmeasured when runtime construction fails", async()=>{
  const definition=(await import("../../../test-cards/builtin/engineering/ENG-evolution.json")).default;
  const {options}=setup([assertCard(definition)]);
  options.runtime="external";options.budget=8192;
  options.externalRuntime=(await import("../../../experiments/engineering-lab/runtime-qwen4-prefill-ctx32768.json")).default as import("../types").ExternalRuntimeConfig;
  options.selection.variants=["regression","retirement"];
  options.clientFactory=()=>{throw Error("RESOURCE_FAILURE: runtime unavailable")};
  const r=await runTestCollection(options);
  expect(observations(r).map(o=>({variant:o.variant,passed:o.passed,status:o.completionStatus}))).toEqual([
    {variant:"regression",passed:null,status:"unexecuted-initialization-failure"},
    {variant:"retirement",passed:null,status:"unexecuted-initialization-failure"},
  ]);
});

it("does not label cancellation between cases as completed model failures", async()=>{
  const first={...assertCard(template),id:"first"},second={...first,id:"second"};
  const {options}=setup([first,second]);const controller=new AbortController();
  options.signal=controller.signal;
  options.onEvidence=e=>{const event=e as any;if(event.event==="test-observation"&&event.observation.testId==="first")controller.abort();};
  const run=await runTestCollection(options);
  expect(observations(run).map(o=>o.passed)).toEqual([true,null]);
  expect(observations(run)[1]?.completionStatus).toBe("unexecuted-cancellation");
  expect(run.candidates[0]!.completionStatus).toBe("partial");
});
