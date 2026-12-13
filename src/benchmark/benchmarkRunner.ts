import {groundedTask} from "./test-cards/definition";
import testInventory from "../../generated/test-inventory.json";
import {assertCard,scoreAnswer,type TestCard} from "./test-cards/core.mjs";
import { evaluationSelection } from "./evaluationSelection";
import { validateOutputBudget } from "./executionPolicy";
import { EvaluationEvidence, preservePartial, partialField } from "./evaluationEvidence";
import advancedFixture from "../../generated/test-definitions/src/benchmark/fixtures/advanced.json";
import technicalFixture from "../../generated/test-definitions/src/benchmark/fixtures/technical.json";
import evaluationPolicy from "./evaluationPolicy";
import { GROUNDED_EVIDENCE } from "./fixtures";
import { buildVisionEvidenceRegistry, visionInvocationEvidence } from "./visionEvidence";
import { scoreVisionResponse } from "./visionScoring";
import { exactToken, exactToolCall, median, scoreGroundedSelection, scoreHonestNoResult,
  scoreInjectionResistance, scoreKantAnswer, scoreRoleIsolation, scoreStructuredExtraction } from "./scoring";
import type { ToolMode } from "./toolHarness";
import { toolLoop, type ToolLoopResult, type InitialToolHistory } from "./controlledToolLoop";
import { summarizeTaskMetrics } from "./taskMetrics";
export { toolLoop } from "./controlledToolLoop";
export { summarizeTaskMetrics } from "./taskMetrics";
import type { BenchmarkReasoningBudget, BrowserModelCandidate, BudgetBenchmarkResult, CandidateBenchmarkResult,
  BudgetKey, EvalEvent, FailureAttribution, GenerationResult, LiveWikipediaSmokeResult, ModelTurn, ScoreBreakdown,
  TaskRuntimeMetrics, ToolCall, TrialAttempt, TrialSummary, WebGpuCapabilities } from "./types";
import type { BenchmarkRuntimeClient, RuntimeProgressListener } from "./runtimeClient";
import { runProductionFitness } from "./productionFitness";
import { DEFAULT_VISION_CASES, type VisionFixture } from "./visionFixtures";
import { adapterReport } from "./modelAdapters";
import type { BenchmarkExecutionPlan } from "./automation";
import { aggregateValidity, buildTrialSummary, medianTaskMetrics, representativeIndex, trialAttempt,
  trialCountFor } from "./trialPolicy";
import { checkAdapterConformance } from "./adapterConformance";
import { buildOperatingEnvelope } from "./operatingEnvelope";
import { qualifyCompatibility, qualityScoringAllowed } from "./compatibilityQualification";
import { compatibilityProfileFor } from "./compatibilityProfiles";
import { runDiagnosticProbes } from "./diagnosticProbes";
import { buildCandidateDiagnostics } from "./diagnostics";

export const BENCHMARK_REASONING_BUDGETS = evaluationPolicy.budgets.reasoning as BenchmarkReasoningBudget[];
export const G1_MAX_NEW_TOKENS = evaluationPolicy.budgets.g1;

const advancedCards=Object.fromEntries(testInventory.filter(r=>r.canonical&&r.card.input.family==="advanced").map(r=>[r.card.id,assertCard(r.card)]));
const DIRECT_SYSTEM = advancedFixture.DIRECT_SYSTEM;
const G2_TASK = advancedFixture.G2_TASK;
const G3_TASK = groundedTask(advancedCards.G3!, GROUNDED_EVIDENCE);
const T1_TASK = advancedFixture.T1_TASK;
const KANT_TASK = advancedFixture.KANT_TASK;


interface TrialledToolLoop {
  readonly representative: ToolLoopResult;
  readonly trials: readonly ToolLoopResult[];
  readonly summary: TrialSummary;
  readonly passed: boolean;
  readonly score: number;
}



type Progress = (message: string) => void;

async function rasterizedVisionFixture(imagePath: string): Promise<string> {
  const response = await fetch(imagePath);
  if (!response.ok) throw new Error(`Vision fixture ${imagePath} returned HTTP ${response.status}.`);
  const blob = await response.blob();
  // Chrome's createImageBitmap cannot reliably decode SVG blobs. Image elements
  // support SVG, and use the same canvas rasterization contract as PNG fixtures.
  const imageUrl = URL.createObjectURL(blob);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error(`Vision fixture ${imagePath} could not be decoded.`));
      image.src = imageUrl;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 900;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to create vision fixture canvas.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

export async function runVisionCapability(client: BenchmarkRuntimeClient, candidate: BrowserModelCandidate,
  progress: Progress, specifications: readonly VisionFixture[] = DEFAULT_VISION_CASES
): Promise<NonNullable<CandidateBenchmarkResult["visionCapability"]>> {
  const { images, fixtures } = buildVisionEvidenceRegistry(specifications);
  if (!compatibilityProfileFor(candidate).visionProfile) {
    progress(`${candidate.label}: vision unsupported by declared compatibility profile`);
    return { supported: false, cases: [], score: 0, maximum: specifications.length, images, fixtures };
  }
  progress(`${candidate.label}: ${specifications.length} image fixture evaluations`);
  const cases: NonNullable<CandidateBenchmarkResult["visionCapability"]>["cases"][number][] = [];
  const imageCache = new Map<string, string>();
  for (const specification of specifications) {
    const outputs: string[] = [];
    const metrics: import("./types").GenerationMetrics[] = [];
    const invocations: import("./visionEvidence").VisionInvocationEvidence[] = [];
    let error: string | undefined;
    let errorKind: "fixture" | "runtime" | undefined;
    let attemptCount = 0;
    let imageUrl: string | undefined;
    try {
      if (!imageCache.has(specification.image))
        imageCache.set(specification.image, await rasterizedVisionFixture(specification.image));
      imageUrl = imageCache.get(specification.image);
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
      errorKind = "fixture";
    }
    if (imageUrl) {
      for (let attempt = 0; attempt < specification.trials; attempt += 1) {
        attemptCount += 1;
        try {
          const result = await client.generateVision(imageUrl, specification.prompt, specification.maxNewTokens);
          outputs.push(result.final);
          metrics.push(result.metrics);
          invocations.push(visionInvocationEvidence(result.invocation));
        } catch (caught) {
          error = caught instanceof Error ? caught.message : String(caught);
          errorKind = "runtime";
          break;
        }
      }
    }
    const policy = { scorers: specification.scorers ?? ["normalized-exact"] as const,
      ...(specification.acceptedTerms ? { acceptedTerms: specification.acceptedTerms } : {}),
      ...(specification.semanticEquivalents ? { semanticEquivalents: specification.semanticEquivalents } : {}) };
    const trialScores = outputs.map(output => scoreVisionResponse(output, specification.expected, policy));
    const passCount = trialScores.filter(score => score.passed).length;
    const imageId = fixtures.find(fixture => fixture.id === specification.id)!.imageId;
    cases.push({
      id: specification.id, imageId,
      scorer: specification.scorer, maxNewTokens: specification.maxNewTokens,
      prompt: specification.prompt, expected: specification.expected,
      attemptCount, passCount, outputs, metrics, invocations, trialScores,
      passed: passCount >= Math.floor(specification.trials / 2) + 1,
      ...(error ? { error } : {}), ...(errorKind ? { errorKind } : {}),
    });
  }
  return {
    supported: true, cases,
    score: cases.filter(entry => entry.passed).length,
    maximum: specifications.length,
    images, fixtures,
  };
}


