/** Catalog-only projection of recorded measurements. No provider parsing or inferred token/timing values. */
const metricKeys = [
  "firstTokenMs",
  "generationMs",
  "generatedTokens",
  "tokensPerSecond",
  "requestPreparationMs",
  "preflightMs",
  "structuredValidationMs",
  "inputTokens",
  "reasoningTokens",
  "visibleOutputTokens",
  "firstReasoningMs",
  "firstVisibleMs",
  "firstToolCallMs",
  "requestInclusiveMs",
  "requestInclusiveTokensPerSecond",
  "totalGeneratedTokens",
  "ttftMs",
  "modelMs",
  "endToEndMs",
  "toolMs",
];
const contextKeys = [
  "allocated",
  "required",
  "modelAdvertisedMaximum",
  "inputTokens",
  "outputAllocation",
  "outputTokens",
  "totalConsumed",
];
const numbers = (value, keys) =>
  Object.fromEntries(
    keys
      .filter((k) => Number.isFinite(value?.[k]) && value[k] >= 0)
      .map((k) => [k, value[k]]),
  );
export function catalogMeasurements(candidate) {
  const records = [];
  function add(result, condition) {
    if (!result?.metrics) return;
    const metrics = numbers(result.metrics, metricKeys),
      context = numbers(result.contextUsage, contextKeys);
    if (!Object.keys(metrics).length) return;
    records.push({
      ...condition,
      ...(result.providerResponse?.structuredOutput?{structuredOutput:Object.fromEntries(['revision','mode','enforcement','status','validationMs'].filter(k=>result.providerResponse.structuredOutput[k]!==undefined).map(k=>[k,result.providerResponse.structuredOutput[k]]))}:{}),
      metrics,
      context,
      counting:
        typeof result.contextUsage?.counting === "string"
          ? result.contextUsage.counting
          : null,
      termination:
        typeof result.metrics.termination === "string"
          ? result.metrics.termination
          : null,
      providerTimings: numbers(result.metrics.providerTimings, [
        "inputProcessingMs",
        "outputGenerationMs",
        "outputTokensPerSecond",
      ]),
    });
  }
  if (candidate.reasoningGauntlet) {
    for (const o of candidate.reasoningGauntlet.observations ?? [])
      for (const [turn, t] of (o.turns ?? []).entries())
        add(t.result, {
          kind: "generation",
          caseId: o.fixture.caseId,
          fixtureId: o.fixture.id,
          variant: o.fixture.variant,
          inputTarget: o.inputTarget ?? null,
          budget: o.budget,
          turn,
          source: "reasoningGauntlet.observations.turns.result",
        });
  } else if (candidate.testCollection) {
    for (const o of candidate.testCollection.observations ?? [])
      for (const [turn, g] of (o.generations ?? []).entries())
        add(g.result ?? g, {
          kind: "generation",
          caseId: o.testId,
          testRevision: o.testRevision,
          definitionDigest: o.definitionDigest,
          variant: o.variant,
          budget: null,
          turn,
          source: "testCollection.observations.generations",
        });
  } else {
    // Legacy case measurements are aggregates and retain their own names/kind.
    for (const o of candidate.productionFitness?.cases ?? [])
      add(o, {
        kind: "case",
        caseId: o.id,
        budget: null,
        source: "productionFitness.cases",
      });
    for (const [budget, value] of Object.entries(
      candidate.advancedAgent?.budgets ?? {},
    )) {
      function visit(node, caseId, source, depth = 0) {
        if (depth > 8 || !node || typeof node !== "object") return;
        if (node.metrics)
          add(node, {
            kind:
              node.metrics.generatedTokens !== undefined
                ? "generation"
                : "case",
            caseId,
            budget: Number(budget),
            source,
          });
        for (const [key, child] of Object.entries(node))
          if (
            [
              "gates",
              "g2",
              "g3",
              "t1",
              "t2",
              "runs",
              "cases",
              "results",
              "generations",
              "trials",
              "result",
            ].includes(key)
          ) {
            if (Array.isArray(child))
              child.forEach((item) =>
                visit(item, item.id ?? caseId, source + "." + key, depth + 1),
              );
            else
              visit(
                child,
                ["g2", "g3", "t1", "t2"].includes(key)
                  ? key.toUpperCase()
                  : caseId,
                source + "." + key,
                depth + 1,
              );
          }
      }
      visit(value, null, "advancedAgent.budgets." + budget);
    }
  }
  return records;
}
export function collectionCaseMetadata(artifact, observation) {
  const resolved = artifact.tests?.find(
    (t) =>
      t.card?.id === observation.testId &&
      t.card?.revision === observation.testRevision &&
      t.digest === observation.definitionDigest,
  );
  return resolved
    ? {
        title: resolved.card.title,
        categories: resolved.card.categories,
        difficulty: resolved.card.difficulty,
        limitations: resolved.card.limitations,
        partition: resolved.card.partition,
        maximum: resolved.card.scoring?.maximum,
      }
    : null;
}

/** Preserve the recorded scale; no assumption about normalized or percentage scores. */
export function reasoningScoreMaximum(artifact, observation) {
  const maxima = (artifact.candidates ?? []).flatMap(candidate =>
    (candidate.reasoningGauntlet?.observations ?? [])
      .filter(o => o.fixture?.id === observation.fixtureId && o.budget === observation.budget)
      .flatMap(o => (o.turns ?? []).flatMap(t =>
        Number.isFinite(t.score?.maximum) ? [t.score.maximum] : [])));
  return maxima.length && new Set(maxima).size === 1 ? maxima[0] : null;
}

export function declaredHardware(environment) {
  const value =
    environment?.externalRuntime?.hardware ??
    (Array.isArray(environment?.runtimeProvenance)
      ? environment.runtimeProvenance.at(-1)?.declared?.hardware
      : null);
  if (!value) return null;
  const keys = [
    "manufacturer",
    "product",
    "cpu",
    "logicalCpus",
    "osVisibleMemoryBytes",
    "gpu",
    "vramReservedBytes",
    "driver",
    "vulkanApi",
    "ssd",
    "os",
  ];
  return Object.fromEntries(
    keys
      .filter((k) => typeof value[k] === "string" || Number.isFinite(value[k]))
      .map((k) => [k, value[k]]),
  );
}
