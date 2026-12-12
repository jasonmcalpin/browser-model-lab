import evaluationPolicy from "./evaluationPolicy";
import { executeToolWithEvidence } from "./toolHarness";
import type { GenerationResult, ModelMessage } from "./types";

export function toolCallCount(result: GenerationResult): number {
  return Math.max(result.toolHistoryCalls?.length ?? 0, result.turn?.type === "tool_call" ? 1 : 0);
}
/** Scripted probes use the same per-call grants, schemas and fixture executors. */
export async function diagnosticToolHistory(messages: readonly ModelMessage[], result: GenerationResult,
  grants: readonly string[], maxInvocations: number, resultFields: readonly string[] = []): Promise<ModelMessage[]> {
  if (!Number.isSafeInteger(maxInvocations) || maxInvocations < 0 || maxInvocations > evaluationPolicy.toolExecution.maxInvocations)
    throw new Error("HARNESS_FAILURE: invalid diagnostic action limit");
  const native = Boolean(result.toolHistoryCalls?.length);
  const batch = native ? result.toolHistoryCalls! : result.turn?.type === "tool_call"
    ? [{id: "diagnostic-call", name: result.turn.call.tool, arguments: result.turn.call.args}] : [];
  if (batch.length > evaluationPolicy.toolExecution.maxCallsPerBatch || batch.some(call => !call.id?.trim())
    || new Set(batch.map(call => call.id)).size !== batch.length)
    throw new Error("ADAPTER_FAILURE: invalid diagnostic native batch identifiers");
  const history: ModelMessage[] = [...structuredClone(messages), {role: "assistant", content: result.raw,
    ...(native ? {toolCalls: structuredClone(result.toolHistoryCalls!)} : {})}];
  for (const [index, call] of batch.entries()) {
    const outcome = index >= maxInvocations
      ? {receipt: {tool: call.name, ok: false, error: "Case tool invocation limit exceeded."}, executed: false}
      : await executeToolWithEvidence({tool: call.name, args: call.arguments}, "fixture", grants);
    let receipt = outcome.receipt;
    if (receipt.ok && resultFields.length) {
      if (!receipt.result || typeof receipt.result !== "object" || resultFields.some(field => !Object.hasOwn(receipt.result!, field)))
        throw new Error("HARNESS_FAILURE: missing diagnostic receipt projection field");
      const value = receipt.result as Record<string, unknown>;
      receipt = {...receipt, result: Object.fromEntries(resultFields.map(field => [field, value[field]]))};
    }
    history.push({role: "tool", name: call.name, content: JSON.stringify(receipt), ...(native ? {toolCallId: call.id} : {})});
  }
  return history;
}
