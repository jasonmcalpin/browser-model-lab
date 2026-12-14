import type { BenchmarkRuntimeClient } from "../../runtimeClient";
import type {
  CanonicalGenerationRequest,
  GenerationResult,
  ModelMessage,
  TrialAttempt,
} from "../../types";
import { EvaluationEvidence } from "../../evaluationEvidence";
import { buildTrialSummary, trialAttempt } from "../../trialPolicy";
import { definition, addDistractors } from "./fixtures";
import { isObject } from "./domain";
import type { Assignment, Fixture, ReasoningScore } from "./domain";
import { scoreGeneration } from "./validators";
import { selectReasoningAnswer } from "./answer";
import { reasoningTrialOutcome } from "./aggregation";
export interface ReasoningTurn {
  trial: number;
  stage: number;
  executionConditions?: string[];
  request: CanonicalGenerationRequest;
  result?: GenerationResult;
  score?: ReasoningScore;
  failure?: { classification: string; message: string; evidence?: unknown };
}
export interface ReasoningObservation {
  fixture: Fixture;
  budget: number;
  inputTarget: number | null;
  wallMs?: number;
  plannedTrials?: number;
  unexecutedStages?: { trial: number; stage: number }[];
  calibration: { tokens: number; counting: string; durationMs: number }[];
  completionStatus: string;
  turns: ReasoningTurn[];
  trialSummary?: ReturnType<typeof buildTrialSummary>;
  failure?: unknown;
}
export function prompt(f: Fixture, stage = 0) {
  const contract =
    definition.answerContracts[
      f.validator as keyof typeof definition.answerContracts
    ];
  if (!contract) throw new Error("HARNESS_FAILURE: unknown validator");
  const problem = f.problem.stages
    ? {
        stage,
        current: f.problem.stages[stage],
        committed: f.problem.initialAssignments ?? [],
        ...(stage ? { change: f.problem.transitions?.[stage - 1] } : {}),
      }
    : f.problem;
  return JSON.stringify({
    task: contract.task,
    answerContract: contract.answer,
    problem,
  });
}
export function classifyReasoningFailure(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return {
    classification: /UNSUPPORTED_EVALUATION/.test(message)
      ? "unsupported-condition"
      : /input tokens plus output|allocated context|possible truncation/i.test(
            message,
          )
        ? "context-limit-failure"
        : /cancel|abort/i.test(message)
          ? "cancellation"
          : /ADAPTER_FAILURE/.test(message)
            ? "adapter-failure"
            : /RESOURCE_FAILURE/.test(message)
              ? "resource-failure"
              : /TOOL_FAILURE/.test(message)
                ? "tool-failure"
                : "harness-failure",
    message,
    ...(error && typeof error === "object" && "evidence" in error
      ? { evidence: structuredClone(error.evidence) }
      : {}),
  };
}
export async function runReasoningFixture(
  client: BenchmarkRuntimeClient,
  fixture: Fixture,
  budget: number,
  trials: number,
  inputTarget?: number,
  onEvidence?: (entry: unknown) => void,
  structuredOutput?: CanonicalGenerationRequest["structuredOutput"],
): Promise<ReasoningObservation> {
  const wallStarted = performance.now();
  if (!fixture.problem.records) inputTarget = undefined;
  const observation: ReasoningObservation = {
    plannedTrials: trials,
    unexecutedStages: Array.from({ length: trials }, (_, i) =>
      Array.from(
        { length: fixture.problem.stages?.length ?? 1 },
        (_, stage) => ({ trial: i + 1, stage }),
      ),
    ).flat(),
    fixture: structuredClone(fixture),
    budget,
    inputTarget: inputTarget ?? null,
    calibration: [],
    completionStatus: "unexecuted",
    turns: [],
  };
  const journal = new EvaluationEvidence(
      client,
      onEvidence
        ? (entry) =>
            onEvidence({
              fixtureId: observation.fixture.id,
              budget,
              evidence: entry,
            })
        : undefined,
    ),
    runtime = journal.runtime();
  journal.currentCase = fixture.caseId;
  const attempts: TrialAttempt[] = [];
  try {
    if (fixture.problem.records && inputTarget) {
      if (!client.countPreparedInput)
        throw new Error(
          "UNSUPPORTED_EVALUATION: long-context targets require exact prepared-input counting",
        );
      const minimum = fixture.parameters.distractorRecords;
      let count = minimum;
      for (let iteration = 0; iteration < 8; iteration++) {
        const f = addDistractors(fixture, count);
        const measurement = await client.countPreparedInput({
          messages: [
            { role: "system", content: definition.system },
            { role: "user", content: prompt(f) },
          ],
          maxNewTokens: budget,
          workload: "direct",
          ...(structuredOutput ? {structuredOutput} : {}),
        });
        observation.calibration.push(measurement);
        observation.fixture = f;
        if (
          Math.abs(measurement.tokens - inputTarget) <=
          Math.max(128, inputTarget * 0.08)
        )
          break;
        if (measurement.tokens > inputTarget * 1.08 && count === minimum)
          throw new Error(
            "UNSUPPORTED_EVALUATION: relevant evidence exceeds selected input target",
          );
        const perRecord =
          count > minimum
            ? (measurement.tokens - observation.calibration[0]!.tokens) /
              (count - minimum)
            : 75;
        const next = Math.max(
          minimum,
          count +
            Math.round(
              (inputTarget - measurement.tokens) / Math.max(1, perRecord),
            ),
        );
        if (next === count || iteration === 7)
          throw new Error("HARNESS_FAILURE: input target calibration failed");
        count = next;
      }
    }
    for (let trial = 1; trial <= trials; trial++) {
      const messages: ModelMessage[] = [
          { role: "system", content: definition.system },
        ],
        generated: GenerationResult[] = [],
        scores: ReasoningScore[] = [];
      let previous: Assignment[] | undefined;
      const started = performance.now();
      for (
        let stage = 0;
        stage < (observation.fixture.problem.stages?.length ?? 1);
        stage++
      ) {
        messages.push({
          role: "user",
          content: prompt(observation.fixture, stage),
        });
        const request: CanonicalGenerationRequest = {
          messages: structuredClone(messages),
          maxNewTokens: budget,
          workload: "direct",
          ...(structuredOutput ? {structuredOutput} : {}),
        };
        const turn: ReasoningTurn = { trial, stage, request };
        observation.turns.push(turn);
        observation.unexecutedStages = observation.unexecutedStages!.filter(
          (s) => s.trial !== trial || s.stage !== stage,
        );
        try {
          const result = structuredClone(await runtime.generate(request));
          turn.result = result;
          turn.executionConditions = [
            ...(result.metrics.termination === "TOKEN_LIMIT"
              ? ["token-limit-termination"]
              : []),
            ...(!result.final.trim() ? ["no-visible-answer"] : []),
          ];
          generated.push(result);
          const score = scoreGeneration(
            observation.fixture,
            result,
            stage,
            previous,
          );
          turn.score = score;
          scores.push(score);
          messages.push({ role: "assistant", content: result.final });
          try {
            const value: unknown = selectReasoningAnswer(result.final).answer;
            if (isObject(value) && Array.isArray(value.assignments))
              previous = value.assignments as Assignment[];
            else previous = undefined;
          } catch {
            previous = undefined;
          }
        } catch (error) {
          turn.failure = classifyReasoningFailure(error);
          throw error;
        }
      }
      const outcome = reasoningTrialOutcome(scores);
      attempts.push(
        trialAttempt(
          trial,
          outcome.passed,
          outcome.score,
          generated,
          performance.now() - started,
        ),
      );
    }
    observation.trialSummary = buildTrialSummary(attempts);
    observation.completionStatus = attempts.every((a) => a.passed)
      ? "correct-completion"
      : "completed-with-failed-cases";
  } catch (error) {
    observation.failure = classifyReasoningFailure(error);
    observation.completionStatus = observation.turns.length
      ? "partial"
      : classifyReasoningFailure(error).classification;
    if (attempts.length) observation.trialSummary = buildTrialSummary(attempts);
  }
  observation.wallMs = performance.now() - wallStarted;
  return observation;
}
