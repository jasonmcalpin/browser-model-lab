import { definition, referenceCases, generateFixture } from "./fixtures";
import { selectReasoningAnswer } from "./answer";
import { isObject } from "./domain";
import type { Assignment } from "./domain";
import { referenceAnswer, scoreReasoning, scoreGeneration } from "./validators";
import {
  validateReferenceInventory,
  validateFixture,
  reproduceFixture,
} from "./validation";
import { reasoningQualification, type ReasoningArtifact } from "./artifact";
export function verifyFixtureInventory() {
  const inventory = validateReferenceInventory();
  let instances = 0,
    turns = 0;
  for (const variant of definition.variants)
    for (const c of referenceCases) {
      const f = generateFixture(c.id, variant.id);
      validateFixture(f);
      reproduceFixture(f);
      let previous: Assignment[] | undefined;
      for (let stage = 0; stage < (f.problem.stages?.length ?? 1); stage++) {
        const a = referenceAnswer(f, stage, previous);
        const result = scoreReasoning(f, JSON.stringify(a), stage, previous);
        if (result.score !== 100)
          throw new Error(
            "HARNESS_FAILURE: oracle witness rejected: " +
              f.id +
              " stage " +
              stage,
          );
        if (a.assignments) previous = a.assignments as Assignment[];
        turns++;
      }
      instances++;
    }
  return {
    ...inventory,
    instances,
    turns,
    generatorRevision: definition.generatorRevision,
    scorerRevision: definition.scorerRevision,
  };
}
export function verifyReasoningArtifact(artifact: ReasoningArtifact) {
  if (
    artifact.suite !== definition.id ||
    artifact.manifest.scorerRevision !== definition.scorerRevision ||
    artifact.manifest.evaluationRevision !== definition.revision ||
    artifact.manifest.generatorRevision !== definition.generatorRevision
  )
    throw new Error(
      "UNSUPPORTED_RESCORING: artifact belongs to another reasoning contract",
    );
  let cases = 0,
    turns = 0;
  for (const candidate of artifact.candidates) {
    for (const o of candidate.reasoningGauntlet.observations) {
      validateFixture(o.fixture);
      reproduceFixture(o.fixture);
      const previous = new Map<number, Assignment[]>();
      for (const turn of o.turns) {
        if (!turn.result) continue;
        const score = scoreGeneration(
          o.fixture,
          turn.result,
          turn.stage,
          previous.get(turn.trial),
        );
        if (JSON.stringify(score) !== JSON.stringify(turn.score))
          throw new Error(
            "HARNESS_FAILURE: retained scoring differs from deterministic replay: " +
              o.fixture.id,
          );
        const usage = turn.result.contextUsage;
        if (
          usage &&
          usage.inputTokens !== undefined &&
          usage.inputTokens + usage.outputAllocation > usage.allocated
        )
          throw new Error(
            "HARNESS_FAILURE: retained request exceeds allocated context",
          );
        try {
          const answer: unknown = selectReasoningAnswer(turn.result.final).answer;
          if (isObject(answer) && Array.isArray(answer.assignments))
            previous.set(turn.trial, answer.assignments as Assignment[]);
          else previous.delete(turn.trial);
        } catch {
          previous.delete(turn.trial);
        }
        turns++;
      }
      if (o.trialSummary)
        for (const attempt of o.trialSummary.attempts) {
          const stages = o.turns.filter(
            (t) => t.trial === attempt.index && t.score,
          );
          if (stages.length !== (o.fixture.problem.stages?.length ?? 1))
            throw new Error("HARNESS_FAILURE: incomplete trial was aggregated");
          const expected = stages.some((t) => t.score!.critical.length)
            ? 0
            : stages.reduce((sum, t) => sum + t.score!.score, 0) /
              stages.length;
          if (
            attempt.score !== expected ||
            attempt.passed !== stages.every((t) => t.score!.passed)
          )
            throw new Error("HARNESS_FAILURE: trial aggregation differs");
        }
      cases++;
    }
    const actual = Object.fromEntries(
      artifact.settings.reasoningBudgets.map((b) => [
        b,
        reasoningQualification(
          candidate.reasoningGauntlet.observations.filter(
            (o) => o.budget === b,
          ),
          artifact.manifest.purpose,
        ),
      ]),
    );
    if (
      JSON.stringify(actual) !==
      JSON.stringify(candidate.reasoningGauntlet.qualifications)
    )
      throw new Error("HARNESS_FAILURE: qualification differs from replay");
  }
  return { cases, turns, verified: true };
}
