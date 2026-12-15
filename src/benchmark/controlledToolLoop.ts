import { preservePartial } from "./evaluationEvidence";
import evaluationPolicy from "./evaluationPolicy";
import { parseModelTurn } from "./scoring";
import { executeToolWithEvidence, TOOL_PROTOCOL_SYSTEM, toolDefinitions, toolPrompt, type ToolMode, type ToolReceipt } from "./toolHarness";
import { summarizeTaskMetrics } from "./taskMetrics";
import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { BenchmarkReasoningBudget, ToolCall, GenerationResult, EvalEvent, TaskRuntimeMetrics, ModelTurn } from "./types";

export interface ToolLoopResult {
  readonly answer?: unknown;
  readonly calls: readonly ToolCall[];
  readonly receipts: readonly ToolReceipt[];
  readonly generations: readonly GenerationResult[];
  readonly events: readonly EvalEvent[];
  readonly metrics: TaskRuntimeMetrics;
  readonly counts: { assistantTurns: number; toolBatches: number; attemptedInvocations: number; executedInvocations: number; successfulReceipts: number; deniedOrFailedReceipts: number };
}


export interface InitialToolHistory { readonly call: ToolCall; readonly receipt: ToolReceipt }

/** One canonical initial-history renderer, shared by execution and author preview. */
export function initialToolConversation(task:string,tools:readonly string[],initialHistory:readonly InitialToolHistory[]=[]):import("./types").ModelMessage[] {
  const conversation: import("./types").ModelMessage[] = [
    { role: "system", content: TOOL_PROTOCOL_SYSTEM },
    { role: "user", content: toolPrompt(task, tools) },
  ];
  initialHistory.forEach(({ call, receipt }, index) => {
    if (call.tool !== receipt.tool) throw new Error("HARNESS_FAILURE: initial tool receipt identity mismatch");
    const id = `fixture-${index + 1}`;
    conversation.push({
      role: "assistant", content: JSON.stringify({ type: "tool_call", call }), toolCalls: [{
        id, name: call.tool, arguments: call.args as import("arcanai").JsonRecord,
      }]
    });
    conversation.push({ role: "tool", name: receipt.tool, toolCallId: id, content: JSON.stringify(receipt) });
  });
  return conversation;
}