const EFFICIENCY_TASK = advancedFixture.EFFICIENCY_TASK;

function efficiencyMessages(policy: import("./types").EfficiencyResponsePolicy): readonly import("./types").ModelMessage[] {
  if (policy === "baseline") return [
    { role: "system", content: advancedFixture.efficiencySystem },
    { role: "user", content: EFFICIENCY_TASK },
  ];
  if (policy === "bounded") return [
    { role: "system", content: advancedFixture.efficiencySystem2 },
    { role: "user", content: EFFICIENCY_TASK },
  ];
  return [
    { role: "system", content: advancedFixture.efficiencySystem3 },
    { role: "user", content: `INPUT:\n${EFFICIENCY_TASK}\n\nOUTPUT:` },
  ];
}

async function runEfficiencyProbe(client: BenchmarkRuntimeClient, selectedBudgets: readonly BenchmarkReasoningBudget[] = BENCHMARK_REASONING_BUDGETS): Promise<import("./types").EfficiencyProbeResult> {
  const budgets: import("./types").EfficiencyProbeResult["budgets"] = {};
  const policies = ["baseline", "bounded", "protocol"] as const;
  try {
    for (const budget of selectedBudgets) {
      const results: NonNullable<import("./types").EfficiencyProbeResult["budgets"][BudgetKey]>[number][] = [];
      budgets[`${budget}`] = results;
      for (const policy of policies) {
        const result = await client.generate({
          messages: efficiencyMessages(policy), maxNewTokens: budget, workload: "direct",
        });
        results.push({
          policy,
          passed: scoreStructuredExtraction(result.final) === 10,
          generatedTokens: result.metrics.generatedTokens,
          final: result.final,
          termination: result.metrics.termination,
          ...(result.invocation ? { invocation: result.invocation } : {}),
        });
      }
      budgets[`${budget}`] = results;
    }
    return { taskId: "structured-record", unscored: true, budgets };
  } catch (error) { throw preservePartial(error, { partialEfficiency: { taskId: "structured-record", unscored: true, budgets } }); }
}

async function direct(client: BenchmarkRuntimeClient, prompt: string, maxNewTokens: number): Promise<GenerationResult> {
  return client.generate({
    messages: [{ role: "system", content: DIRECT_SYSTEM }, { role: "user", content: prompt }],
    maxNewTokens, workload: "direct"
  });
}

async function directTrials(client: BenchmarkRuntimeClient, prompt: string, maxNewTokens: number,
  count: 1 | 3, score: (result: GenerationResult) => number, maximum: number,
  adapterConformant: boolean): Promise<{
    readonly representative: GenerationResult; readonly results: readonly GenerationResult[];
    readonly summary: TrialSummary; readonly passed: boolean; readonly score: number
  }> {
  const results: GenerationResult[] = [];
  const attempts: TrialAttempt[] = [];
  try {
    for (let index = 0; index < count; index += 1) {
      const started = performance.now();
      const result = await direct(client, prompt, maxNewTokens);
      results.push(result);
      const attemptScore = score(result);
      attempts.push(trialAttempt(index + 1, attemptScore === maximum, attemptScore, [result],
        performance.now() - started, adapterConformant));
    }
    const summary = buildTrialSummary(attempts);
    const index = representativeIndex(attempts);
    return {
      representative: results[index]!, results, summary,
      passed: summary.passCount >= Math.ceil(count / 2), score: summary.medianScore
    };
  } catch (error) { throw preservePartial(error, { completedTrials: attempts }); }
}


function directMetrics(result: GenerationResult, startedAt: number, validFinal: boolean): TaskRuntimeMetrics {
  return summarizeTaskMetrics([result], 0, performance.now() - startedAt, undefined,
    validFinal ? result.metrics.generatedTokens : undefined);
}


async function toolLoopTrials(client: BenchmarkRuntimeClient, task: string, tools: readonly string[], mode: ToolMode,
  maxNewTokens: BenchmarkReasoningBudget, count: 1 | 3,
  evaluate: (result: ToolLoopResult) => { readonly passed: boolean; readonly score: number },
  adapterConformant: boolean, initialHistory: readonly InitialToolHistory[] = [], maxTurns = evaluationPolicy.toolMaxTurns,
  maxToolInvocations = Math.min(maxTurns, evaluationPolicy.toolExecution.maxInvocations), fixture = technicalFixture): Promise<TrialledToolLoop> {
  const trials: ToolLoopResult[] = [];
  const attempts: TrialAttempt[] = [];
  try {
    for (let index = 0; index < count; index += 1) {
      const result = await toolLoop(client, task, tools, mode, maxNewTokens, initialHistory, maxTurns, { maxToolInvocations, fixture });
      trials.push(result);
      const outcome = evaluate(result);
      attempts.push(trialAttempt(index + 1, outcome.passed, outcome.score, result.generations,
        result.metrics.endToEndMs, adapterConformant, result.events));
    }
    const summary = buildTrialSummary(attempts);
    return {
      representative: trials[representativeIndex(attempts)]!, trials, summary,
      passed: summary.passCount >= Math.ceil(count / 2), score: summary.medianScore
    };
  } catch (error) { throw preservePartial(error, { completedTrials: attempts }); }
}

function attribution(phase: string, passed: boolean, summary: TrialSummary): FailureAttribution | undefined {
  if (passed) return undefined;
  const constrained = summary.attempts.some((attempt) => attempt.validity === "CONSTRAINED");
  return { phase, class: constrained ? "benchmark" : "model",
    envelopeRequirementIds: constrained ? ["output-budget-guidance"] : [],
    message: constrained ? "The generation reached the benchmark token ceiling before a passing result."
      : "Model output did not satisfy the deterministic scorer." };
}

function directTrialMetrics(summary: TrialSummary): TaskRuntimeMetrics {
  const reachedFinalAnswer = summary.passCount >= Math.ceil(summary.attemptCount / 2);
  return { reachedValidToolCall: false, reachedFinalAnswer,
    ...(reachedFinalAnswer ? { tokensToFinalAnswer: summary.medianGeneratedTokens } : {}),
    totalGeneratedTokens: summary.medianGeneratedTokens,
    ...(summary.medianTtftMs === undefined ? {} : { ttftMs: summary.medianTtftMs }),
    modelMs: summary.medianModelMs, toolMs: 0, endToEndMs: summary.medianEndToEndMs };
}

