import { definition, referenceCases } from "./fixtures";
import { isObject, type Assignment } from "./domain";
import { selectReasoningAnswer } from "./answer";
import { reasoningTrialOutcome } from "./aggregation";
import { scoreGeneration } from "./validators";
import { reproduceFixture, validateFixture } from "./validation";
import { reasoningQualification, type ReasoningArtifact } from "./artifact";
import { buildTrialSummary, resultValidity } from "../../trialPolicy";

interface RescoreEvidence {
  sourceArtifact: string;
  sourceSha256: string;
  scoringSourceRevision: string;
  rescoredAt: string;
}
function unsupported(message: string): never {
  throw new Error("UNSUPPORTED_RESCORING: " + message);
}
function unchangedDefinition(value: unknown) {
  if (!isObject(value) || !isObject(value.scoring))
    return unsupported("missing definition snapshot");
  const copy = structuredClone(value);
  delete copy.scorerRevision;
  for (const key of [
    "answerSelection",
    "formatAdherence",
    "surroundingProse",
    "ambiguousProposals",
  ])
    delete (copy.scoring as Record<string, unknown>)[key];
  return JSON.stringify(copy);
}
/** Revalidate retained visible proposals; never create a runtime or regenerate output. */
export function rescoreReasoningArtifact(
  source: ReasoningArtifact,
  evidence: RescoreEvidence,
) {
  if (
    source.suite !== definition.id ||
    source.manifest.evaluationRevision !== definition.revision ||
    source.manifest.generatorRevision !== definition.generatorRevision ||
    source.manifest.scorerRevision !== "reasoning-scorers-v1"
  )
    unsupported("requires reasoning-v1 / generators-v1 / scorers-v1 evidence");
  if (
    unchangedDefinition(source.manifest.evaluationDefinition) !==
    unchangedDefinition(definition)
  )
    unsupported("task, threshold or scoring weights differ");
  if (
    JSON.stringify(source.manifest.cases) !==
    JSON.stringify(
      referenceCases.filter((c) =>
        source.manifest.selectedCases.includes(c.id),
      ),
    )
  )
    unsupported("case definitions differ");
  const artifact = structuredClone(source);
  const corrections: Array<{
    candidateId: string;
    fixtureId: string;
    budget: number;
    trial: number;
    stage: number;
    previous: number;
    current: number;
  }> = [];
  for (const candidate of artifact.candidates) {
    for (const observation of candidate.reasoningGauntlet.observations) {
      validateFixture(observation.fixture);
      reproduceFixture(observation.fixture);
      const previous = new Map<number, Assignment[]>();
      for (const turn of observation.turns) {
        if (!turn.result) continue;
        const old = turn.score?.score;
        turn.score = scoreGeneration(
          observation.fixture,
          turn.result,
          turn.stage,
          previous.get(turn.trial),
        );
        if (old !== undefined && old !== turn.score.score)
          corrections.push({
            candidateId: candidate.candidateId,
            fixtureId: observation.fixture.id,
            budget: observation.budget,
            trial: turn.trial,
            stage: turn.stage,
            previous: old,
            current: turn.score.score,
          });
        const answer = selectReasoningAnswer(turn.result.final).answer;
        if (answer && Array.isArray(answer.assignments))
          previous.set(turn.trial, answer.assignments as Assignment[]);
        else previous.delete(turn.trial);
      }
      if (observation.trialSummary) {
        const attempts = observation.trialSummary.attempts.map((attempt) => {
          if (!["VALID", "CONSTRAINED"].includes(attempt.validity))
            unsupported("source trial is integration-blocked or unmeasured");
          const stages = observation.turns.filter(
            (t) => t.trial === attempt.index && t.score && t.result,
          );
          if (
            stages.length !== (observation.fixture.problem.stages?.length ?? 1)
          )
            unsupported("incomplete trial was aggregated");
          const { passed, score } = reasoningTrialOutcome(
            stages.map((t) => t.score!),
          );
          return {
            ...attempt,
            passed,
            score,
            validity: resultValidity(
              stages.map((t) => t.result!),
              passed,
              attempt.validity !== "INVALID_INTEGRATION",
            ),
          };
        });
        observation.trialSummary = buildTrialSummary(attempts);
        if (
          ["correct-completion", "completed-with-failed-cases"].includes(
            observation.completionStatus,
          )
        )
          observation.completionStatus = attempts.every((a) => a.passed)
            ? "correct-completion"
            : "completed-with-failed-cases";
      }
    }
    candidate.reasoningGauntlet.qualifications = Object.fromEntries(
      artifact.settings.reasoningBudgets.map((budget) => [
        budget,
        reasoningQualification(
          candidate.reasoningGauntlet.observations.filter(
            (o) => o.budget === budget,
          ),
          artifact.manifest.purpose,
        ),
      ]),
    );
  }
  return {
    ...artifact,
    manifest: {
      ...artifact.manifest,
      scorerRevision: definition.scorerRevision,
      evaluationDefinition: structuredClone(definition),
    },
    originalManifest: structuredClone(source.manifest),
    derivedFrom: evidence.sourceArtifact.split("/").at(-1),
    rescoredAt: evidence.rescoredAt,
    rescoreRevision: definition.scorerRevision,
    rescoreEvidence: {
      ...evidence,
      inferenceReused: true,
      corrections,
      scope:
        "Unique complete visible structured proposal selection; constraints, evidence, thresholds, inputs, generation results and measurements retained.",
    },
  };
}
