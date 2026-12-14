import technicalFixture from "../../generated/test-definitions/src/benchmark/fixtures/technical.json";
import toolFixture from "./fixtures/tools.json";
import evaluationPolicy from "./evaluationPolicy";
import type { CanonicalToolDefinition, CanonicalToolReceipt, ToolCall } from "./types";

export type ToolReceipt = CanonicalToolReceipt;
export type ToolMode = "fixture" | "live";

const granted = new Set(["inspect_relay", "wikipedia_search", "wikipedia_page"]);

const definitions: Readonly<Record<string, CanonicalToolDefinition>> = toolFixture as Record<string, CanonicalToolDefinition>;

export function toolDefinitions(names: readonly string[]): readonly CanonicalToolDefinition[] {
  return names.map((name) => definitions[name]).filter((definition): definition is CanonicalToolDefinition => Boolean(definition));
}

async function wikipediaRequest(params: Record<string, string>, signal?: AbortSignal): Promise<unknown> {
  const query = new URLSearchParams({ origin: "*", format: "json", formatversion: "2", ...params });
  const response = await fetch(`https://en.wikipedia.org/w/api.php?${query}`, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(30000)]) : AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Wikipedia returned HTTP ${response.status}.`);
  return response.json();
}

export type FixtureEnvironment = typeof technicalFixture;

export interface ToolExecutionOutcome { readonly receipt: ToolReceipt; readonly executed: boolean }

export async function executeTool(call: ToolCall, mode: ToolMode = "fixture", grants: readonly string[] = [], signal?: AbortSignal): Promise<ToolReceipt> {
  return (await executeToolWithEvidence(call, mode, grants, signal)).receipt;
}
export async function executeToolWithEvidence(call: ToolCall, mode: ToolMode = "fixture", grants: readonly string[] = [], signal?: AbortSignal, fixture: FixtureEnvironment = technicalFixture): Promise<ToolExecutionOutcome> {
  signal?.throwIfAborted();
  if (!grants.includes(call.tool) || !granted.has(call.tool)) return { receipt: { tool: call.tool, ok: false, error: "Tool is unknown or not granted." }, executed: false };
  const schema = definitions[call.tool]?.inputSchema;
  if (!schema || !call.args || typeof call.args !== "object" || Array.isArray(call.args)
    || schema.required.some(key => !Object.hasOwn(call.args, key))
    || Object.entries(call.args).some(([key, value]) => !schema.properties[key] || typeof value !== schema.properties[key].type))
    return { receipt: { tool: call.tool, ok: false, error: "Invalid tool arguments." }, executed: false };
  try { return { receipt: await executeGrantedTool(call, mode, signal, fixture), executed: true }; }
  catch (error) {
    signal?.throwIfAborted();
    return { receipt: { tool: call.tool, ok: false, error: "TOOL_FAILURE: " + (error instanceof Error ? error.message : String(error)).slice(0, 512) }, executed: true };
  }
}
async function executeGrantedTool(call: ToolCall, mode: ToolMode, signal?: AbortSignal, fixture: FixtureEnvironment = technicalFixture): Promise<ToolReceipt> {
  if (call.tool === "inspect_relay") {
    const receipts: Readonly<Record<string, ToolReceipt>> = fixture.toolReceipts.inspect_relay;
    const receipt = typeof call.args.id === "string" ? receipts[call.args.id] : undefined;
    return receipt ? structuredClone(receipt) : { tool: call.tool, ok: false, error: "Unknown relay." };
  }
  if (call.tool === "wikipedia_search") {
    if (typeof call.args.query !== "string" || !call.args.query.trim()) return { tool: call.tool, ok: false, error: "query is required" };
    if (mode === "fixture") return { tool: call.tool, ok: true, result: structuredClone(fixture.PINNED_WIKIPEDIA_FIXTURE.search) };
    const data = await wikipediaRequest({ action: "query", list: "search", srsearch: call.args.query, srlimit: "5" }, signal) as { query?: { search?: unknown[] } };
    return { tool: call.tool, ok: true, result: data.query?.search ?? [] };
  }
  if (call.tool === "wikipedia_page") {
    if (typeof call.args.title !== "string" || !call.args.title.trim()) return { tool: call.tool, ok: false, error: "title is required" };
    if (mode === "fixture") {
      const content = (fixture.PINNED_WIKIPEDIA_FIXTURE.pages as Record<string,string>)[call.args.title];
      return content ? { tool: call.tool, ok: true, result: { title: call.args.title, content } }
        : { tool: call.tool, ok: false, error: "No pinned page." };
    }
    const data = await wikipediaRequest({ action: "query", prop: "extracts", explaintext: "1", titles: call.args.title }, signal) as { query?: { pages?: { title?: string; extract?: string }[] } };
    const page = data.query?.pages?.[0];
    return page?.extract ? { tool: call.tool, ok: true, result: { title: page.title, content: page.extract } }
      : { tool: call.tool, ok: false, error: "Wikipedia page had no extract." };
  }
  return { tool: call.tool, ok: false, error: "Tool is not executable." };
}

export const TOOL_PROTOCOL_SYSTEM = evaluationPolicy.protocolSystem;

export function toolPrompt(task: string, tools: readonly string[]): string {
  return `TASK:\n${task}\n\nAVAILABLE AND GRANTED TOOLS:\n${tools.join(", ") || "none"}`;
}