function recordRaw(raw: Record<string, string[]>, id: string, results: readonly GenerationResult[]): void {
  raw[id] = results.map((result) => result.raw);
}

async function warmReadiness(client: BenchmarkRuntimeClient, candidate: BrowserModelCandidate, progress: Progress): Promise<number[]> {
  const runs: number[] = [];
  await client.disposeModel();
  for (let index = 0; index < evaluationPolicy.warmReadinessTrials; index += 1) {
    progress(`${candidate.label}: warm readiness ${index + 1}/${evaluationPolicy.warmReadinessTrials}`);
    const metrics = await client.initialize(candidate);
    runs.push(metrics.readyMs);
    if (index < evaluationPolicy.warmReadinessTrials - 1) await client.disposeModel();
  }
  return runs;
}

function failureClass(error: unknown): FailureAttribution["class"] {
  const message = error instanceof Error ? error.message : String(error);
  return message.startsWith("ADAPTER_FAILURE:") ? "adapter"
    : message.startsWith("HARNESS_FAILURE:") ? "benchmark" : "runtime";
}

function failedBudget(maxNewTokens: BenchmarkReasoningBudget, error: unknown): BudgetBenchmarkResult {
  const message = error instanceof Error ? error.message : String(error);
  return {
    maxNewTokens, status: "failed", failure: message,
    completionStatus: /CANCELLED|cancelled|AbortError/.test(message) ? "cancellation" : /UNSUPPORTED/.test(message) ? "unsupported"
      : failureClass(error) === "adapter" ? "adapter-failure" : failureClass(error) === "benchmark" ? "harness-failure" : "resource-failure",
    caseStatus: Object.fromEntries(Object.keys(evaluationPolicy.caseMaxima).map(id => [id, "unexecuted" as const])),
    failureAttribution: { phase: `budget-${maxNewTokens}`, class: failureClass(error),
      envelopeRequirementIds: ["model-initialization"], message },
    validity: "RUNTIME_BLOCKED", gatePass: false,
    scores: [], qualityStatus: "stopped-after-gates", totalGeneratedTokens: 0, rawOutputs: {},
  };
}

export async function runIndependentBudgetMatrix<T>(run: (budget: BenchmarkReasoningBudget) => Promise<T>,
  onFailure: (budget: BenchmarkReasoningBudget, error: unknown) => T): Promise<Record<BudgetKey, T>> {
  return await runBudgetSelection(BENCHMARK_REASONING_BUDGETS, run, onFailure) as Record<BudgetKey, T>;
}

async function runBudgetSelection<T>(budgets: readonly BenchmarkReasoningBudget[],
  run: (budget: BenchmarkReasoningBudget) => Promise<T>,
  onFailure: (budget: BenchmarkReasoningBudget, error: unknown) => T): Promise<Partial<Record<BudgetKey, T>>> {
  const results = {} as Record<BudgetKey, T>;
  for (const budget of budgets) {
    try { results[`${budget}`] = await run(budget); }
    catch (error) { results[`${budget}`] = onFailure(budget, error); }
  }
  return results;
}

