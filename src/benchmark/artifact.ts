import { buildEvalManifest } from "./evalManifest";
import { assertCompactVisionEvidence } from "./visionEvidence";
import { BENCHMARK_REASONING_BUDGETS, G1_MAX_NEW_TOKENS } from "./benchmarkRunner";
import { PRODUCTION_FITNESS_MAX_NEW_TOKENS } from "./productionFitness";
import type { BenchmarkReasoningBudget, BrowserAiBenchmarkArtifact, CandidateBenchmarkResult,
  LiveWikipediaSmokeResult, WebGpuCapabilities } from "./types";

export function buildBrowserAiBenchmarkArtifact(results: readonly CandidateBenchmarkResult[],
  webGpuCapabilities?: WebGpuCapabilities, liveWikipediaSmoke?: LiveWikipediaSmokeResult,
  reasoningBudgets: readonly BenchmarkReasoningBudget[] = BENCHMARK_REASONING_BUDGETS,
  metadata: { readonly machine: string; readonly benchmarkRevision: string; readonly selectedTests?: readonly string[];
    readonly externalRuntime?: import("./types").ExternalRuntimeConfig;
    readonly environment?: { readonly userAgent: string; readonly webgpu: boolean; readonly executor?: "native" | "arcanai" } } = {
    machine: "unlabeled", benchmarkRevision: "uncommitted-browser-session",
  }): BrowserAiBenchmarkArtifact {
  const detectedEnvironment = metadata.environment ?? {
    userAgent: globalThis.navigator?.userAgent ?? "unknown",
    webgpu: Boolean(globalThis.navigator && "gpu" in globalThis.navigator),
  };
  for (const result of results) if (result.visionCapability) assertCompactVisionEvidence(result.visionCapability);
  return {
    schemaVersion: metadata.externalRuntime ? 15 : 14,
    manifest: buildEvalManifest({
      benchmarkRevision: metadata.benchmarkRevision,
      candidateIds: results.map((result) => result.candidateId),
      selectedTests: metadata.selectedTests ?? ["all"],
      reasoningBudgets,
    }),
    suite: "browser-ai-benchmark-v2",
    benchmarkRevision: metadata.benchmarkRevision,
    machine: metadata.machine,
    generatedAt: new Date().toISOString(),
    environment: { ...detectedEnvironment, ...(metadata.externalRuntime
      ? { externalRuntime: metadata.externalRuntime } : { transformersJs: "4.3.2" as const }) },
    settings: {
      backend: metadata.externalRuntime?.accelerator ?? "webgpu",
      dtype: "candidate-defined",
      generationPolicy: "candidate-adapter",
      maxContextTokens: 4096,
      g1MaxNewTokens: G1_MAX_NEW_TOKENS,
      productionFitnessMaxNewTokens: PRODUCTION_FITNESS_MAX_NEW_TOKENS,
      reasoningBudgets,
    },
    ...(webGpuCapabilities ? { webGpuCapabilities } : {}),
    candidates: results,
    ...(liveWikipediaSmoke ? { liveWikipediaSmoke } : {}),
  };
}
