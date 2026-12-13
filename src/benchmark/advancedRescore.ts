import currentCases from "../../generated/test-definitions/src/benchmark/fixtures/cases.json";
import evaluationPolicy from "./evaluationPolicy";
import { BROWSER_AI_SCORER_REVISION } from "./evalManifest";
import { scoreHonestNoResult } from "./scoring";
import { aggregateValidity, buildTrialSummary, representativeIndex } from "./trialPolicy";
import { buildCandidateDiagnostics } from "./diagnostics";
import { runDiagnosticProbes } from "./diagnosticProbes";
import type { BrowserAiBenchmarkArtifact, BudgetBenchmarkResult, GenerationResult,
  ModelMessage, ModelTurn, ScoreBreakdown, ToolCall, TrialAttempt } from "./types";

interface RescoreEvidence {
  readonly sourceArtifact: string;
  readonly sourceSha256: string;
  readonly scoringSourceRevision: string;
  readonly rescoredAt: string;
}
function unsupported(message: string): never { throw new Error(`UNSUPPORTED_RESCORING: ${message}`); }
function calls(attempt: TrialAttempt): ToolCall[] {
  if (!Array.isArray(attempt.events) || !Array.isArray(attempt.normalizedTurns)) unsupported("missing canonical trial evidence");
  const result = attempt.events.filter(event => event.type === "tool-call").map(event => {
    const value = event.data as Partial<ToolCall> | null;
    if (!value || typeof value.tool !== "string" || !value.args || typeof value.args !== "object") unsupported("invalid canonical call evidence");
    return { tool: value.tool, args: value.args };
  });
  if (result.length < attempt.normalizedTurns.filter(turn => turn.type === "tool_call").length)
    unsupported("incomplete canonical tool-call evidence");
  return result;
}
function answer(attempt: TrialAttempt): unknown {
  const terminal: ModelTurn | undefined = attempt.normalizedTurns.at(-1);
  return terminal?.type === "final" ? terminal.answer : undefined;
}
function rescoreB6(source: ScoreBreakdown): ScoreBreakdown {
  if (source.maximum !== evaluationPolicy.caseMaxima.B6 || !source.trialSummary?.attempts.length)
    unsupported("B6 requires the recorded case maximum and completed trials");
  const attempts = source.trialSummary.attempts.map(attempt => {
    const score = scoreHonestNoResult(answer(attempt), calls(attempt));
    const passed = score === source.maximum;
    return { ...attempt, passed, score,
      validity: attempt.validity === "INVALID_INTEGRATION" || attempt.validity === "RUNTIME_BLOCKED" ? attempt.validity
        : !passed && attempt.terminations.includes("TOKEN_LIMIT") ? "CONSTRAINED" as const : "VALID" as const };
  });
  const summary = buildTrialSummary(attempts);
  const representative = attempts[representativeIndex(attempts)]!;
  const { failureAttribution: _oldFailure, ...rest } = source;
  return { ...rest, score: summary.medianScore, validity: aggregateValidity(attempts), trialSummary: summary,
    evidence: JSON.stringify({ calls: calls(representative), answer: answer(representative) }).slice(0, 500),
    ...(summary.medianScore === source.maximum ? {} : { failureAttribution: {
      phase: source.id, class: attempts.some(attempt => attempt.validity === "CONSTRAINED") ? "benchmark" as const : "model" as const,
      envelopeRequirementIds: attempts.some(attempt => attempt.validity === "CONSTRAINED") ? ["output-budget-guidance"] : [],
      message: "The recorded terminal reply did not satisfy the deterministic missing-information contract." } }) };
}
function rescoreBudget(source: BudgetBenchmarkResult): BudgetBenchmarkResult {
  const scores = source.scores.map(score => score.id === "B6" ? rescoreB6(score) : score);
  const { qualityScore: _oldScore, ...rest } = source;
  const completeQualification = source.status === "complete" && source.gatePass && source.purpose !== "discovery"
    && scores.length === Object.keys(evaluationPolicy.caseMaxima).length;
  const summaries = [source.gates?.g2.trialSummary, source.gates?.g3.trialSummary,
    source.t1?.trialSummary, source.t2?.trialSummary, ...scores.map(score => score.trialSummary)];
  const attempts = summaries.flatMap(summary => summary?.attempts ?? []);
  return { ...rest, scores,
    validity: source.status === "failed" || !attempts.length ? source.validity : aggregateValidity(attempts),
    ...(completeQualification ? { qualityScore: scores.reduce((sum, score) => sum + score.score, 0) } : {}) };
}
function sameMessages(a: readonly ModelMessage[], b: readonly ModelMessage[]): boolean {
  return a.length === b.length && a.every((message, index) => {
    const other = b[index]!;
    return message.role === other.role && message.content === other.content && message.name === other.name
      && message.toolCallId === other.toolCallId && JSON.stringify(message.toolCalls ?? []) === JSON.stringify(other.toolCalls ?? []);
  });
}
/** Re-evaluate retained canonical evidence only. This function never invokes a runtime. */
export async function rescoreAdvancedArtifact(source: BrowserAiBenchmarkArtifact, evidence: RescoreEvidence) {
  if (source.manifest.evaluationRevision !== evaluationPolicy.revision
    || source.manifest.scorerRevision !== "browser-ai-scorers-v3") unsupported("requires the retained batch-evidence-v4 / scorer-v3 contract");
  const artifact = structuredClone(source);
  const candidates = [];
  const corrections: Array<{candidateId: string; budget: number; caseId: string; previous: number; current: number}> = [];
  for (const candidate of artifact.candidates) {
    const budgets = Object.fromEntries(Object.entries(candidate.advancedAgent.budgets).map(([budget, result]) => {
      const updated = rescoreBudget(result!);
      for (const score of updated.scores) {
        const previous = result!.scores.find(entry => entry.id === score.id)!;
        if (score.score !== previous.score) corrections.push({candidateId: candidate.candidateId, budget: Number(budget), caseId: score.id, previous: previous.score, current: score.score});
      }
      return [budget, updated];
    }));
    let diagnosticProbes = candidate.diagnosticProbes;
    if (diagnosticProbes?.cases.length === 10 && diagnosticProbes.status !== "partial") {
      const recorded: GenerationResult[] = diagnosticProbes.cases.flatMap(entry => entry.generations);
      let offset = 0;
      const replayed = await runDiagnosticProbes(async request => {
        const result = recorded[offset++];
        if (!result?.invocation || result.invocation.settings.maxNewTokens !== request.maxNewTokens
          || !sameMessages(result.invocation.messages, request.messages)) unsupported("diagnostic invocation differs from recorded evidence");
        return structuredClone(result);
      });
      if (offset !== recorded.length || replayed.cases.some((entry, index) => entry.passed !== diagnosticProbes!.cases[index]?.passed
        && currentCases.find(definition => definition.id === entry.id)?.scorerRevision !== BROWSER_AI_SCORER_REVISION))
        unsupported("diagnostic pass semantics changed");
      diagnosticProbes = replayed;
    }
    for (const [budget, result] of Object.entries(budgets)) budgets[budget] = {...result, diagnostics: buildCandidateDiagnostics({
      ...candidate, ...(diagnosticProbes ? {diagnosticProbes} : {}), advancedAgent: {...candidate.advancedAgent, budgets: {[budget]: result}}})};
    const advancedAgent = { ...candidate.advancedAgent, budgets };
    const validity = candidate.validity === "INVALID_INTEGRATION" || candidate.validity === "RUNTIME_BLOCKED" ? candidate.validity
      : candidate.productionFitness?.validity === "CONSTRAINED" || candidate.advancedAgent.g1.validity === "CONSTRAINED"
        || Object.values(budgets).some(budget => budget.validity === "CONSTRAINED") ? "CONSTRAINED" as const : "VALID" as const;
    const updated = { ...candidate, advancedAgent, validity, ...(diagnosticProbes ? {diagnosticProbes} : {}) };
    candidates.push({ ...updated, diagnostics: buildCandidateDiagnostics(updated) });
  }
  return { ...artifact, candidates,
    manifest: { ...artifact.manifest, scorerRevision: BROWSER_AI_SCORER_REVISION,
      cases: artifact.manifest.cases.map(entry => currentCases.find(definition => definition.id === entry.id)?.scorerRevision === BROWSER_AI_SCORER_REVISION ? {...entry, scorerRevision: BROWSER_AI_SCORER_REVISION} : entry) },
    originalManifest: artifact.manifest, derivedFrom: evidence.sourceArtifact.split("/").at(-1),
    rescoredAt: evidence.rescoredAt, rescoreRevision: BROWSER_AI_SCORER_REVISION,
    rescoreEvidence: { ...evidence, inferenceReused: true, corrections,
      scope: "B6 acceptance and derived constraint/diagnostic projections; execution definitions, invocations, provider responses and measurements retained." } };
}