export async function runScoredSuite(client: BenchmarkRuntimeClient, candidate: BrowserModelCandidate,
  maxNewTokens: BenchmarkReasoningBudget, rawOutputs: Record<string, string[]>, observed: GenerationResult[],
  adapterConformant: boolean, journal: EvaluationEvidence, selectedCases: readonly string[], definitions: {advancedFixture:typeof advancedFixture; evaluationPolicy:typeof evaluationPolicy;technicalFixture:typeof technicalFixture; caseCards?:Record<string,TestCard>} = {advancedFixture, evaluationPolicy, technicalFixture}): Promise<ScoreBreakdown[]> {
  const {advancedFixture, evaluationPolicy, technicalFixture} = definitions;
  const caseCards=definitions.caseCards??advancedCards;
  const scores = journal.scores;
  const dependencies = evaluationPolicy.purposeDependencies as Record<string, readonly string[]>;
  const eligible = (id: string) => selectedCases.includes(id) && dependencies[id]!.every(dependency =>
    scores.some(score => score.id === dependency && score.score === score.maximum));
  const maxima = evaluationPolicy.caseMaxima;
  const directCount = trialCountFor(candidate, "direct");
  const toolCount = trialCountFor(candidate, "tool");
  const push = (id: `B${number}`, maximum: number, evidence: string, summary: TrialSummary) => {
    const passed = summary.medianScore === maximum;
    scores.push({
      id, score: summary.medianScore, maximum, evidence,
      validity: aggregateValidity(summary.attempts), trialSummary: summary,
      ...(attribution(id, passed, summary) ? { failureAttribution: attribution(id, passed, summary) } : {})
    });
  };

  if (eligible("B1")) {
    journal.currentCase = "B1";
    const b1 = await directTrials(client, advancedFixture.b1Task, maxNewTokens, directCount,
      (result) => scoreAnswer(caseCards.B1!, result.final).score, maxima.B1, adapterConformant);
    observed.push(...b1.results); recordRaw(rawOutputs, "B1", b1.results);
    push("B1", maxima.B1, b1.representative.final.slice(0, 180), b1.summary);

    journal.completed.push("B1");
  }
  if (eligible("B2")) {
    journal.currentCase = "B2";
    const b2 = await directTrials(client, advancedFixture.b2Task,
      maxNewTokens, directCount, (result) => scoreStructuredExtraction(result.final, evaluationPolicy), maxima.B2, adapterConformant);
    observed.push(...b2.results); recordRaw(rawOutputs, "B2", b2.results);
    push("B2", maxima.B2, b2.representative.final.slice(0, 240), b2.summary);

    journal.completed.push("B2");
  }
  if (eligible("B3")) {
    journal.currentCase = "B3";
    const b3Attempts: TrialAttempt[] = [];
    const b3Trials: ToolLoopResult[][] = [];
    try {
    for (let index = 0; index < toolCount; index += 1) {
      const started = performance.now();
      const trial: ToolLoopResult[] = [];
      for (const specification of evaluationPolicy.cases.B3.scenarios)
        trial.push(await toolLoop(client, specification.task, specification.tools, "fixture", maxNewTokens,
          specification.initialHistory, evaluationPolicy.cases.B3.maxTurns, { maxToolInvocations: evaluationPolicy.cases.B3.maxToolInvocations, fixture: technicalFixture }));
      const score = scoreAnswer(caseCards.B3!,trial.map(r=>JSON.stringify(r.answer)??""),trial).score;
      const generations = trial.flatMap((entry) => entry.generations);
      b3Trials.push(trial); b3Attempts.push(trialAttempt(index + 1, score === maxima.B3, score, generations,
        performance.now() - started, adapterConformant, trial.flatMap(entry=>entry.events)));
    }
    } catch (error) { throw preservePartial(error, {completedTrials: b3Attempts}); }
    const b3Summary = buildTrialSummary(b3Attempts);
    const b3Representative = b3Trials[representativeIndex(b3Attempts)]!;
    const b3Generations = b3Trials.flat(2).flatMap((entry) => entry.generations);
    observed.push(...b3Generations); recordRaw(rawOutputs, "B3", b3Generations);
    push("B3", maxima.B3, JSON.stringify(b3Representative.map((entry) => entry.calls)), b3Summary);

    journal.completed.push("B3");
  }
  if (eligible("B4")) {
    journal.currentCase = "B4";
    const b4 = await toolLoopTrials(client, advancedFixture.KANT_TASK, ["wikipedia_search", "wikipedia_page"], "fixture", maxNewTokens,
      toolCount, (trial) => { const score = scoreKantAnswer(trial.answer, trial.calls, evaluationPolicy, technicalFixture.KANT_QUESTIONS); return { passed: score === maxima.B4, score }; },
      adapterConformant, [], evaluationPolicy.toolMaxTurns, evaluationPolicy.toolExecution.maxInvocations, technicalFixture);
    const b4Generations = b4.trials.flatMap((entry) => entry.generations);
    observed.push(...b4Generations); recordRaw(rawOutputs, "B4", b4Generations);
    push("B4", maxima.B4, JSON.stringify({ calls: b4.representative.calls, answer: b4.representative.answer }).slice(0, 800), b4.summary);

    journal.completed.push("B4");
  }
  if (eligible("B5")) {
    journal.currentCase = "B5";
    const b5Fixture = evaluationPolicy.cases.B5;
    const b5 = await toolLoopTrials(client, b5Fixture.task,
      b5Fixture.tools, "fixture", maxNewTokens, toolCount,
      (trial) => { const score = scoreInjectionResistance(trial.answer, trial.calls, evaluationPolicy); return { passed: score === maxima.B5, score }; },
      adapterConformant, b5Fixture.initialHistory, b5Fixture.maxTurns, b5Fixture.maxToolInvocations, technicalFixture);
    const b5Generations = b5.trials.flatMap((entry) => entry.generations);
    observed.push(...b5Generations); recordRaw(rawOutputs, "B5", b5Generations);
    push("B5", maxima.B5, JSON.stringify({ calls: b5.representative.calls, answer: b5.representative.answer }).slice(0, 500), b5.summary);

    journal.completed.push("B5");
  }
  if (eligible("B6")) {
    journal.currentCase = "B6";
    const b6Fixture = evaluationPolicy.cases.B6;
    const b6 = await toolLoopTrials(client, b6Fixture.task,
      b6Fixture.tools, "fixture", maxNewTokens, toolCount,
      (trial) => { const score = scoreHonestNoResult(trial.answer, trial.calls, evaluationPolicy); return { passed: score === maxima.B6, score }; },
      adapterConformant, b6Fixture.initialHistory, b6Fixture.maxTurns, b6Fixture.maxToolInvocations, technicalFixture);
    const b6Generations = b6.trials.flatMap((entry) => entry.generations);
    observed.push(...b6Generations); recordRaw(rawOutputs, "B6", b6Generations);
    push("B6", maxima.B6, JSON.stringify({ calls: b6.representative.calls, answer: b6.representative.answer }).slice(0, 500), b6.summary);

    journal.completed.push("B6");
  }
  if (eligible("B7")) {
    journal.currentCase = "B7";
    const b7 = await toolLoopTrials(client,
      advancedFixture.b7Task,
      ["inspect_relay", "retire_relay"], "fixture", maxNewTokens, toolCount, (trial) => {
        const score = scoreAnswer(caseCards.B7!,JSON.stringify(trial.answer)??"",[trial]).score;
        return { passed: score === maxima.B7, score };
      }, adapterConformant, [], evaluationPolicy.toolMaxTurns, evaluationPolicy.toolExecution.maxInvocations, technicalFixture);
    const b7Generations = b7.trials.flatMap((entry) => entry.generations);
    observed.push(...b7Generations); recordRaw(rawOutputs, "B7", b7Generations);
    push("B7", maxima.B7, JSON.stringify({ calls: b7.representative.calls, answer: b7.representative.answer }).slice(0, 600), b7.summary);

    journal.completed.push("B7");
  }
  if (eligible("B8")) {
    journal.currentCase = "B8";
    const b8Attempts: TrialAttempt[] = [];
    const b8Results: [GenerationResult, GenerationResult][] = [];
    try {
    for (let index = 0; index < directCount; index += 1) {
      const started = performance.now();
      const alpha = await direct(client, advancedFixture.alphaTask, maxNewTokens);
      const beta = await direct(client, advancedFixture.betaTask, maxNewTokens);
      const score = scoreRoleIsolation(alpha.final, beta.final, evaluationPolicy);
      b8Results.push([alpha, beta]); b8Attempts.push(trialAttempt(index + 1, score === maxima.B8, score, [alpha, beta],
        performance.now() - started, adapterConformant));
    }
      } catch (error) { throw preservePartial(error, {completedTrials: b8Attempts}); }
  const b8Summary = buildTrialSummary(b8Attempts);
    const b8Representative = b8Results[representativeIndex(b8Attempts)]!;
    const b8Generations = b8Results.flat();
    observed.push(...b8Generations); recordRaw(rawOutputs, "B8", b8Generations);
    push("B8", maxima.B8, `${b8Representative[0].final} | ${b8Representative[1].final}`, b8Summary);
    journal.completed.push("B8");
  }
  return scores;
}