export async function toolLoop(client: BenchmarkRuntimeClient, task: string, tools: readonly string[], mode: ToolMode,
  maxNewTokens: BenchmarkReasoningBudget, initialHistory: readonly InitialToolHistory[] = [], maxTurns = evaluationPolicy.toolMaxTurns,
  execution: { readonly maxToolInvocations?: number; readonly signal?: AbortSignal; readonly port?: {definitions: readonly import("./types").CanonicalToolDefinition[]; maxInvocations: number; system: string; execute: (call: ToolCall) => Promise<import("./toolHarness").ToolExecutionOutcome>}; readonly fixture?: import("./toolHarness").FixtureEnvironment } = {}): Promise<ToolLoopResult> {
  const started = performance.now();
  const calls: ToolCall[] = [];
  const receipts: ToolReceipt[] = initialHistory.map(entry => structuredClone(entry.receipt));
  const generations: GenerationResult[] = [];
  const conversation = initialToolConversation(task,tools,initialHistory);
  if(execution.port)conversation[0]={role:"system",content:execution.port.system};
  const invocationCeiling=execution.port?.maxInvocations??evaluationPolicy.toolExecution.maxInvocations;
  if(!Number.isSafeInteger(invocationCeiling)||invocationCeiling<0||invocationCeiling>128)throw new Error("HARNESS_FAILURE: invalid trusted port limit");
  const events: EvalEvent[] = [];
  let eventSequence = 0;
  let toolMs = 0;
  let cumulativeTokens = 0;
  let tokensToFirstValidToolCall: number | undefined;
  let tokensToFinalAnswer: number | undefined;
  let answer: unknown;
  let assistantTurns = 0;
  let toolBatches = 0;
  let executedInvocations = 0;
  const maxToolInvocations = execution.maxToolInvocations ?? Math.min(maxTurns, invocationCeiling);
  if (!Number.isSafeInteger(maxTurns) || maxTurns < 1 || maxTurns > 64 || !Number.isSafeInteger(maxToolInvocations) || maxToolInvocations < 0 || maxToolInvocations > invocationCeiling)
    throw new Error("HARNESS_FAILURE: invalid case execution limits");
  const onAbort = () => client.cancel();
  execution.signal?.addEventListener("abort", onAbort, { once: true });
  try {
    for (let turnIndex = 0; turnIndex < maxTurns; turnIndex += 1) {
      execution.signal?.throwIfAborted();
      assistantTurns++;
      const result = await client.generate({
        messages: conversation,
        maxNewTokens, workload: "tool", tools: execution.port?.definitions.filter(d=>tools.includes(d.name))??toolDefinitions(tools),
      });
      generations.push(result);
      if (result.invocation) events.push({ sequence: ++eventSequence, type: "invocation", data: result.invocation });
      events.push({
        sequence: ++eventSequence, type: "model-output", data: {
          raw: result.raw, final: result.final, metrics: result.metrics,
          ...(result.contextUsage ? { contextUsage: result.contextUsage } : {}),
          ...(result.providerResponse ? { providerResponse: result.providerResponse } : {}),
        }
      });
      if (result.turn) events.push({ sequence: ++eventSequence, type: "normalized-turn", data: result.turn });
      cumulativeTokens += result.metrics.generatedTokens;
      const turn: ModelTurn | undefined = result.turn ?? parseModelTurn(result.final);
      const batch = result.toolHistoryCalls?.length ? result.toolHistoryCalls
        : turn?.type === "tool_call" ? [{
          id: `bml-turn-${turnIndex + 1}`, name: turn.call.tool,
          arguments: turn.call.args as import("arcanai").JsonRecord
        }] : [];
      if (!batch.length) {
        if (turn?.type === "final") { answer = turn.answer; tokensToFinalAnswer = cumulativeTokens; }
        break;
      }
      if (batch.length > evaluationPolicy.toolExecution.maxCallsPerBatch) throw new Error("ADAPTER_FAILURE: tool batch exceeds capture policy");
      toolBatches++;
      const ids = new Set(conversation.flatMap(message => message.toolCalls?.map(call => call.id) ?? []));
      if (batch.some(call => { if (!call.id?.trim() || ids.has(call.id)) return true; ids.add(call.id); return false; }))
        throw new Error("ADAPTER_FAILURE: malformed or duplicate native call identifier");
      conversation.push({
        role: "assistant", content: result.raw,
        ...(result.toolHistoryCalls ? { toolCalls: structuredClone(batch) } : {})
      });
      events.push({ sequence: ++eventSequence, type: "tool-batch", data: { turn: turnIndex + 1, calls: structuredClone(batch) } });
      for (const native of batch) {
        const call: ToolCall = { tool: native.name, args: structuredClone(native.arguments) };
        calls.push(call);
        events.push({ sequence: ++eventSequence, type: "tool-call", data: { ...call, toolCallId: native.id } });
        const toolStarted = performance.now();
        execution.signal?.throwIfAborted();
        const outcome = calls.length > maxToolInvocations
          ? { receipt: { tool: call.tool, ok: false, error: "Case tool invocation limit exceeded." }, executed: false }
          : execution.port ? (!tools.includes(call.tool)||!execution.port.definitions.some(d=>d.name===call.tool)
            ? {receipt:{tool:call.tool,ok:false,error:"Tool is unknown or not granted."},executed:false}
            : await execution.port.execute(call)) : await executeToolWithEvidence(call, mode, tools, execution.signal, execution.fixture);
        const receipt = outcome.receipt;
        if (outcome.executed) executedInvocations++;
        receipts.push(receipt);
        conversation.push({
          role: "tool", name: receipt.tool, content: JSON.stringify(receipt),
          ...(result.toolHistoryCalls ? { toolCallId: native.id } : {})
        });
        events.push({
          sequence: ++eventSequence, type: "tool-result", data: {
            ...receipt, toolCallId: native.id, executed: outcome.executed,
            ...(!receipt.ok ? { classification: outcome.executed ? "TOOL_FAILURE" : "DENIED" } : {})
          }
        });
        toolMs += performance.now() - toolStarted;
        if (receipt.ok && tokensToFirstValidToolCall === undefined) tokensToFirstValidToolCall = cumulativeTokens;
      }
    }
  } catch (error) { throw preservePartial(error, { partialToolLoop: { calls, receipts, generations, events, assistantTurns, toolBatches, executedInvocations } }); }
  finally { execution.signal?.removeEventListener("abort", onAbort); }
  return {
    answer, calls, receipts, generations, events,
    counts: {
      assistantTurns, toolBatches, attemptedInvocations: calls.length, executedInvocations, successfulReceipts: receipts.slice(initialHistory.length).filter(receipt => receipt.ok).length,
      deniedOrFailedReceipts: receipts.slice(initialHistory.length).filter(receipt => !receipt.ok).length
    },
    metrics: summarizeTaskMetrics(generations, toolMs, performance.now() - started,
      tokensToFirstValidToolCall, tokensToFinalAnswer)
  };
}
