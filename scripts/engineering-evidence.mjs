import { classifyEvaluationFailure } from "../src/benchmark/evaluationFailures.mjs";
/** Projections over the existing raw test-collection evidence. Stages are NOT independent trials. */
export function engineeringProjection(result, generationEvidence = []) {
  const e = result?.engineering;
  if (!e) return null;
  const sum = (generations, key) => {
    const values = generations.map((g) => g.providerResponse?.usage?.[key]);
    return values.length && values.every(Number.isFinite)
      ? values.reduce((a, b) => a + b, 0)
      : null;
  };
  const measured = (generations, select) => {
    const values = generations.map(select);
    return values.length && values.every(Number.isFinite)
      ? values.reduce((a, b) => a + b, 0)
      : null;
  };
  const stages = (e.stages ?? []).map((s) => {
    const generations = s.loop?.generations ?? [];
    // A generation exception stops this trajectory; associate the sole retained failure without reparsing prompts.
    const retainedFailures = generationEvidence.filter((r) => r.failure);
    const failures =
      s.failure && retainedFailures.length === 1
        ? retainedFailures.map((r) => ({
            ...r.failure,
            retainedResult: r.result,
          }))
        : [];
    if (!failures.length && s.failure?.evidence) failures.push(s.failure);
    const requests =
      s.loop?.counts?.assistantTurns ??
      s.loop?.assistantTurns ??
      generations.length;
    const accountingComplete =
      requests === generations.length + failures.length;
    const generationCosts = {
      generationMs: measured(generations, (g) => g.metrics?.generationMs),
      inputTokens: sum(generations, "inputTokens"),
      outputTokens: sum(generations, "outputTokens"),
      reasoningTokens: sum(generations, "reasoningTokens"),
      visibleOutputTokens: sum(generations, "visibleOutputTokens"),
      preparedInputTokens: measured(
        generations,
        (g) => g.contextUsage?.inputTokens,
      ),
      requestInclusiveMs: measured(
        generations,
        (g) => g.metrics?.requestInclusiveMs,
      ),
      preflightMs: measured(generations, (g) => g.metrics?.preflightMs),
    };
    const completedMetrics = generations.map((g) => ({
      inputTokens: g.providerResponse?.usage?.inputTokens,
      outputTokens: g.providerResponse?.usage?.outputTokens,
      reasoningTokens: g.providerResponse?.usage?.reasoningTokens,
      visibleOutputTokens: g.providerResponse?.usage?.visibleOutputTokens,
      preparedInputTokens: g.contextUsage?.inputTokens,
      requestInclusiveMs: g.metrics?.requestInclusiveMs,
      preflightMs: g.metrics?.preflightMs,
      generationMs: g.metrics?.generationMs,
    }));
    const failedMetrics = failures.map((f) => {
      const e = f.evidence ?? {},
        retained = f.retainedResult ?? {};
      return {
        inputTokens: (e.providerResponse ?? retained.providerResponse)?.usage
          ?.inputTokens,
        outputTokens: (e.providerResponse ?? retained.providerResponse)?.usage
          ?.outputTokens,
        reasoningTokens: (e.providerResponse ?? retained.providerResponse)
          ?.usage?.reasoningTokens,
        visibleOutputTokens: (e.providerResponse ?? retained.providerResponse)
          ?.usage?.visibleOutputTokens,
        preparedInputTokens: (e.contextUsage ?? retained.contextUsage)
          ?.inputTokens,
        requestInclusiveMs:
          e.requestInclusiveMs ?? retained.metrics?.requestInclusiveMs,
        preflightMs: e.preflightMs ?? retained.metrics?.preflightMs,
        generationMs:
          e.providerResponse?.timings?.provider?.outputGenerationMs ??
          retained.metrics?.generationMs,
      };
    });
    const outcomes = [...completedMetrics, ...failedMetrics];
    const totalCosts = Object.fromEntries(
      Object.keys(generationCosts).map((key) => [
        key,
        accountingComplete &&
        outcomes.length &&
        outcomes.every((o) => Number.isFinite(o[key]))
          ? outcomes.reduce((sum, o) => sum + o[key], 0)
          : null,
      ]),
    );
    const tools = s.tools ?? [],
      isWrite = (e) =>
        ["workspace_write", "workspace_delete"].includes(e.call?.tool);
    const firstWrite = tools.findIndex(isWrite),
      firstVerify = tools.findIndex((e) => e.call?.tool === "workspace_verify");
    const verifications = tools.flatMap((e, index) =>
      e.call?.tool === "workspace_verify" &&
      e.receipt?.ok &&
      Array.isArray(e.receipt.result)
        ? [{ index, checks: e.receipt.result }]
        : [],
    );
    const failed = verifications.find((v) =>
      v.checks.some((c) => c.passed === false),
    );
    const recovered = failed
      ? verifications.some(
          (v) =>
            v.index > failed.index &&
            v.checks.length > 0 &&
            v.checks.every((c) => c.passed === true) &&
            tools.slice(failed.index + 1, v.index).some(isWrite),
        )
      : null;
    return {
      id: s.id,
      completionStatus: s.completionStatus,
      passed: s.passed ?? null,
      beforeDigest: s.before?.digest ?? null,
      afterDigest: s.after?.digest ?? null,
      inspection: s.inspection,
      execution: s.execution ?? null,
      dimensions: Object.fromEntries(
        ["functional", "architectural", "execution"].map((d) => {
          const checks = (s.checks ?? []).filter((c) => c.dimension === d);
          return [
            d,
            {
              passed: checks.filter((c) => c.passed === true).length,
              failed: checks.filter((c) => c.passed === false).length,
              unmeasured: checks.filter((c) => c.passed == null).length,
              checks: checks.map((c) => ({
                id: c.id,
                status: c.status,
                passed: c.passed,
              })),
            },
          ];
        }),
      ),
      verificationTrace: {
        scope:
          "unscored observation over recorded public verification receipts",
        verifiedBeforeFirstWriteAttempt:
          firstVerify >= 0 && (firstWrite < 0 || firstVerify < firstWrite),
        failedVerificationObserved: !!failed,
        recoveryObserved: recovered,
      },
      costs: {
        wallMs: s.wallMs ?? null,
        acceptanceMs: s.acceptanceMs ?? null,
        requests,
        completedRequests: generations.length,
        failedRequests: failures.length,
        accountingComplete,
        accountingScope: accountingComplete
          ? "all recorded request outcomes; unavailable measurements stay null"
          : "partial request accounting; completed prefix retained separately",
        completedGenerationPrefix:
          failures.length || !accountingComplete ? generationCosts : null,
        ...totalCosts,
      },
      changes: s.changes
        ? s.changes.map((c) => ({ path: c.path, kind: c.kind }))
        : null,
      failure: s.failure
        ? {
            recorded: {
              classification: s.failure.classification,
              message: s.failure.message,
              location: s.failure.location,
            },
            normalized: classifyEvaluationFailure(new Error(s.failure.message)),
            basis: "retained message; original classification preserved",
          }
        : null,
    };
  });
  const seen = new Map();
  let repeatedAcrossStages = 0,
    identicalAcrossStages = 0;
  for (const stage of e.stages ?? [])
    for (const entry of stage.tools ?? []) {
      if (
        entry.call?.tool !== "workspace_read" ||
        !entry.receipt?.ok ||
        typeof entry.receipt.result !== "string"
      )
        continue;
      const file = entry.call.args?.path;
      if (seen.has(file)) repeatedAcrossStages++;
      if (seen.get(file) === entry.receipt.result) identicalAcrossStages++;
      seen.set(file, entry.receipt.result);
    }
  const active = stages.filter(
    (s) => s.costs.requests > 0 || s.costs.wallMs !== null,
  );
  const total = (key) =>
    active.length && active.every((s) => Number.isFinite(s.costs[key]))
      ? active.reduce((sum, s) => sum + s.costs[key], 0)
      : null;
  return {
    projectionRevision: "engineering-evidence-v2",
    origin: e.origin ?? null,
    failure: (() => {
      const f =
        result.failure ??
        e.failure ??
        e.stages?.find((s) => s.failure)?.failure;
      return f
        ? {
            recorded: {
              classification: f.classification,
              message: f.message,
              location: f.location,
            },
            normalized: classifyEvaluationFailure(new Error(f.message)),
            basis: "retained message; original classification preserved",
          }
        : null;
    })(),
    cumulative: {
      scope:
        "observed trajectory, including failed work; not hypothetical cost of a successful completion",
      uniqueReadPaths: seen.size,
      repeatedReads: repeatedAcrossStages,
      identicalRepeatedReads: identicalAcrossStages,
      costs: Object.fromEntries(
        [
          "inputTokens",
          "outputTokens",
          "reasoningTokens",
          "visibleOutputTokens",
          "preparedInputTokens",
          "requestInclusiveMs",
          "generationMs",
          "preflightMs",
          "wallMs",
          "acceptanceMs",
          "requests",
          "completedRequests",
        ].map((k) => [k, total(k)]),
      ),
    },
    revision: e.revision,
    ...(e.callIntegrity ? { callIntegrity: e.callIntegrity } : {}),
    project: {
      id: e.project?.id,
      revision: e.project?.revision,
      architecture: e.project?.architecture,
    },
    initialDigest: e.initialDigest,
    finalDigest: e.final?.digest,
    guidance: {
      id: e.guidance?.id,
      digest: e.guidanceDigest,
      sources: e.guidance?.sources?.map(
        ({ repository, revision, path, sha256 }) => ({
          repository,
          revision,
          path,
          sha256,
        }),
      ),
    },
    statisticalUnit: e.statisticalUnit,
    independence: e.independence,
    guidanceTokenCost: e.guidanceTokenCost,
    cleanup: e.cleanup,
    stages,
  };
}