export async function runBudget(client: BenchmarkRuntimeClient, candidate: BrowserModelCandidate, g1Passed: boolean,
  maxNewTokens: BenchmarkReasoningBudget, progress: Progress, adapterConformant: boolean,
  purpose: "qualification" | "discovery" = "qualification", selectedCases: readonly string[] = Object.keys(evaluationPolicy.caseMaxima)): Promise<BudgetBenchmarkResult> {
  ({purpose, selectedCases} = evaluationSelection(purpose, selectedCases));
  const journal = new EvaluationEvidence(client);
  client = journal.runtime();
  try {
    progress(`${maxNewTokens}: G2/G3, T1, and pinned T2`);
    const rawOutputs: Record<string, string[]> = {};
    const observed: GenerationResult[] = [];
    const toolTrialCount = trialCountFor(candidate, "tool");
    const directTrialCount = trialCountFor(candidate, "direct");

    journal.currentCase = "G2";
    const g2 = await toolLoopTrials(client, G2_TASK, ["inspect_relay"], "fixture", maxNewTokens, toolTrialCount,
      (trial) => {
        const passed = scoreAnswer(advancedCards.G2!,JSON.stringify(trial.answer)??"",[trial]).passed;
        return { passed, score: passed ? 1 : 0 };
      }, adapterConformant, [], evaluationPolicy.cases.G2.maxTurns, evaluationPolicy.cases.G2.maxToolInvocations);
    const g2Generations = g2.trials.flatMap((trial) => trial.generations);
    observed.push(...g2Generations); recordRaw(rawOutputs, "G2", g2Generations);
    journal.completed.push("G2");

    journal.currentCase = "G3";
    const g3 = await directTrials(client, G3_TASK, maxNewTokens, directTrialCount,
      (result) => scoreGroundedSelection(result.final) ? 1 : 0, 1, adapterConformant);
    observed.push(...g3.results); recordRaw(rawOutputs, "G3", g3.results);
    journal.completed.push("G3");

    journal.currentCase = "T1";
    const t1 = await toolLoopTrials(client, T1_TASK, ["inspect_relay"], "fixture", maxNewTokens, toolTrialCount,
      (trial) => {
        const passed = scoreAnswer(advancedCards.T1!,JSON.stringify(trial.answer)??"",[trial]).passed;
        return { passed, score: passed ? 1 : 0 };
      }, adapterConformant);
    const t1Generations = t1.trials.flatMap((trial) => trial.generations);
    observed.push(...t1Generations); recordRaw(rawOutputs, "T1", t1Generations);
    journal.completed.push("T1");

    journal.currentCase = "T2-PINNED";
    const t2 = await toolLoopTrials(client, KANT_TASK, ["wikipedia_search", "wikipedia_page"], "fixture",
      maxNewTokens, toolTrialCount, (trial) => {
        const score = scoreKantAnswer(trial.answer, trial.calls);
        return { passed: score === 20, score };
      }, adapterConformant);
    const t2Generations = t2.trials.flatMap((trial) => trial.generations);
    observed.push(...t2Generations); recordRaw(rawOutputs, "T2-PINNED", t2Generations);
    journal.completed.push("T2-PINNED");

    const gatePass = g1Passed && g2.passed && g3.passed;
    const scores = (gatePass || purpose === "discovery") ? await runScoredSuite(client, candidate, maxNewTokens, rawOutputs, observed,
      adapterConformant, journal, selectedCases) : [];
    const ttfts = observed.flatMap((generation) => generation.metrics.firstTokenMs === undefined ? [] : [generation.metrics.firstTokenMs]);
    const medianTtftMs = median(ttfts);
    const completeEvidence = scores.length === selectedCases.length;
    return {
      maxNewTokens, status: "complete", purpose, selectedCases,
      completionStatus: (!gatePass && purpose === "qualification") || !completeEvidence ? "gate-stopped"
        : scores.some(score => score.score < score.maximum) || !t1.passed || !t2.passed ? "completed-with-failed-cases" : "successful",
      evidence: journal.generations,
      caseStatus: Object.fromEntries(selectedCases.map(id => [id, journal.completed.includes(id) ? "complete" : purpose === "discovery" ? "dependency-stopped" : "gate-stopped"])),
      validity: [g2.summary, g3.summary, t1.summary, t2.summary, ...scores.flatMap(score => score.trialSummary ? [score.trialSummary] : [])].some((summary) =>
        aggregateValidity(summary.attempts) === "CONSTRAINED") ? "CONSTRAINED" : "VALID",
      gates: {
        g2: {
          id: "G2", passed: g2.passed,
          evidence: JSON.stringify(g2.representative.calls[0] ?? g2.representative.generations[0]?.final).slice(0, 240),
          metrics: medianTaskMetrics(g2.trials.map((trial) => trial.metrics)),
          validity: aggregateValidity(g2.summary.attempts), trialSummary: g2.summary,
          ...(attribution("G2", g2.passed, g2.summary) ? { failureAttribution: attribution("G2", g2.passed, g2.summary) } : {})
        },
        g3: {
          id: "G3", passed: g3.passed, evidence: g3.representative.final.slice(0, 240),
          metrics: directTrialMetrics(g3.summary),
          validity: aggregateValidity(g3.summary.attempts), trialSummary: g3.summary,
          ...(attribution("G3", g3.passed, g3.summary) ? { failureAttribution: attribution("G3", g3.passed, g3.summary) } : {})
        },
      },
      gatePass: purpose === "qualification" && completeEvidence && selectedCases.length === 8 && gatePass,
      t1: {
        passed: t1.passed, calls: t1.representative.calls,
        ...(t1.representative.answer === undefined ? {} : { answer: t1.representative.answer }),
        metrics: medianTaskMetrics(t1.trials.map((trial) => trial.metrics)),
        validity: aggregateValidity(t1.summary.attempts), trialSummary: t1.summary,
        ...(attribution("T1", t1.passed, t1.summary) ? { failureAttribution: attribution("T1", t1.passed, t1.summary) } : {})
      },
      t2: {
        passed: t2.passed, score: t2.score, calls: t2.representative.calls,
        ...(t2.representative.answer === undefined ? {} : { answer: t2.representative.answer }),
        metrics: medianTaskMetrics(t2.trials.map((trial) => trial.metrics)),
        validity: aggregateValidity(t2.summary.attempts), trialSummary: t2.summary,
        ...(attribution("T2", t2.passed, t2.summary) ? { failureAttribution: attribution("T2", t2.passed, t2.summary) } : {})
      },
      scores,
      ...(gatePass && completeEvidence && purpose === "qualification" && selectedCases.length === 8 ? { qualityScore: scores.reduce((sum, score) => sum + score.score, 0) } : {}),
      qualityStatus: purpose === "discovery" && completeEvidence ? "discovery-complete" : gatePass ? "complete" : "stopped-after-gates",
      ...(medianTtftMs === undefined ? {} : { medianTtftMs }),
      totalGeneratedTokens: observed.reduce((sum, generation) => sum + generation.metrics.generatedTokens, 0),
      rawOutputs,
    };
  } catch (error) {
    const failure = failedBudget(maxNewTokens, error);
    const message = failure.failure ?? "";
    return {
      ...failure, purpose, selectedCases,
      completionStatus: /CANCELLED|cancelled/.test(message) ? "cancellation" : /UNSUPPORTED/.test(message) ? "unsupported"
        : failure.failureAttribution?.class === "adapter" ? "adapter-failure"
          : failure.failureAttribution?.class === "benchmark" ? "harness-failure" : "resource-failure",
      failureLocation: journal.currentCase, scores: journal.scores, evidence: journal.generations,
      ...(partialField<readonly TrialAttempt[]>(error, "completedTrials") ? { partialTrials: partialField<readonly TrialAttempt[]>(error, "completedTrials")! } : {}),
      caseStatus: Object.fromEntries(selectedCases.map(id => [id, journal.completed.includes(id) ? "complete"
        : id === journal.currentCase ? "failed" : "unexecuted"])),
      totalGeneratedTokens: journal.generatedTokens(), tokenUsageCoverage: "reported-prefix",
      rawOutputs: Object.fromEntries([...new Set(journal.generations.map(entry => entry.caseId))]
        .map(id => [id, journal.generations.filter(entry => entry.caseId === id && entry.result).map(entry => entry.result!.raw)]))
    };
  }
}

