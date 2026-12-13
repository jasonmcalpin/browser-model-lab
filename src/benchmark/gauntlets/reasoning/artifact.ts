import testInventory from "../../../../generated/test-inventory.json";
import { validateReferenceInventory, validateFixture } from "./validation";
import packageMetadata from "../../../../package.json";
import type {
  BrowserModelCandidate,
  ExternalRuntimeConfig,
  InitializationMetrics,
  RuntimeProvenance,
} from "../../types";
import type { BenchmarkRuntimeClient } from "../../runtimeClient";
import { adapterReport } from "../../modelAdapters";
import { trialCountFor } from "../../trialPolicy";
import executionPolicy, { validateOutputBudget } from "../../executionPolicy";
import { definition, referenceCases } from "./fixtures";
import { selectReasoning, type ReasoningSelection } from "./selection";
import {
  classifyReasoningFailure,
  runReasoningFixture,
  type ReasoningObservation,
} from "./execution";
export interface ReasoningRunOptions {
  selection?: ReasoningSelection;
  purpose: "qualification" | "discovery";
  budgets: readonly number[];
  candidates: readonly BrowserModelCandidate[];
  clientFactory: () => BenchmarkRuntimeClient;
  machine: string;
  benchmarkRevision: string;
  externalRuntime?: ExternalRuntimeConfig;
  executor?: "native" | "arcanai";
  progress: (message: string) => void;
  onEvidence?: (entry: unknown) => void;
  signal?: AbortSignal;
}
export function reasoningQualification(
  observations: readonly ReasoningObservation[],
  purpose: string,
) {
  const policy = definition.qualification;
  const categories = definition.categories.map((category) => {
    const cases = observations.filter(
      (o) => o.fixture.category === category.id,
    );
    const completed = cases.filter(
      (o) =>
        o.completionStatus === "correct-completion" ||
        o.completionStatus === "completed-with-failed-cases",
    );
    const expected = referenceCases.filter(
      (c) =>
        c.category === category.id &&
        policy.requiredLevels.includes(c.difficulty),
    );
    const coverage = expected.every((c) =>
      policy.requiredVariants.every((variant) =>
        completed.some(
          (o) =>
            o.fixture.caseId === c.id &&
            o.fixture.variant === variant &&
            o.fixture.partition === policy.requiredPartition,
        ),
      ),
    );
    const scores = completed.flatMap((o) =>
      o.trialSummary ? [o.trialSummary.medianScore] : [],
    );
    const average = scores.length
      ? scores.reduce((sum, s) => sum + s, 0) / scores.length
      : null;
    const critical = cases.some((o) =>
      o.turns.some((t) => t.score?.critical.length),
    );
    const passed =
      coverage &&
      average !== null &&
      average >= 100 * policy.minimumCategoryRatio &&
      completed.every(
        (o) =>
          o.trialSummary &&
          o.trialSummary.medianScore >= 100 * policy.minimumCaseRatio &&
          o.trialSummary.passCount >=
            Math.ceil(o.trialSummary.attemptCount / 2),
      ) &&
      (!critical || policy.allowCriticalFailures);
    return {
      category: category.id,
      tested: cases.length,
      completed: completed.length,
      averageScore: average,
      requiredCoverage: coverage,
      criticalFailures: critical,
      qualified: purpose === "qualification" && passed,
    };
  });
  return {
    purpose,
    status:
      purpose === "discovery"
        ? "discovery-only"
        : categories.every((c) => c.qualified)
          ? "qualified-observation"
          : categories.every((c) => c.requiredCoverage)
            ? "not-qualified"
            : "insufficient-coverage",
    categories,
  };
}
export async function runReasoningGauntlet(options: ReasoningRunOptions) {
  validateReferenceInventory();
  if (
    !options.budgets.length ||
    new Set(options.budgets).size !== options.budgets.length ||
    !options.candidates.length ||
    !["qualification", "discovery"].includes(options.purpose)
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: invalid reasoning execution selection",
    );
  options.budgets.forEach((budget) =>
    validateOutputBudget(budget, options.externalRuntime ? "external" : "node"),
  );
  const selected = selectReasoning(options.selection),
    results = [];
  selected.fixtures.forEach(f=>validateFixture(f));
  const requiredContext = Math.max(
    definition.requiredContextTokens,
    ...selected.cases.map((c) => c.requiredContextTokens),
  );
  if (
    options.externalRuntime &&
    options.externalRuntime.context < requiredContext
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: allocation below selected case context requirement",
    );
  if (
    options.budgets.some((budget) =>
      selected.cases.some((c) => budget < c.minimumOutputTokens),
    )
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: output allocation below case requirement",
    );
  if (
    !options.externalRuntime &&
    selected.fixtures.some((f) => f.problem.records)
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: long-context reasoning requires a runtime with exact prepared-input counting",
    );
  for (const candidate of options.candidates) {
    const client = options.clientFactory();
    let initialization: InitializationMetrics | undefined;
    let failure: ReturnType<typeof classifyReasoningFailure> | undefined;
    const observations: ReasoningObservation[] = [];
    const cancel = () => client.cancel();
    options.signal?.addEventListener("abort", cancel);
    try {
      if (options.signal?.aborted)
        throw new Error(
          "CANCELLED: evaluation cancelled before initialization",
        );
      initialization = await client.initialize(candidate);
      options.onEvidence?.({
        event: "runtime-ready",
        candidateId: candidate.id,
        initialization,
        ...("getProvenanceHistory" in client
          ? {
              provenance: (
                client as BenchmarkRuntimeClient & {
                  getProvenanceHistory: () => RuntimeProvenance[];
                }
              ).getProvenanceHistory(),
            }
          : {}),
      });
      for (const budget of options.budgets)
        for (const fixture of selected.fixtures) {
          if (options.signal?.aborted) {
            observations.push({
              fixture,
              budget,
              inputTarget:
                options.selection?.inputTokens ??
                fixture.parameters.targetInputTokens,
              calibration: [],
              completionStatus: "unexecuted-cancellation",
              turns: [],
            });
            continue;
          }
          const c = selected.cases.find((c) => c.id === fixture.caseId)!;
          if (
            c.dependencies.some(
              (id) =>
                !observations.some(
                  (o) =>
                    o.fixture.caseId === id &&
                    o.fixture.variant === fixture.variant &&
                    o.budget === budget &&
                    o.completionStatus === "correct-completion",
                ),
            )
          ) {
            observations.push({
              fixture,
              budget,
              inputTarget: null,
              calibration: [],
              completionStatus: "unexecuted-prerequisite-failure",
              turns: [],
            });
            continue;
          }
          options.progress(`${candidate.id}: ${fixture.id}, output=${budget}`);
          options.onEvidence?.({event:"case-start",candidateId:candidate.id,fixtureId:fixture.id,caseId:fixture.caseId,variant:fixture.variant,budget});
          const result = await runReasoningFixture(
            client,
            fixture,
            budget,
            trialCountFor(candidate, "direct"),
            options.selection?.inputTokens ??
              fixture.parameters.targetInputTokens ??
              undefined,
            options.onEvidence
              ? (entry) =>
                  options.onEvidence?.({ candidateId: candidate.id, entry })
              : undefined,
          );
          observations.push(result);
          options.onEvidence?.({
            event: "case-complete",
            candidateId: candidate.id,
            fixtureId: result.fixture.id,
            caseId:result.fixture.caseId,variant:result.fixture.variant,
            budget,
            completionStatus: result.completionStatus,
            trialSummary: result.trialSummary,
          });
        }
    } catch (error) {
      failure = classifyReasoningFailure(error);
    } finally {
      options.signal?.removeEventListener("abort", cancel);
      try {
        await client.disposeModel();
      } catch (error) {
        failure ??= classifyReasoningFailure(error);
      }
      client.terminate();
    }
    for (const budget of options.budgets)
      for (const fixture of selected.fixtures)
        if (
          !observations.some(
            (o) =>
              o.budget === budget &&
              o.fixture.caseId === fixture.caseId &&
              o.fixture.variant === fixture.variant,
          )
        )
          observations.push({
            fixture,
            budget,
            inputTarget:
              options.selection?.inputTokens ??
              fixture.parameters.targetInputTokens,
            calibration: [],
            completionStatus: "unexecuted-prerequisite-failure",
            turns: [],
          });
    const getProvenance = client as BenchmarkRuntimeClient & {
      getProvenanceHistory?: () => RuntimeProvenance[];
    };
    results.push({
      candidateId: candidate.id,
      modelId: candidate.modelId,
      revision: candidate.revision,
      dtype: candidate.dtype,
      pipelineTask: candidate.pipelineTask,
      family: candidate.family,
      adapter: adapterReport(candidate),
      ...(initialization ? { initialization } : {}),
      ...(failure ? { failure } : {}),
      runtimeProvenance: getProvenance.getProvenanceHistory?.() ?? [],
      reasoningGauntlet: {
        observations,
        qualifications: Object.fromEntries(
          options.budgets.map((budget) => [
            budget,
            reasoningQualification(
              observations.filter((o) => o.budget === budget),
              options.purpose,
            ),
          ]),
        ),
      },
      failures: failure
        ? [failure]
        : observations.flatMap((o) => (o.failure ? [o.failure] : [])),
    });
  }
  return {
    schemaVersion: 18 as const,
    suite: definition.id,
    generatedAt: new Date().toISOString(),
    machine: options.machine,
    benchmarkRevision: options.benchmarkRevision,
    manifest: {
      testCards:testInventory.filter(({card,canonical})=>canonical&&selected.cases.some(c=>c.id===card.id&&c.revision===card.revision)).map(e=>({id:e.card.id,revision:e.card.revision,digest:e.digest,definition:e.card})),
      manifestVersion: 1,
      evaluationRevision: definition.revision,
      scorerRevision: definition.scorerRevision,
      generatorRevision: definition.generatorRevision,
      evaluationDefinition: definition,
      purpose: options.purpose,
      selectedCases: selected.cases.map((c) => c.id),
      selectedTests: [definition.id],
      reasoningSelection: selected.selection,
      reasoningBudgets: options.budgets,
      executionDependency: packageMetadata.dependencies.arcanai,
      executionPolicy,
      measurementRevision: "separate-preflight-events-provider-v1",
      benchmarkRevision: options.benchmarkRevision,
      cases: selected.cases,
      trialPolicy: definition.trialPolicy,
    },
    environment: {
      userAgent: `node/${process.version} ${process.platform}/${process.arch}`,
      webgpu: !options.externalRuntime,
      ...(options.externalRuntime
        ? { externalRuntime: options.externalRuntime }
        : {
            transformersJs:
              packageMetadata.dependencies["@huggingface/transformers"],
          }),
      runtimeProvenance: results.flatMap((r) => r.runtimeProvenance),
      executor: options.executor ?? "arcanai",
    },
    settings: {
      backend: options.externalRuntime?.accelerator ?? "webgpu",
      dtype: "candidate-defined",
      generationPolicy: "candidate-adapter",
      requiredContextTokens: requiredContext,
      ...(options.externalRuntime
        ? { allocatedContextTokens: options.externalRuntime.context }
        : {}),
      reasoningBudgets: options.budgets,
      warmup:
        "none; inspected runtime; native cache reuse recorded by provider",
    },
    candidates: results,
  };
}
export type ReasoningArtifact = Awaited<
  ReturnType<typeof runReasoningGauntlet>
>;
