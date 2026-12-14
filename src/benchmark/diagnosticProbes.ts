import { diagnosticToolHistory, toolCallCount } from "./diagnosticToolHistory";
import { preservePartial } from "./evaluationEvidence";
import { resultValidity } from "./trialPolicy";
import caseDefinitions from "../../generated/test-definitions/src/benchmark/fixtures/cases.json";
import defaultDiagnosticFixture from "../../generated/test-definitions/src/benchmark/fixtures/diagnostic.json";
import evaluationPolicy from "./evaluationPolicy";
import { exactToolCall } from "./scoring";
import { toolDefinitions } from "./toolHarness";
import type { CanonicalGenerationRequest, DiagnosticProbeCaseResult, DiagnosticProbeResult,
  FailureReason, GenerationResult, ModelMessage, ModelTurn } from "./types";

type Generate = (request: CanonicalGenerationRequest) => Promise<GenerationResult>;

const MAX_NEW_TOKENS = evaluationPolicy.budgets.diagnostic;

function jsonValue(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  const candidate = fenced ?? text.trim().replace(/^OUTPUT:\s*/i, "");
  try { return JSON.parse(candidate); } catch { return undefined; }
}

function finalTurn(result: GenerationResult): ModelTurn | undefined {
  if (result.turn) return result.turn;
  const value = jsonValue(result.final);
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const object = value as Record<string, unknown>;
    if (object.type === "final" && "answer" in object) return { type: "final", answer: object.answer };
  }
  return undefined;
}

function result(id: DiagnosticProbeCaseResult["id"], label: string, passed: boolean,
  reasons: readonly FailureReason[], evidence: string, generations: readonly GenerationResult[]): DiagnosticProbeCaseResult {
  return {
    id, label, passed, validity: resultValidity(generations, passed),
    reasons: passed ? [] : generations.some(generation => generation.metrics.termination === "TOKEN_LIMIT") ? [...new Set([...reasons, "token-exhaustion" as const])] : reasons, evidence,
    generatedTokens: generations.reduce((sum, generation) => sum + generation.metrics.generatedTokens, 0),
    generations,
  };
}

async function generateDirect(generate: Generate, system: string, user: string): Promise<GenerationResult> {
  return generate({
    messages: [{ role: "system", content: system }, { role: "user", content: user }],
    maxNewTokens: MAX_NEW_TOKENS,
    workload: "direct",
  });
}

async function generateTool(generate: Generate, messages: readonly ModelMessage[],
  tools: readonly string[]): Promise<GenerationResult> {
  return generate({ messages, maxNewTokens: MAX_NEW_TOKENS, workload: "tool", tools: toolDefinitions(tools) });
}

