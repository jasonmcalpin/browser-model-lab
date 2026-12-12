import { expect, it } from "vitest";
import { runReasoningGauntlet, reasoningQualification } from "./artifact";
import { rescoreReasoningArtifact } from "./rescore";
import { verifyReasoningArtifact } from "./replay";
import { generateFixture } from "./fixtures";
import { referenceAnswer } from "./validators";
import { buildTrialSummary } from "../../trialPolicy";
import type { BenchmarkRuntimeClient } from "../../runtimeClient";
import { BROWSER_AI_BENCHMARK_CANDIDATES } from "../../candidates";

const candidate = BROWSER_AI_BENCHMARK_CANDIDATES[0]!;
const evidence = {
  sourceArtifact: "docs/benchmarks/runs/test-original.json",
  sourceSha256: "0".repeat(64),
  scoringSourceRevision: "test",
  rescoredAt: "2026-12-12T00:00:00Z",
};
async function legacySource(partial = false) {
  const fixture = generateFixture(partial ? "AR-6-1" : "AR-2-1", "diagnostic");
  let calls = 0;
  const source = structuredClone(
    await runReasoningGauntlet({
      purpose: "discovery",
      budgets: [512],
      selection: { cases: [fixture.caseId], variants: ["diagnostic"] },
      candidates: [candidate],
      machine: "test",
      benchmarkRevision: "old-source",
      progress: () => {},
      clientFactory: () =>
        ({
          initialize: async () => ({
            readyMs: 12,
            cacheEntriesBefore: [],
            cacheEntriesAfter: [],
            requestedUrls: [],
          }),
          disposeModel: async () => {},
          terminate() {},
          cancel() {},
          clearCache: async () => {},
          generateVision: async () => {
            throw Error("unsupported");
          },
          generate: async () => {
            calls++;
            if (partial && calls === 2)
              throw Error("RESOURCE_FAILURE: controlled test failure");
            const text =
              "Proposal:\n```json\n" +
              JSON.stringify(referenceAnswer(fixture)) +
              "\n```\nExplanation.";
            return {
              raw: text,
              final: text,
              metrics: {
                generatedTokens: 7,
                generationMs: 3,
                tokensPerSecond: 7 / 0.003,
                termination: "EOS",
              },
            };
          },
        }) as BenchmarkRuntimeClient,
    }),
  );
  source.manifest.scorerRevision = "reasoning-scorers-v1";
  source.manifest.evaluationDefinition.scorerRevision = "reasoning-scorers-v1";
  for (const key of [
    "answerSelection",
    "formatAdherence",
    "surroundingProse",
    "ambiguousProposals",
  ])
    delete (
      source.manifest.evaluationDefinition.scoring as Record<string, unknown>
    )[key];
  const c = source.candidates[0]!;
  for (const o of c.reasoningGauntlet.observations) {
    for (const t of o.turns)
      if (t.result)
        t.score = {
          score: 0,
          maximum: 100,
          passed: false,
          classification: "invalid-answer-format",
          components: [],
          critical: [],
        };
    if (o.trialSummary) {
      o.trialSummary = buildTrialSummary(
        o.trialSummary.attempts.map((a) => ({ ...a, score: 0, passed: false })),
      );
      o.completionStatus = "completed-with-failed-cases";
    }
  }
  c.reasoningGauntlet.qualifications = {
    512: reasoningQualification(c.reasoningGauntlet.observations, "discovery"),
  };
  return { source, calls: () => calls };
}
it("derives corrected scores without regenerating outputs, losing timing, changing inputs or granting discovery qualification", async () => {
  const { source, calls } = await legacySource();
  const bytes = JSON.stringify(source);
  const beforeCalls = calls();
  const derived = rescoreReasoningArtifact(source, evidence);
  expect(calls()).toBe(beforeCalls);
  expect(JSON.stringify(source)).toBe(bytes);
  const before = source.candidates[0]!.reasoningGauntlet.observations[0]!,
    after = derived.candidates[0]!.reasoningGauntlet.observations[0]!;
  expect(before.trialSummary!.medianScore).toBe(0);
  expect(after.trialSummary!.medianScore).toBe(100);
  expect(after.turns[0]!.result).toEqual(before.turns[0]!.result);
  expect(after.turns[0]!.request).toEqual(before.turns[0]!.request);
  expect(after.trialSummary!.medianEndToEndMs).toBe(
    before.trialSummary!.medianEndToEndMs,
  );
  expect(after.trialSummary!.attempts[0]!.events).toEqual(
    before.trialSummary!.attempts[0]!.events,
  );
  expect(derived.originalManifest).toEqual(source.manifest);
  expect(derived.rescoreEvidence.inferenceReused).toBe(true);
  expect(derived.rescoreEvidence.corrections).toHaveLength(beforeCalls);
  expect(
    derived.candidates[0]!.reasoningGauntlet.qualifications[512]!.status,
  ).toBe("discovery-only");
  expect(verifyReasoningArtifact(derived)).toEqual({
    cases: 1,
    turns: beforeCalls,
    verified: true,
  });
  const invalid = structuredClone(source);
  invalid.manifest.evaluationDefinition.scoring.passRatio = 0.1;
  expect(() => rescoreReasoningArtifact(invalid, evidence)).toThrow(
    /threshold/,
  );
  const blocked = structuredClone(source);
  const blockedObservation =
    blocked.candidates[0]!.reasoningGauntlet.observations[0]!;
  blockedObservation.trialSummary = buildTrialSummary(
    blockedObservation.trialSummary!.attempts.map((attempt, index) =>
      index === 0
        ? { ...attempt, validity: "INVALID_INTEGRATION" as const }
        : attempt,
    ),
  );
  expect(() => rescoreReasoningArtifact(blocked, evidence)).toThrow(
    /integration-blocked/,
  );
});
it("retains partial failures and completed turns without inventing an aggregate trial or zero for unmeasured stages", async () => {
  const { source, calls } = await legacySource(true);
  const derived = rescoreReasoningArtifact(source, evidence),
    o = derived.candidates[0]!.reasoningGauntlet.observations[0]!;
  expect(calls()).toBe(2);
  expect(o.completionStatus).toBe("partial");
  expect(o.trialSummary).toBeUndefined();
  expect(o.turns[0]!.score!.score).toBe(100);
  expect(o.turns[1]!.result).toBeUndefined();
  expect(o.turns[1]!.failure?.classification).toBe("resource-failure");
  expect(verifyReasoningArtifact(derived)).toEqual({
    cases: 1,
    turns: 1,
    verified: true,
  });
});