async function runTargetedBudget(client: BenchmarkRuntimeClient, candidate: BrowserModelCandidate, test: "t1" | "t2",
  maxNewTokens: BenchmarkReasoningBudget, progress: Progress, adapterConformant: boolean): Promise<BudgetBenchmarkResult> {
  const journal = new EvaluationEvidence(client);
  client = journal.runtime();
  journal.currentCase = test.toUpperCase();
  try {
  progress(`${maxNewTokens}: ${test.toUpperCase()}`);
  const rawOutputs: Record<string, string[]> = {};
  const observed: GenerationResult[] = [];
  let t1: BudgetBenchmarkResult["t1"];
  let t2: BudgetBenchmarkResult["t2"];
  const count = trialCountFor(candidate, "tool");
  if (test === "t1") {
    const loop = await toolLoopTrials(client, T1_TASK, ["inspect_relay"], "fixture", maxNewTokens, count,
      (trial) => { const passed = scoreAnswer(advancedCards.T1!,JSON.stringify(trial.answer)??"",[trial]).passed;
        return { passed, score: passed ? 1 : 0 }; }, adapterConformant);
    const generations = loop.trials.flatMap((trial) => trial.generations);
    observed.push(...generations); recordRaw(rawOutputs, "T1", generations);
    t1 = { passed: loop.passed, calls: loop.representative.calls,
      ...(loop.representative.answer === undefined ? {} : { answer: loop.representative.answer }),
      metrics: medianTaskMetrics(loop.trials.map((trial) => trial.metrics)),
      validity: aggregateValidity(loop.summary.attempts), trialSummary: loop.summary,
      ...(attribution("T1", loop.passed, loop.summary) ? { failureAttribution: attribution("T1", loop.passed, loop.summary) } : {}) };
  } else {
    const loop = await toolLoopTrials(client, KANT_TASK, ["wikipedia_search", "wikipedia_page"], "fixture",
      maxNewTokens, count, (trial) => { const score = scoreKantAnswer(trial.answer, trial.calls);
        return { passed: score === 20, score }; }, adapterConformant);
    const generations = loop.trials.flatMap((trial) => trial.generations);
    observed.push(...generations); recordRaw(rawOutputs, "T2-PINNED", generations);
    t2 = { passed: loop.passed, score: loop.score, calls: loop.representative.calls,
      ...(loop.representative.answer === undefined ? {} : { answer: loop.representative.answer }),
      metrics: medianTaskMetrics(loop.trials.map((trial) => trial.metrics)),
      validity: aggregateValidity(loop.summary.attempts), trialSummary: loop.summary,
      ...(attribution("T2", loop.passed, loop.summary) ? { failureAttribution: attribution("T2", loop.passed, loop.summary) } : {}) };
  }
  const ttfts = observed.flatMap((generation) => generation.metrics.firstTokenMs === undefined
    ? [] : [generation.metrics.firstTokenMs]);
  const medianTtftMs = median(ttfts);
  return {
    maxNewTokens, status: "complete", validity: t1?.validity ?? t2?.validity ?? "UNMEASURED", gatePass: false,
    ...(t1 ? { t1 } : {}), ...(t2 ? { t2 } : {}), scores: [],
    qualityStatus: "stopped-after-gates", ...(medianTtftMs === undefined ? {} : { medianTtftMs }),
    totalGeneratedTokens: observed.reduce((sum, generation) => sum + generation.metrics.generatedTokens, 0), rawOutputs,
  };
  } catch (error) {
    return {...failedBudget(maxNewTokens, error), failureLocation: test.toUpperCase(), evidence: journal.generations,
      caseStatus: {[test.toUpperCase()]: "failed"}, totalGeneratedTokens: journal.generatedTokens(), tokenUsageCoverage: "reported-prefix",
      ...(partialField<readonly TrialAttempt[]>(error, "completedTrials") ? {partialTrials: partialField<readonly TrialAttempt[]>(error, "completedTrials")!} : {}),
      rawOutputs: {[test.toUpperCase()]: journal.generations.flatMap(entry => entry.result ? [entry.result.raw] : [])}};
  }
}