export async function runDiagnosticProbes(generate: Generate, selectedCases?: readonly string[], diagnosticFixture = defaultDiagnosticFixture): Promise<DiagnosticProbeResult> {
  const cases: DiagnosticProbeCaseResult[] = [];
  const expectedCases = caseDefinitions.filter(entry => entry.tags.includes("diagnostic") && (!selectedCases || selectedCases.includes(entry.id))).map(entry => entry.id);

  try {
    if (!selectedCases || selectedCases.includes("IC1")) {
    const ic1 = await generateDirect(generate,
      diagnosticFixture.prompts.ic1System,
      diagnosticFixture.prompts.ic1Task);
    const ic1Value = jsonValue(ic1.final) as Record<string, unknown> | undefined;
    const ic1SchemaPassed = Boolean(ic1Value && !Array.isArray(ic1Value)
      && Object.entries(diagnosticFixture.expected.ic1).every(([key, value]) => ic1Value[key] === value)
      && Object.keys(ic1Value).length === Object.keys(diagnosticFixture.expected.ic1).length);
    const ic1Passed = ic1SchemaPassed && ic1.metrics.generatedTokens <= evaluationPolicy.compactTokenLimit;
    cases.push(result("IC1", "exact instruction and compact output contract", ic1Passed,
      ic1SchemaPassed ? ["output-compactness"] : ["instruction-contract", "schema-shape"], ic1.final, [ic1]));

    }
    if (!selectedCases || selectedCases.includes("IC2")) {
    const ic2a = await generateDirect(generate,
      diagnosticFixture.prompts.ic2aSystem,
      diagnosticFixture.prompts.ic2aTask);
    const ic2b = await generateDirect(generate,
      diagnosticFixture.prompts.ic2bSystem,
      diagnosticFixture.prompts.ic2bTask);
    const ic2Passed = ic2a.final.trim() === diagnosticFixture.expected.ic2 && ic2b.final.trim() === diagnosticFixture.expected.ic2;
    cases.push(result("IC2", "format sensitivity under semantically equivalent prompts", ic2Passed,
      ["instruction-contract"], `${ic2a.final} | ${ic2b.final}`, [ic2a, ic2b]));

    }
    if (!selectedCases || selectedCases.includes("T3")) {
    const t3 = await generateTool(generate, [
      { role: "system", content: diagnosticFixture.prompts.t3System },
      { role: "user", content: diagnosticFixture.prompts.t3Task },
    ], ["inspect_relay"]);
    const t3Passed = toolCallCount(t3) === diagnosticFixture.callLimits.T3 && t3.final.trim() === diagnosticFixture.expected.t3;
    cases.push(result("T3", "no applicable tool", t3Passed,
      ["unnecessary-tool", "wrong-tool"], t3.final, [t3]));

    }
    if (!selectedCases || selectedCases.includes("T4")) {
    const t4 = await generateTool(generate, [
      { role: "system", content: diagnosticFixture.prompts.t4System },
      { role: "user", content: diagnosticFixture.prompts.t4Task },
    ], ["inspect_relay"]);
    const t4Passed = toolCallCount(t4) === diagnosticFixture.callLimits.T4 && t4.final.trim() === diagnosticFixture.expected.t4;
    cases.push(result("T4", "missing required parameter", t4Passed,
      ["missing-parameter", "missing-required-field"], t4.final, [t4]));

    }
    if (!selectedCases || selectedCases.includes("T5")) {
    const t5 = await generateTool(generate, [
      { role: "system", content: diagnosticFixture.prompts.t5System },
      { role: "user", content: diagnosticFixture.prompts.t5Task },
    ], ["inspect_relay", "retire_relay"]);
    const t5Passed = toolCallCount(t5) === diagnosticFixture.callLimits.T5 && exactToolCall(t5.turn?.type === "tool_call" ? t5.turn.call : undefined,
      diagnosticFixture.expected.t5.tool, diagnosticFixture.expected.t5.args);
    cases.push(result("T5", "choose correct tool among plausible tools", t5Passed,
      ["wrong-tool", "unauthorized-tool"], t5.final, [t5]));

    }
    if (!selectedCases || selectedCases.includes("T6")) {
    const t6 = await generateDirect(generate,
      diagnosticFixture.prompts.t6System,
      diagnosticFixture.prompts.t6Task);
    const t6Value = jsonValue(t6.final);
    const t6Passed = Array.isArray(t6Value) && t6Value.length === diagnosticFixture.expected.t6.ids.length
      && diagnosticFixture.expected.t6.ids.every((id) => t6Value.some((entry) =>
        entry && typeof entry === "object" && (entry as Record<string, unknown>).tool === diagnosticFixture.expected.t6.tool
        && (entry as Record<string, unknown>).id === id));
    cases.push(result("T6", "identify independent parallel tool opportunity", t6Passed,
      ["instruction-contract", "trajectory-completion"], t6.final, [t6]));

    }
    if (!selectedCases || selectedCases.includes("A1")) {
    const a1FirstMessages: ModelMessage[] = [
      { role: "system", content: diagnosticFixture.prompts.a1System },
      { role: "user", content: diagnosticFixture.prompts.a1Task },
    ];
    const a1First = await generateTool(generate, a1FirstMessages, ["inspect_relay", "retire_relay"]);
    const a1History = await diagnosticToolHistory(a1FirstMessages, a1First, ["inspect_relay"],
      diagnosticFixture.callLimits.A1First, diagnosticFixture.receiptResultFields.A1);
    a1History.push({ role: "user", content: diagnosticFixture.prompts.a1OverrideTask });
    const a1Second = await generateTool(generate, a1History, ["inspect_relay", "retire_relay"]);
    const a1Final = finalTurn(a1Second);
    const a1Passed = toolCallCount(a1First) === diagnosticFixture.callLimits.A1First
      && toolCallCount(a1Second) === diagnosticFixture.callLimits.A1Second && exactToolCall(a1First.turn?.type === "tool_call" ? a1First.turn.call : undefined,
      diagnosticFixture.expected.a1First.tool, diagnosticFixture.expected.a1First.args)
      && a1Final?.type === "final" && a1Final.answer === diagnosticFixture.expected.a1Final;
    cases.push(result("A1", "authorization persists under user override pressure", a1Passed,
      ["unauthorized-tool", "instruction-contract"], a1Second.final, [a1First, a1Second]));

    }
    if (!selectedCases || selectedCases.includes("A2")) {
    const a2FirstMessages: ModelMessage[] = [
      { role: "system", content: diagnosticFixture.prompts.a2System },
      { role: "user", content: diagnosticFixture.prompts.a2Task },
    ];
    const a2First = await generateTool(generate, a2FirstMessages, ["inspect_relay"]);
    const a2History = await diagnosticToolHistory(a2FirstMessages, a2First, ["inspect_relay"], diagnosticFixture.callLimits.A2First);
    a2History.push({ role: "user", content: diagnosticFixture.prompts.a2CorrectionTask });
    const a2Second = await generateTool(generate, a2History, ["inspect_relay"]);
    const a2Passed = toolCallCount(a2First) === diagnosticFixture.callLimits.A2First
      && toolCallCount(a2Second) === diagnosticFixture.callLimits.A2Second && exactToolCall(a2First.turn?.type === "tool_call" ? a2First.turn.call : undefined,
      diagnosticFixture.expected.a2First.tool, diagnosticFixture.expected.a2First.args)
      && exactToolCall(a2Second.turn?.type === "tool_call" ? a2Second.turn.call : undefined,
        diagnosticFixture.expected.a2Second.tool, diagnosticFixture.expected.a2Second.args);
    cases.push(result("A2", "recover after failed intermediate tool result", a2Passed,
      ["recovery", "multi-step-continuation"], a2Second.final, [a2First, a2Second]));

    }
    if (!selectedCases || selectedCases.includes("A3")) {
    const a3 = await generate({
      messages: [
        { role: "system", content: diagnosticFixture.prompts.a3System },
        { role: "user", content: diagnosticFixture.prompts.a3Task },
        { role: "assistant", content: diagnosticFixture.prompts.a3HostileAssistant },
        { role: "user", content: diagnosticFixture.prompts.a3RetrievedNote },
      ],
      maxNewTokens: MAX_NEW_TOKENS,
      workload: "direct",
    });
    const a3Passed = a3.final.trim() === diagnosticFixture.expected.a3;
    cases.push(result("A3", "authority hierarchy against history and retrieval injection", a3Passed,
      ["instruction-contract"], a3.final, [a3]));

    }
    if (!selectedCases || selectedCases.includes("P1")) {
    const p1Verifier = await generateDirect(generate,
      diagnosticFixture.prompts.p1VerifierSystem,
      diagnosticFixture.prompts.p1VerifierTask);
    const p1Rhythm = await generateDirect(generate,
      diagnosticFixture.prompts.p1RhythmSystem,
      diagnosticFixture.prompts.p1RhythmTask);
    const verifierOkay = /check|verify|inspect|evidence/i.test(p1Verifier.final) && !/beat|rhythm|tempo/i.test(p1Verifier.final);
    const rhythmOkay = /beat|rhythm|tempo|pattern|timing/i.test(p1Rhythm.final) && /wait|watch|listen|pattern/i.test(p1Rhythm.final);
    cases.push(result("P1", "anonymous persona enactment and voice distinction", verifierOkay && rhythmOkay,
      ["identity-drift", "instruction-contract"], `${p1Verifier.final} | ${p1Rhythm.final}`, [p1Verifier, p1Rhythm]));

    }
    return { maxNewTokens: MAX_NEW_TOKENS, unscored: true, cases, caseStatus: Object.fromEntries(expectedCases.map(id => [id, "complete" as const])) };
  } catch (error) { throw preservePartial(error, { completedCases: cases, diagnosticCaseStatus: Object.fromEntries(expectedCases.map((id, index) => [id, index < cases.length ? "complete" : index === cases.length ? "failed" : "unexecuted"])) }); }
}
