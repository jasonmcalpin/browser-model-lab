import { assertCard, resolveEngineering } from "../test-cards/core.mjs";
import { EngineeringWorkspace, hash } from "./workspace";
import { assess } from "./acceptance";
import policy from "../../../gauntlets/engineering/policy.json";
/** Rechecks recorded project states with recorded oracles. Never generates code or replaces a failed trajectory. */
export async function replayEngineeringArtifact(artifact: any) {
  if (
    artifact.schemaVersion !== 20 ||
    artifact.suite !== "bml-test-collection-v1"
  )
    throw Error("Not a workspace test-collection artifact");
  if (
    JSON.stringify(artifact.manifest?.executionPolicy?.engineering) !==
    JSON.stringify(policy)
  )
    throw Error(
      "Replay policy differs; check out the recorded implementation revision",
    );
  const outcomes = [];
  for (const candidate of artifact.candidates ?? [])
    for (const observation of candidate.observations ?? []) {
      if (!observation.result?.engineering) continue;
      const definition = artifact.tests.find(
        (t: any) =>
          t.card.id === observation.testId &&
          t.card.revision === observation.testRevision,
      )?.card;
      const card = resolveEngineering(
        assertCard(definition),
        observation.variant,
      );
      if (card.input.kind !== "engineering")
        throw Error("Wrong recorded driver");
      let previous: string | undefined;
      for (const s of observation.result.engineering.stages) {
        for (const snapshot of [s.before, s.after].filter(Boolean))
          if (
            hash({
              files: snapshot.files,
              directories: snapshot.directories,
            }) !== snapshot.digest
          )
            throw Error("Workspace snapshot digest mismatch");
        if (previous && s.before.digest !== previous)
          throw Error("Trajectory state chain is broken");
        previous = s.after?.digest ?? s.before.digest;
        if (!s.after) {
          outcomes.push({
            testId: card.id,
            variant: observation.variant,
            stage: s.id,
            status: "unexecuted",
            matched: null,
          });
          continue;
        }
        const stage = card.input.stages.find((stage) => stage.id === s.id);
        if (!stage) throw Error("Recorded stage is missing");
        const workspace = await EngineeringWorkspace.create(
          s.after.files,
          s.after.directories,
        );
        try {
          const checks = await assess(
            workspace,
            stage.checks,
            undefined,
            s.before.files,
          );
          const original = (s.checks ?? []).map((c: any) => [c.id, c.passed]);
          const replayed = checks.map((c) => [c.id, c.passed]);
          outcomes.push({
            testId: card.id,
            variant: observation.variant,
            stage: s.id,
            status: "replayed-acceptance",
            matched: JSON.stringify(original) === JSON.stringify(replayed),
            checks,
          });
        } finally {
          await workspace.dispose();
        }
      }
    }
  return {
    revision: "engineering-replay-v1",
    sourceRevision: artifact.benchmarkRevision,
    modelInference: false,
    outcomes,
  };
}