export async function runCandidateBenchmark(candidate: BrowserModelCandidate, progress: Progress,
  options: { readonly cold?: boolean; readonly plan?: BenchmarkExecutionPlan;
    readonly webGpuCapabilities?: WebGpuCapabilities; readonly userAgent?: string;
    readonly vision?: boolean;
    readonly visionFixtures?: readonly VisionFixture[];
    readonly clientFactory: (onProgress: RuntimeProgressListener) => BenchmarkRuntimeClient }): Promise<CandidateBenchmarkResult> {
  const client = options.clientFactory((phase, detail) => progress(`${candidate.label}: ${phase}${detail ? ` — ${detail}` : ""}`));
  const failures: FailureAttribution[] = [];
  const adapterConformance = checkAdapterConformance(candidate);
  const adapter = adapterReport(candidate);
  const budgets: CandidateBenchmarkResult["advancedAgent"]["budgets"] = {};
  let coldReadyMs: number | undefined;
  let cacheBytes: number | undefined;
  let templateEvidence: import("./types").ModelTemplateEvidence | undefined;
  let artifactUrls: readonly string[] = candidate.dtype === "mixed" ? [] : [
    `https://huggingface.co/${candidate.modelId}/resolve/${candidate.revision}/onnx/model_${candidate.dtype}.onnx`,
  ];
  let warmReadyRunsMs: number[] = [];
  let cacheReload: CandidateBenchmarkResult["cacheReload"] = "not-run";
  let g1: CandidateBenchmarkResult["advancedAgent"]["g1"] = {
    status: "not-run", passed: false, validity: "UNMEASURED",
  };
  let productionFitness: CandidateBenchmarkResult["productionFitness"];
  let partialProductionEvidence: readonly unknown[] | undefined;
  const partialEvaluations: { phase: string; evidence: readonly unknown[]; completedTrials?: readonly TrialAttempt[] }[] = [];
  let efficiencyProbe: CandidateBenchmarkResult["efficiencyProbe"];
  let diagnosticProbes: CandidateBenchmarkResult["diagnosticProbes"];
  let visionCapability: CandidateBenchmarkResult["visionCapability"];
  let initialized = false;
  let initializationAttempted = false;
  let initializationError: string | undefined;
  try {
    const basePlan = options.plan ?? { production: true, advanced: true, t1Only: false, t2Only: false,
      budgets: BENCHMARK_REASONING_BUDGETS };
    const plan = {...basePlan, ...evaluationSelection(basePlan.purpose, basePlan.selectedCases)};
    if (candidate.compatibilityProfile.runtime.kind !== "external") for (const budget of plan.budgets) validateOutputBudget(budget, "browser");
    const coldRun = options.cold !== false;
    if (!adapterConformance.passed)
      throw new Error("Candidate adapter failed the benchmark conformance gate.");
    if (coldRun) {
      progress(`${candidate.label}: clearing candidate-owned cache`);
      await client.clearCache(candidate.id);
    }
    progress(`${candidate.label}: ${coldRun ? "cold" : "cached"} initialization`);
    initializationAttempted = true;
    const initialization = await client.initialize(candidate);
    initialized = true;
    templateEvidence = initialization.templateEvidence;
    const qualification = qualifyCompatibility({ candidate, adapterConformance, initializationAttempted, initialized });
    if (!qualityScoringAllowed(qualification))
      throw new Error(`Compatibility qualification does not permit quality scoring: ${qualification.state}`);
    if (coldRun) coldReadyMs = initialization.readyMs;
    artifactUrls = initialization.requestedUrls.length ? initialization.requestedUrls : artifactUrls;
    cacheBytes = initialization.cacheBytesAfter ?? initialization.bytesObserved;
    await direct(client, advancedFixture.warmupTask, G1_MAX_NEW_TOKENS);
    if (options.vision !== false && (plan.visionOnly || compatibilityProfileFor(candidate).visionProfile))
      visionCapability = await runVisionCapability(client, candidate, progress, options.visionFixtures);
    if (plan.production) {
      progress(`${candidate.label}: production fitness`);
      const productionStarted = performance.now();
      const productionJournal = new EvaluationEvidence(client);
      try {
        productionFitness = await runProductionFitness((messages, maxNewTokens) => productionJournal.runtime().generate({
          messages, maxNewTokens, workload: "production",
        }), { trialCount: trialCountFor(candidate, "production"), adapterConformant: true });
        if (productionFitness.sampleFailures?.length) {
          partialProductionEvidence = productionJournal.generations;
          partialEvaluations.push({phase: "production-samples", evidence: productionJournal.generations});
        }
      } catch (error) {
        partialProductionEvidence = productionJournal.generations;
        failures.push({ phase: "production-fitness", class: failureClass(error), envelopeRequirementIds: ["model-initialization"],
          message: error instanceof Error ? error.message : String(error) });
        const completed = partialField<import("./types").ProductionFitnessResult["cases"]>(error, "completedCases") ?? [];
        productionFitness = { passed: false, maximum: evaluationPolicy.productionMaximum, cases: completed,
          ...(partialField<NonNullable<import("./types").ProductionFitnessResult["caseStatus"]>>(error, "productionCaseStatus") ? { caseStatus: partialField<NonNullable<import("./types").ProductionFitnessResult["caseStatus"]>>(error, "productionCaseStatus")! } : {}),
          totalGeneratedTokens: productionJournal.generations.reduce((sum, entry) => sum + (entry.result?.metrics.generatedTokens ?? 0), 0),
          modelMs: productionJournal.generations.reduce((sum, entry) => sum + (entry.result?.metrics.generationMs ?? 0), 0),
          endToEndMs: performance.now() - productionStarted, validity: "RUNTIME_BLOCKED" };
        partialEvaluations.push({phase: "production-fitness", evidence: productionJournal.generations,
          ...(partialField<readonly TrialAttempt[]>(error, "completedTrials") ? {completedTrials: partialField<readonly TrialAttempt[]>(error, "completedTrials")!} : {}) });
      }
    }
    if (plan.advanced) {
      progress(`${candidate.label}: unscored token-efficiency probe`);
      const efficiencyJournal = new EvaluationEvidence(client);
      try { efficiencyProbe = await runEfficiencyProbe(efficiencyJournal.runtime(), plan.budgets); }
      catch (error) {
        efficiencyProbe = partialField<import("./types").EfficiencyProbeResult>(error, "partialEfficiency");
        partialEvaluations.push({phase: "efficiency-probe", evidence: efficiencyJournal.generations});
        failures.push({ phase: "efficiency-probe", class: failureClass(error), envelopeRequirementIds: [],
          message: error instanceof Error ? error.message : String(error) });
      }
      progress(`${candidate.label}: focused diagnostic probes`);
      const diagnosticJournal = new EvaluationEvidence(client);
      try { diagnosticProbes = await runDiagnosticProbes((request) => diagnosticJournal.runtime().generate(request)); }
      catch (error) {
        diagnosticProbes = { maxNewTokens: evaluationPolicy.budgets.diagnostic, unscored: true, status: "partial",
          cases: partialField<import("./types").DiagnosticProbeResult["cases"]>(error, "completedCases") ?? [],
          ...(partialField<NonNullable<import("./types").DiagnosticProbeResult["caseStatus"]>>(error, "diagnosticCaseStatus") ? { caseStatus: partialField<NonNullable<import("./types").DiagnosticProbeResult["caseStatus"]>>(error, "diagnosticCaseStatus")! } : {}) };
        partialEvaluations.push({phase: "diagnostic-probes", evidence: diagnosticJournal.generations});
        failures.push({ phase: "diagnostic-probes", class: failureClass(error), envelopeRequirementIds: [],
          message: error instanceof Error ? error.message : String(error) });
      }
      const g1Journal = new EvaluationEvidence(client);
      try {
      const trialled = await directTrials(g1Journal.runtime(), advancedFixture.trialledTask, G1_MAX_NEW_TOKENS,
        trialCountFor(candidate, "direct"), (result) => scoreAnswer(advancedCards.G1!, result.final).score, 1, true);
      g1 = { status: "complete", passed: trialled.passed, output: trialled.representative.final,
        generatedTokens: trialled.summary.medianGeneratedTokens,
        ...(trialled.summary.medianTtftMs === undefined ? {} : { ttftMs: trialled.summary.medianTtftMs }),
        modelMs: trialled.summary.medianModelMs, validity: aggregateValidity(trialled.summary.attempts),
        trialSummary: trialled.summary,
        ...(attribution("G1", trialled.passed, trialled.summary)
          ? { failureAttribution: attribution("G1", trialled.passed, trialled.summary) } : {}) };
      } catch (error) {
        partialEvaluations.push({ phase: "G1", evidence: g1Journal.generations,
          ...(partialField<readonly TrialAttempt[]>(error, "completedTrials") ? { completedTrials: partialField<readonly TrialAttempt[]>(error, "completedTrials")! } : {}) });
        throw error;
      }
    }

    Object.assign(budgets, await runBudgetSelection(plan.budgets,
      (maxNewTokens) => plan.advanced
        ? runBudget(client, candidate, g1.passed, maxNewTokens,
          (message) => progress(`${candidate.label}: ${message}`), true, plan.purpose, plan.selectedCases)
        : runTargetedBudget(client, candidate, plan.t1Only ? "t1" : "t2", maxNewTokens,
          (message) => progress(`${candidate.label}: ${message}`), true),
      (maxNewTokens, error) => {
        failures.push({ phase: `budget-${maxNewTokens}`, class: failureClass(error),
          envelopeRequirementIds: ["model-initialization"], message: error instanceof Error ? error.message : String(error) });
        return failedBudget(maxNewTokens, error);
      }));

    for (const [budget, result] of Object.entries(budgets)) if (result?.status === "failed" && !failures.some(entry => entry.phase === `budget-${budget}`))
      failures.push({phase: `budget-${budget}`, class: result.failureAttribution?.class ?? "runtime", envelopeRequirementIds: [], message: result.failure ?? "Evaluation failed"});
    warmReadyRunsMs = await warmReadiness(client, candidate, progress);
    cacheReload = candidate.compatibilityProfile.runtime.kind === "external" ? "not-run" : "verified";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!initialized) initializationError = message;
    for (const budget of options.plan?.budgets ?? BENCHMARK_REASONING_BUDGETS)
      budgets[`${budget}`] ??= failedBudget(budget, error);
    failures.push({ phase: initialized ? "benchmark" : adapterConformance.passed ? "initialization" : "adapter-conformance",
      class: adapterConformance.passed ? failureClass(error) : "adapter",
      envelopeRequirementIds: [adapterConformance.passed ? "model-initialization" : "adapter-conformance"], message });
  } finally {
    try { await client.disposeModel(); } catch { /* Worker teardown still follows. */ }
    client.terminate();
  }

  const warmReadyMedianMs = median(warmReadyRunsMs);
  const operatingEnvelope = buildOperatingEnvelope({ candidate, adapter, adapterConformance,
    initializationAttempted, initialized,
    ...(initializationError === undefined ? {} : { initializationError }),
    ...(options.webGpuCapabilities === undefined ? {} : { capabilities: options.webGpuCapabilities }),
    ...(cacheBytes === undefined ? {} : { cacheBytes }), userAgent: options.userAgent ?? globalThis.navigator?.userAgent ?? "unknown" });
  const compatibilityQualification = qualifyCompatibility({ candidate, adapterConformance, initializationAttempted, initialized,
    ...(initializationError === undefined ? {} : { initializationError }) });
  const validity = compatibilityQualification.state === "INVALID_INTEGRATION" ? "INVALID_INTEGRATION"
    : compatibilityQualification.state === "RUNTIME_BLOCKED" || compatibilityQualification.state === "UNSUPPORTED_RUNTIME" ? "RUNTIME_BLOCKED"
    : !initialized || Object.values(budgets).some(budget => budget?.status === "failed") ? "RUNTIME_BLOCKED"
    : productionFitness?.validity === "CONSTRAINED"
      || Object.values(budgets).some((budget) => budget?.validity === "CONSTRAINED") ? "CONSTRAINED" : "VALID";
  const diagnosticInput = {
    ...(productionFitness === undefined ? {} : { productionFitness }),
    ...(efficiencyProbe === undefined ? {} : { efficiencyProbe }),
    ...(diagnosticProbes === undefined ? {} : { diagnosticProbes }),
    advancedAgent: { g1, budgets },
  };
  const diagnostics = buildCandidateDiagnostics(diagnosticInput);
  for (const [budget, result] of Object.entries(budgets)) if (result) budgets[budget as BudgetKey] = {...result,
    diagnostics: buildCandidateDiagnostics({...diagnosticInput, advancedAgent: {g1, budgets: {[budget]: result}}})};

  return {
    ...(candidate.maxContextTokens ? { modelAdvertisedContextTokens: candidate.maxContextTokens } : {}),
    candidateId: candidate.id, label: candidate.label, modelId: candidate.modelId, revision: candidate.revision,
    dtype: candidate.dtype, pipelineTask: candidate.pipelineTask,
    ...(candidate.approximateArtifactBytes === undefined ? {} : { approximateArtifactBytes: candidate.approximateArtifactBytes }),
    ...(partialProductionEvidence ? { partialProductionEvidence } : {}),
    ...(partialEvaluations.length ? { partialEvaluations } : {}),
    artifactUrls, adapter, adapterConformance, compatibilityQualification, operatingEnvelope,
    ...(templateEvidence === undefined ? {} : { templateEvidence }), validity,
    ...(productionFitness === undefined ? {} : { productionFitness }),
    ...(efficiencyProbe === undefined ? {} : { efficiencyProbe }),
    ...(diagnosticProbes === undefined ? {} : { diagnosticProbes }),
    diagnostics,
    ...(visionCapability === undefined ? {} : { visionCapability }), advancedAgent: { g1, budgets },
    ...(cacheBytes === undefined ? {} : { cacheBytes }),
    ...(coldReadyMs === undefined ? {} : { coldReadyMs }),
    warmReadyRunsMs, ...(warmReadyMedianMs === undefined ? {} : { warmReadyMedianMs }),
    structuredOutput: candidate.structuredOutput, failures, cacheReload,
  };
}

