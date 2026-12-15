/** Projections over the existing raw test-collection evidence. Stages are NOT independent trials. */
export function engineeringProjection(result) {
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
      costs: {
        wallMs: s.wallMs ?? null,
        acceptanceMs: s.acceptanceMs ?? null,
        requests: generations.length,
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
      },
      changes: s.changes
        ? s.changes.map((c) => ({ path: c.path, kind: c.kind }))
        : null,
      failure: s.failure ?? null,
    };
  });
  return {
    revision: e.revision,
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
