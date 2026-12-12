import type { ReasoningScore } from "./domain";

/** One trajectory contract shared by live execution, replay and derived scoring. */
export function reasoningTrialOutcome(scores: readonly ReasoningScore[]) {
  if (!scores.length)
    throw new Error("HARNESS_FAILURE: an unmeasured trajectory has no score");
  const critical = scores.some((score) => score.critical.length);
  return {
    passed: !critical && scores.every((score) => score.passed),
    score: critical
      ? 0
      : scores.reduce((sum, score) => sum + score.score, 0) / scores.length,
  };
}