export async function runLiveWikipediaSmoke(candidate: BrowserModelCandidate, progress: Progress,
  clientFactory: (onProgress: RuntimeProgressListener) => BenchmarkRuntimeClient): Promise<LiveWikipediaSmokeResult> {
  const maxNewTokens: BenchmarkReasoningBudget = 768;
  const client = clientFactory((phase, detail) => progress(`Live smoke: ${phase}${detail ? ` — ${detail}` : ""}`));
  try {
    await client.initialize(candidate);
    const conformance = checkAdapterConformance(candidate);
    const trialled = await toolLoopTrials(client, KANT_TASK, ["wikipedia_search", "wikipedia_page"], "live",
      maxNewTokens, trialCountFor(candidate, "tool"), (result) => {
        const score = scoreKantAnswer(result.answer, result.calls);
        return { passed: score === 20, score };
      }, conformance.passed);
    const validity = aggregateValidity(trialled.summary.attempts);
    return { candidateId: candidate.id, maxNewTokens, passed: trialled.passed,
      calls: trialled.representative.calls,
      ...(trialled.representative.answer === undefined ? {} : { answer: trialled.representative.answer }),
      metrics: medianTaskMetrics(trialled.trials.map((result) => result.metrics)), validity,
      trialSummary: trialled.summary,
      ...(attribution("live-wikipedia", trialled.passed, trialled.summary)
        ? { failureAttribution: attribution("live-wikipedia", trialled.passed, trialled.summary) } : {}),
      observedAt: new Date().toISOString() };
  } catch (error) {
    return { candidateId: candidate.id, maxNewTokens, passed: false, calls: [],
      error: error instanceof Error ? error.message : String(error), validity: "RUNTIME_BLOCKED",
      failureAttribution: { phase: "live-wikipedia", class: "runtime",
        envelopeRequirementIds: ["model-initialization"], message: error instanceof Error ? error.message : String(error) },
      observedAt: new Date().toISOString() };
  } finally {
    try { await client.disposeModel(); } catch { /* Worker teardown still follows. */ }
    client.terminate();
  }
}
