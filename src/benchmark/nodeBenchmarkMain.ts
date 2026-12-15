import {runReasoningGauntlet,type ReasoningArtifact} from "./gauntlets/reasoning/artifact";
import type {ReasoningSelection} from "./gauntlets/reasoning/selection";
import { validateOutputBudget } from "./executionPolicy";
import { buildBrowserAiBenchmarkArtifact } from "./artifact";
import { runCandidateBenchmark, runLiveWikipediaSmoke, BENCHMARK_REASONING_BUDGETS } from "./benchmarkRunner";
import { ExternalBenchmarkRuntimeClient, validateExternalRuntime } from "./externalRuntimeClient";
import { NodeBenchmarkRuntimeClient } from "./nodeRuntimeClient";
import { parseBrowserModelCard } from "./modelCards";
import type { BenchmarkReasoningBudget, BrowserAiBenchmarkArtifact, BrowserAiBenchmarkTest,
  BrowserModelCandidate, CandidateBenchmarkResult, LiveWikipediaSmokeResult } from "./types";

export interface NodeBenchmarkRunOptions {
  readonly purpose?: "qualification" | "discovery";
  readonly selectedCases?: readonly string[];
  readonly cards: readonly unknown[];
  readonly candidate: string;
  readonly test: BrowserAiBenchmarkTest | "reasoning";
  readonly reasoningSelection?: ReasoningSelection;
  readonly onEvidence?: (entry: unknown) => void;
  readonly signal?: AbortSignal;
  readonly budget: string;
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

export async function runNodeBenchmark(options: NodeBenchmarkRunOptions): Promise<BrowserAiBenchmarkArtifact | ReasoningArtifact> {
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
  if (options.externalRuntime) validateExternalRuntime(options.externalRuntime);
  const selectedBudgets = budgets(options.budget);
  if (options.externalRuntime && selectedBudgets.some(budget => budget >= options.externalRuntime!.context || budget > (options.externalRuntime!.capacity?.maxOutputTokens ?? Infinity)))
    throw new Error("UNSUPPORTED_EVALUATION: output allocation exceeds selected deployment capacity");
  for (const budget of selectedBudgets) validateOutputBudget(budget, options.externalRuntime ? "external" : "node");
  if(options.test === "reasoning" && options.liveWikipedia)throw new Error("UNSUPPORTED_EVALUATION: live Wikipedia does not belong to the closed reasoning gauntlet");
  if(options.test === "reasoning") return runReasoningGauntlet({
    ...(options.reasoningSelection ? {selection: options.reasoningSelection} : {}), purpose: options.purpose ?? "discovery",
    budgets: selectedBudgets, candidates: selected, executor:options.executor??"arcanai", machine: options.machine, benchmarkRevision: options.benchmarkRevision, progress,
    ...(options.externalRuntime ? {externalRuntime: options.externalRuntime} : {}),
    ...(options.onEvidence ? {onEvidence: options.onEvidence} : {}), ...(options.signal ? {signal: options.signal} : {}),
    clientFactory: () => options.externalRuntime ? new ExternalBenchmarkRuntimeClient(options.externalRuntime)
      : new NodeBenchmarkRuntimeClient((_phase, detail) => progress(detail ?? _phase), options.executor ?? "arcanai"),
  });
  const executionPlan = { ...plan(options.test, selectedBudgets), purpose: options.purpose ?? "qualification", ...(options.selectedCases ? { selectedCases: options.selectedCases } : {}) };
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
    ...(options.purpose ? { purpose: options.purpose } : {}),
    ...(options.selectedCases ? { selectedCases: options.selectedCases } : {}),
    runtimeProvenance: externalClients.flatMap(client => client.getProvenanceHistory()),
    machine: options.machine,
    benchmarkRevision: options.benchmarkRevision,
    selectedTests: [options.test],
    ...(options.externalRuntime ? { externalRuntime: options.externalRuntime } : {}),
    environment: { userAgent, webgpu: !options.externalRuntime, executor: options.executor ?? "arcanai" },
  });
}

/** The same collection executor is used by the browser builder and plan/CLI execution. */
export async function runNodeTestCollection(options: Omit<import('./test-cards/execution').TestRunOptions,'candidates'|'clientFactory'|'runtime'> & {cards:readonly unknown[];candidate:string}) {
 const {assertIsolationReady}=await import("./engineering/lifecycle");
 await assertIsolationReady(); // Refuse a new collection before model initialization while cleanup is uncertain.
 const {runEngineering}=await import("./engineering/execution");
 const {runTestCollection}=await import('./test-cards/execution');
 const candidates=options.cards.map((c,i)=>parseBrowserModelCard(c,`test collection model ${i+1}`).candidate).filter(c=>options.candidate==='all'||c.id===options.candidate);
 if(!candidates.length)throw new Error('No selected model');
 if(options.externalRuntime)validateExternalRuntime(options.externalRuntime);
 if(!options.externalRuntime&&candidates.some(c=>c.backend!=='webgpu'))throw new Error('External model requires an operator-selected runtime profile');
 return runTestCollection({...options,engineeringExecutor:runEngineering,candidates,runtime:options.externalRuntime?'external':'node',clientFactory:()=>options.externalRuntime?new ExternalBenchmarkRuntimeClient(options.externalRuntime):new NodeBenchmarkRuntimeClient(()=>undefined,'arcanai')});
}
export {previewTestRun,effectivePreview,reasoningFixture} from './test-cards/execution';
export {scoreGeneration} from './gauntlets/reasoning/validators';

export {EngineeringWorkspace} from './engineering/workspace';

export {replayEngineeringArtifact} from './engineering/replay';

export {recoverIsolation} from './engineering/lifecycle';
