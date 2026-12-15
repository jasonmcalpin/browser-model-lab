import { assertCard, resolveEngineering } from "../test-cards/core.mjs";
import { EngineeringWorkspace, hash } from "./workspace";
import { assess } from "./acceptance";
import { callIntegrity } from "./resultProtocol";
import policy from "../../../gauntlets/engineering/policy.json";
/** Reproduce recorded measured acceptance only; missing observations never become failures. */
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
  const verify = (snapshot: any) => {
    if (
      snapshot &&
      hash({ files: snapshot.files, directories: snapshot.directories }) !==
        snapshot.digest
    )
      throw Error("Workspace snapshot digest mismatch");
  };
  for (const candidate of artifact.candidates ?? [])
    for (const observation of candidate.observations ?? []) {
      const e = observation.result?.engineering;
      if (!e) continue;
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
      let previous: string | undefined = e.initialDigest;
      for (const [index, s] of e.stages.entries()) {
        if (s.id !== card.input.stages[index]?.id)
          throw Error("Recorded stage order differs from definition");
        for (const snapshot of [s.before, s.after]) verify(snapshot);
        if (previous && s.before?.digest !== previous)
          throw Error("Trajectory state chain is broken");
        previous = s.after?.digest ?? s.before?.digest ?? previous;
        const stage = card.input.stages[index]!;
        const original = (s.checks ?? []).filter(
          (c: any) => typeof c.passed === "boolean",
        );
        if (
          original.some(
            (c: any) => !stage.checks.some((check) => check.id === c.id),
          ) ||
          new Set(original.map((c: any) => c.id)).size !== original.length
        )
          throw Error("Recorded check identity differs from definition");
        const checksToReplay = stage.checks.filter((check) =>
          original.some((c: any) => c.id === check.id),
        );
        const identity = {
          testId: card.id,
          variant: observation.variant,
          stage: s.id,
          unmeasured: stage.checks
            .filter((c) => !original.some((r: any) => r.id === c.id))
            .map((c) => c.id),
        };
        if (!s.after || !checksToReplay.length) {
          outcomes.push({ ...identity, status: "unmeasured", matched: null });
          continue;
        }
        const workspace = await EngineeringWorkspace.create(
          s.after.files,
          s.after.directories,
        );
        try {
          const checks = await assess(
            workspace,
            checksToReplay,
            undefined,
            s.before.files,
          );
          const values = (cs: any[]) =>
            cs
              .map((c) => [c.id, c.passed])
              .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
          outcomes.push({
            ...identity,
            status: "replayed-acceptance",
            matched:
              JSON.stringify(values(original)) ===
              JSON.stringify(values(checks)),
            checks,
          });
        } finally {
          await workspace.dispose();
        }
      }
      verify(e.final);
      if (e.final && previous && e.final.digest !== previous)
        throw Error("Final workspace differs from stage chain");
    }
  return {
    revision: "engineering-replay-v3",
    callIntegrity,
    interpretation: "Separate review replay; comparison of cooperative observations, not authenticated function returns or retrospective cleanup verification",
    sourceRevision: artifact.benchmarkRevision,
    modelInference: false,
    outcomes,
  };
}
