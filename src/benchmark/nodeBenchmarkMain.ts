import { buildBrowserAiBenchmarkArtifact } from "./artifact";
import { runCandidateBenchmark, runLiveWikipediaSmoke, BENCHMARK_REASONING_BUDGETS } from "./benchmarkRunner";
import { ExternalBenchmarkRuntimeClient } from "./externalRuntimeClient";
import { NodeBenchmarkRuntimeClient } from "./nodeRuntimeClient";
import { parseBrowserModelCard } from "./modelCards";
import type { BenchmarkReasoningBudget, BrowserAiBenchmarkArtifact, BrowserAiBenchmarkTest,
  BrowserModelCandidate, CandidateBenchmarkResult, LiveWikipediaSmokeResult } from "./types";

export interface NodeBenchmarkRunOptions {
  readonly cards: readonly unknown[];
  readonly candidate: string;
  readonly test: BrowserAiBenchmarkTest;
  readonly budget: "256" | "512" | "768" | "all";
  readonly machine: string;
  readonly benchmarkRevision: string;
  readonly liveWikipedia: boolean;
  readonly externalRuntime?: import("./types").ExternalRuntimeConfig;
  readonly executor?: "native" | "arcanai";
  readonly progress?: (message: string) => void;
}

function budgets(value: NodeBenchmarkRunOptions["budget"]): readonly BenchmarkReasoningBudget[] {
  if (value === "all") return BENCHMARK_REASONING_BUDGETS;
  return [Number(value) as BenchmarkReasoningBudget];
}

function plan(test: BrowserAiBenchmarkTest, selectedBudgets: readonly BenchmarkReasoningBudget[]) {
  return {
    production: test === "production" || test === "all",
    advanced: test === "advanced" || test === "all",
    t1Only: test === "t1",
    t2Only: test === "t2",
    budgets: test === "production" ? [] : selectedBudgets,
  };
}

export async function runNodeBenchmark(options: NodeBenchmarkRunOptions): Promise<BrowserAiBenchmarkArtifact> {
  const progress = options.progress ?? (() => undefined);
  const candidates: readonly BrowserModelCandidate[] = options.cards
    .map((card, index) => parseBrowserModelCard(card, `headless card ${index + 1}`).candidate);
  const selected = options.candidate === "all"
    ? candidates
    : candidates.filter((candidate) => candidate.id === options.candidate);
  if (!selected.length) throw new Error(`No headless benchmark candidate matched ${options.candidate}.`);
  if (options.externalRuntime && options.executor === "native")
    throw new Error("External endpoints require the ArcanAI executor.");
  if (!options.externalRuntime && selected.some(candidate => candidate.backend !== "webgpu"))
    throw new Error("External model cards require --runtime-config.");
  if (options.liveWikipedia && selected.length !== 1)
    throw new Error("Live Wikipedia smoke requires exactly one candidate.");

  if (options.test === "vision") throw new Error("Vision qualification currently requires the browser runtime.");
  const selectedBudgets = budgets(options.budget);
  const executionPlan = plan(options.test, selectedBudgets);
  const results: CandidateBenchmarkResult[] = [];
  const externalClients: ExternalBenchmarkRuntimeClient[] = [];
  const clientFactory = (onProgress: (phase: string, detail?: string) => void) => {
    if (!options.externalRuntime) return new NodeBenchmarkRuntimeClient(onProgress, options.executor ?? "arcanai");
    const client = new ExternalBenchmarkRuntimeClient(options.externalRuntime);
    externalClients.push(client);
    return client;
  };
  const userAgent = `node/${process.version} ${process.platform}/${process.arch}`;

  for (const candidate of selected) {
    progress(`Running ${candidate.id} headlessly (${options.test}, budget ${options.budget}, cached, executor ${options.executor ?? "arcanai"})`);
    results.push(await runCandidateBenchmark(candidate, progress, {
      cold: false,
      plan: executionPlan,
      userAgent,
      vision: false,
      clientFactory,
    }));
  }

  let liveWikipediaSmoke: LiveWikipediaSmokeResult | undefined;
  if (options.liveWikipedia)
    liveWikipediaSmoke = await runLiveWikipediaSmoke(selected[0]!, progress, clientFactory);

  return buildBrowserAiBenchmarkArtifact(results, undefined, liveWikipediaSmoke, selectedBudgets, {
    runtimeProvenance: externalClients.flatMap(client => client.getProvenanceHistory()),
    machine: options.machine,
    benchmarkRevision: options.benchmarkRevision,
    selectedTests: [options.test],
    ...(options.externalRuntime ? { externalRuntime: options.externalRuntime } : {}),
    environment: { userAgent, webgpu: !options.externalRuntime, executor: options.executor ?? "arcanai" },
  });
}
