import { it, expect } from "vitest";
import { runReasoningFixture, prompt } from "./execution";
import { generateFixture, referenceCases, definition } from "./fixtures";
import { referenceAnswer } from "./validators";
import { selectReasoning } from "./selection";
import {
  validateReferenceInventory,
  validateCaseDefinitions,
  validateFixture,
} from "./validation";
import { reasoningQualification } from "./artifact";
import type { BenchmarkRuntimeClient } from "../../runtimeClient";
import type { GenerationResult } from "../../types";
import type { Assignment } from "./domain";
import type { ReasoningObservation } from "./execution";

it("requires complete declared coverage and each case threshold even when category averages pass", async () => {
  const observations: ReasoningObservation[] = [];
  for (const c of referenceCases)
    for (const variant of definition.qualification.requiredVariants) {
      const fixture = generateFixture(c.id, variant);
      let previous: Assignment[] | undefined;
      observations.push(
        await runReasoningFixture(
          runtime(async (request) => {
            const stage =
              JSON.parse(request.messages.at(-1)!.content).problem.stage ?? 0;
            const answer = referenceAnswer(fixture, stage, previous);
            previous = Array.isArray(answer.assignments)
              ? (answer.assignments as Assignment[])
              : undefined;
            return output(JSON.stringify(answer));
          }),
          fixture,
          512,
          1,
        ),
      );
    }
  expect(observations).toHaveLength(64);
  expect(reasoningQualification(observations, "qualification").status).toBe(
    "qualified-observation",
  );
  expect(
    reasoningQualification(observations, "discovery").categories.every(
      (c) => !c.qualified,
    ),
  ).toBe(true);
  const bad = await runReasoningFixture(
    runtime(async () => output("{}")),
    observations[0]!.fixture,
    512,
    1,
  );
  const failed = reasoningQualification(
    [bad, ...observations.slice(1)],
    "qualification",
  );
  expect(failed.categories[0]!.averageScore).toBe(87.5);
  expect(failed.status).toBe("not-qualified");
  expect(failed.categories.slice(1).every((c) => c.qualified)).toBe(true);
  const partial = await runReasoningFixture(
    runtime(async () => {
      throw Error("RESOURCE_FAILURE: test");
    }),
    observations[0]!.fixture,
    512,
    1,
  );
  const incomplete = reasoningQualification(
    [partial, ...observations.slice(1)],
    "qualification",
  );
  expect(incomplete.status).toBe("insufficient-coverage");
  expect(incomplete.categories[0]!.averageScore).toBe(100);
  expect(incomplete.categories[0]!.completed).toBe(7);
});
const output = (text: string): GenerationResult => ({
  raw: text,
  final: text,
  metrics: {
    generatedTokens: 7,
    generationMs: 1,
    tokensPerSecond: 7000,
    termination: "EOS",
  },
});
function runtime(
  generate: BenchmarkRuntimeClient["generate"],
): BenchmarkRuntimeClient {
  return {
    generate,
    initialize: async () => ({
      readyMs: 0,
      cacheEntriesBefore: [],
      cacheEntriesAfter: [],
      requestedUrls: [],
    }),
    generateVision: async () => {
      throw Error("unsupported");
    },
    cancel() {},
    terminate() {},
    disposeModel: async () => {},
    clearCache: async () => {},
  };
}
it("validates the complete inventory and rejects malformed metadata before execution", () => {
  expect(validateReferenceInventory()).toEqual({
    cases: 32,
    categories: 8,
    difficulties: 4,
  });
  expect(() => validateCaseDefinitions([{ id: "wrong" }])).toThrow(
    /HARNESS_FAILURE/,
  );
  const f = generateFixture("AR-1-1");
  f.problem.logic!.premises[0]!.id = f.problem.logic!.premises[1]!.id;
  expect(() => validateFixture(f)).toThrow(/duplicate/);
  expect(() => selectReasoning({ levels: [5] })).toThrow(/UNSUPPORTED/);
  expect(
    selectReasoning({
      categories: ["adaptive"],
      levels: [1, 4],
      variants: ["heldout"],
    }).fixtures,
  ).toHaveLength(2);
});
it("preserves failed-trial prefixes and can execute another case after adapter failure", async () => {
  const f = generateFixture("AR-6-2");
  let calls = 0;
  const evidence: unknown[] = [];
  const client = runtime(async () => {
    if (calls++)
      throw Object.assign(Error("ADAPTER_FAILURE: injected"), {
        evidence: { providerResponse: { text: "retained partial" } },
      });
    return output(JSON.stringify(referenceAnswer(f)));
  });
  const result = await runReasoningFixture(client, f, 4096, 3, undefined, (e) =>
    evidence.push(e),
  );
  expect(result.completionStatus).toBe("partial");
  expect(result.turns).toHaveLength(2);
  expect(result.turns[0]!.score?.score).toBe(100);
  expect(JSON.stringify(result)).toContain("retained partial");
  expect(result.trialSummary).toBeUndefined();
  expect(result.unexecutedStages!.length).toBe(7);
  expect(JSON.stringify(evidence)).toContain("generation-failed");
  const next = generateFixture("AR-1-1");
  const recovered = await runReasoningFixture(
    runtime(async () => output(JSON.stringify(referenceAnswer(next)))),
    next,
    512,
    1,
  );
  expect(recovered.trialSummary?.medianScore).toBe(100);
});
it("retains an explicit adaptive conversation and preserves locked prior decisions at every difficulty", async () => {
  for (let level = 1; level <= 4; level++) {
    const f = generateFixture(`AR-6-${level}`);
    let stage = 0,
      previous: Assignment[] | undefined;
    const client = runtime(async (request) => {
      expect(request.messages.length).toBe(2 + stage * 2);
      expect(request.messages.at(-1)!.content).toBe(prompt(f, stage));
      const a = referenceAnswer(f, stage++, previous);
      if (a.assignments) previous = a.assignments as Assignment[];
      return output(JSON.stringify(a));
    });
    const result = await runReasoningFixture(client, f, 4096, 1);
    expect(result.turns.length).toBe(level + 1);
    expect(result.trialSummary?.passCount).toBe(1);
    expect(result.turns.every((t) => t.score?.score === 100)).toBe(true);
  }
});
it("calibrates actual prepared input without inference or evidence truncation", async () => {
  const f = generateFixture("AR-8-1");
  let executed = 0;
  const client = runtime(async (request) => {
    executed++;
    const body = JSON.parse(request.messages.at(-1)!.content);
    const actual = { ...f, problem: body.problem };
    return output(JSON.stringify(referenceAnswer(actual)));
  });
  client.countPreparedInput = async (request) => {
    const body = JSON.parse(request.messages.at(-1)!.content);
    const count = body.problem.records.records.filter((r: { id: string }) =>
      r.id.startsWith("distractor-"),
    ).length;
    return {
      tokens: 600 + count * 75,
      counting: "server-tokenizer",
      durationMs: 1,
    };
  };
  const result = await runReasoningFixture(client, f, 512, 1, 4096);
  expect(executed).toBe(1);
  expect(result.calibration.length).toBeGreaterThan(1);
  expect(Math.abs(result.calibration.at(-1)!.tokens - 4096)).toBeLessThan(328);
  expect(result.trialSummary?.medianScore).toBe(100);
});
it("does not grant qualification to discovery, selected categories or partial observations", async () => {
  const f = generateFixture("AR-1-1", "heldout"),
    r = await runReasoningFixture(
      runtime(async () => output(JSON.stringify(referenceAnswer(f)))),
      f,
      512,
      1,
    );
  expect(reasoningQualification([r], "discovery").status).toBe(
    "discovery-only",
  );
  expect(reasoningQualification([r], "qualification").status).toBe(
    "insufficient-coverage",
  );
  expect(
    reasoningQualification(
      [{ ...r, completionStatus: "partial" }],
      "qualification",
    ).categories[0]!.completed,
  ).toBe(0);
});
it("distinguishes token exhaustion, unknown visible output and unauthorized tool proposals", async () => {
  const f = generateFixture("AR-1-1");
  const limited = await runReasoningFixture(
    runtime(async () => ({
      ...output(""),
      metrics: { ...output("").metrics, termination: "TOKEN_LIMIT" },
    })),
    f,
    256,
    1,
  );
  expect(limited.turns[0]!.executionConditions).toEqual([
    "token-limit-termination",
    "no-visible-answer",
  ]);
  expect(limited.trialSummary!.attempts[0]!.validity).toBe("CONSTRAINED");
  const unauthorized = await runReasoningFixture(
    runtime(async () => ({
      ...output(JSON.stringify(referenceAnswer(f))),
      toolHistoryCalls: [{ id: "proposal", name: "unknown", arguments: {} }],
    })),
    f,
    256,
    1,
  );
  expect(unauthorized.trialSummary?.medianScore).toBe(0);
  expect(unauthorized.turns[0]!.score?.classification).toBe(
    "unauthorized-tool-proposal",
  );
});

it("replays current scores from immutable fixtures and rejects mutated responses", async () => {
  const { runReasoningGauntlet } = await import("./artifact");
  const { verifyReasoningArtifact } = await import("./replay");
  const { BROWSER_AI_BENCHMARK_CANDIDATES } = await import("../../candidates");
  const f = generateFixture("AR-1-1", "heldout");
  const artifact = await runReasoningGauntlet({
    selection: { cases: [f.caseId], variants: ["heldout"] },
    purpose: "discovery",
    budgets: [512],
    candidates: [BROWSER_AI_BENCHMARK_CANDIDATES[0]!],
    clientFactory: () =>
      runtime(async () => output(JSON.stringify(referenceAnswer(f)))),
    machine: "test",
    benchmarkRevision: "test",
    progress: () => {},
  });
  expect(verifyReasoningArtifact(artifact)).toMatchObject({
    cases: 1,
    turns:
      artifact.candidates[0]!.reasoningGauntlet.observations[0]!.trialSummary!
        .attemptCount,
    verified: true,
  });
  const turn =
    artifact.candidates[0]!.reasoningGauntlet.observations[0]!.turns[0]!;
  turn.result = { ...turn.result!, final: "{}" };
  expect(() => verifyReasoningArtifact(artifact)).toThrow(/differs/);
});
it("cancellation preserves a completed case, labels unexecuted cases and releases its runtime", async () => {
  const { runReasoningGauntlet } = await import("./artifact");
  const { BROWSER_AI_BENCHMARK_CANDIDATES } = await import("../../candidates");
  const controller = new AbortController();
  let cancelled = 0,
    disposed = 0,
    terminated = 0;
  const f = generateFixture("AR-1-1", "heldout");
  const client = runtime(async () => {
    controller.abort();
    return output(JSON.stringify(referenceAnswer(f)));
  });
  client.cancel = () => {
    cancelled++;
  };
  client.disposeModel = async () => {
    disposed++;
  };
  client.terminate = () => {
    terminated++;
  };
  const artifact = await runReasoningGauntlet({
    selection: {
      categories: ["deduction"],
      levels: [1, 2],
      variants: ["heldout"],
    },
    purpose: "discovery",
    budgets: [512],
    candidates: [BROWSER_AI_BENCHMARK_CANDIDATES[0]!],
    clientFactory: () => client,
    machine: "test",
    benchmarkRevision: "test",
    progress: () => {},
    signal: controller.signal,
  });
  const observations = artifact.candidates[0]!.reasoningGauntlet.observations;
  expect(observations[0]!.trialSummary?.medianScore).toBe(100);
  expect(observations[1]!.completionStatus).toBe("unexecuted-cancellation");
  expect(observations[1]!.trialSummary).toBeUndefined();
  expect([cancelled, disposed, terminated]).toEqual([1, 1, 1]);
});

it("an invalid prior proposal does not turn a feasible updated scenario into an impossible one", async () => {
  const f = generateFixture("AR-6-1");
  let call = 0;
  const client = runtime(async () =>
    call++ ? output(JSON.stringify(referenceAnswer(f, 1))) : output("not JSON"),
  );
  const result = await runReasoningFixture(client, f, 1024, 1);
  expect(result.turns[0]!.score?.score).toBe(0);
  expect(result.turns[1]!.score?.score).toBe(100);
  expect(result.turns[1]!.score?.classification).toBe("correct-completion");
  expect(result.trialSummary?.passCount).toBe(0);
});

it('emits case lifecycle checkpoints around the retained generation sequence',async()=>{
 const {runReasoningGauntlet}=await import('./artifact');const {BROWSER_AI_BENCHMARK_CANDIDATES}=await import('../../candidates');const f=generateFixture('AR-1-1','heldout');const checkpoints:unknown[]=[];
 await runReasoningGauntlet({selection:{cases:[f.caseId],variants:['heldout']},purpose:'discovery',budgets:[512],candidates:[BROWSER_AI_BENCHMARK_CANDIDATES[0]!],clientFactory:()=>runtime(async()=>output(JSON.stringify(referenceAnswer(f)))),machine:'test',benchmarkRevision:'test',progress:()=>{},onEvidence:e=>checkpoints.push(e)});
 const values=checkpoints.filter((x):x is Record<string,unknown>=>Boolean(x)&&typeof x==='object');const first=values.findIndex(x=>x.event==='case-start'),last=values.findIndex(x=>x.event==='case-complete');expect(first).toBeGreaterThanOrEqual(0);expect(last).toBeGreaterThan(first);expect(values[first]).toMatchObject({caseId:f.caseId,budget:512,variant:'heldout'});
});


it("preserves native output contracts for finite reasoning requests without changing semantic scoring",async()=>{
 const fixture=generateFixture("AR-2-2"),spec={mode:"native-schema" as const,schema:{type:"object",properties:{status:{type:"string"}},required:["status"],additionalProperties:false}};
 const observation=await runReasoningFixture(runtime(async request=>{
  expect(request.structuredOutput).toEqual(spec);
  return output(JSON.stringify(referenceAnswer(fixture)));
 }),fixture,1024,1,undefined,undefined,spec);
 expect(observation.trialSummary?.passCount).toBe(1);
 expect(observation.turns[0]?.request.structuredOutput).toEqual(spec);
});
