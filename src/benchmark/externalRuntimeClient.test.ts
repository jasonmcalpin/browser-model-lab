import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { ExternalBenchmarkRuntimeClient, validateExternalRuntime } from "./externalRuntimeClient";
import { checkAdapterConformance } from "./adapterConformance";
import { parseBrowserModelCard } from "./modelCards";
import type { ExternalRuntimeConfig } from "./types";

const candidate = parseBrowserModelCard(JSON.parse(readFileSync(
  new URL("../../experiments/qwen4-mini/cpu/qwen4.json", import.meta.url), "utf8"))).candidate;
const config = JSON.parse(readFileSync(new URL("../../experiments/qwen4-mini/runtime-cpu.json", import.meta.url), "utf8")) as ExternalRuntimeConfig;
let server: Server;
let endpoint: string;
let behavior = "success";
let lastBody: Record<string, any>;
beforeAll(async () => {
  server = createServer(async (req, res) => {
    if (req.url === "/v1/models") { res.end(JSON.stringify({ data: [{ id: config.model }] })); return; }
    let data = "";
    for await (const part of req) data += part;
    lastBody = JSON.parse(data);
    if (behavior === "http-error") { res.writeHead(503); res.end(); return; }
    if (behavior === "hang") { req.on("close", () => res.end()); return; }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    if (behavior === "malformed-sse") { res.end("data: invalid\n\n"); return; }
    const delta = behavior === "tool" ? { tool_calls: [{ index: 0, id: "call-17", type: "function",
      function: { name: "inspect_relay", arguments: '{"id":"R-17"}' } }] }
      : { content: behavior === "canonical-tool" ? '{"type":"tool_call","call":{"tool":"inspect_relay","args":{"id":"R-17"}}}' : behavior === "bad-model-output" ? "<tool_call>broken" : "READY" };
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: null }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: behavior === "limit" ? "length" : behavior === "tool" ? "tool_calls" : "stop" }], usage: { prompt_tokens: 9, completion_tokens: 2 } })}\n\n`);
    res.end("data: [DONE]\n\n");
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as { port: number };
  endpoint = `http://127.0.0.1:${address.port}/v1/`;
});
afterAll(() => { server.closeAllConnections(); server.close(); });
const request = { messages: [{ role: "user" as const, content: "Return READY" }], maxNewTokens: 16, workload: "direct" as const };

describe("external ArcanAI integration", () => {
  it("rejects network targets outside the explicit loopback boundary", () => {
    for (const endpoint of ["https://example.com/v1/", "http://localhost/v1/", "http://127.0.0.1/v1/?secret=x", "http://user:secret@127.0.0.1/v1/"])
      expect(() => validateExternalRuntime({ ...config, endpoint })).toThrow();
  });
  it("preserves conformance and discovers the selected deployment", async () => {
    expect(checkAdapterConformance(candidate).passed).toBe(true);
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(candidate);
    for (const mode of ["success", "limit", "http-error", "malformed-sse", "bad-model-output"]) {
      behavior = mode;
      if (mode === "http-error" || mode === "malformed-sse") await expect(client.generate(request)).rejects.toThrow();
      else {
        const output = await client.generate(request);
        expect(output.metrics.generatedTokens).toBe(2);
        if (mode === "limit") expect(output.metrics.termination).toBe("TOKEN_LIMIT");
      }
      behavior = "success";
      expect((await client.generate(request)).raw).toBe("READY");
    }
    behavior = "hang";
    const pending = client.generate(request);
    await expect(client.generate(request)).rejects.toThrow("concurrent");
    setTimeout(() => client.cancel(), 30);
    await expect(pending).rejects.toThrow();
    behavior = "success";
    expect((await client.generate(request)).raw).toBe("READY");
    await client.disposeModel();
  });
  it("bridges BML canonical tool output into provider receipt history", async () => {
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(candidate);
    behavior = "canonical-tool";
    const output = await client.generate({ ...request, workload: "tool" });
    expect(output.turn?.type).toBe("tool_call");
    expect(output.toolHistoryCalls?.[0]?.name).toBe("inspect_relay");
    expect(output.raw).toContain('"type":"tool_call"');
    const messages = [{ role: "user" as const, content: "original" }];
    behavior = "success";
    const snapshot = await client.generate({ ...request, messages });
    messages[0]!.content = "later mutation";
    expect(snapshot.invocation!.messages[0]!.content).toBe("original");
    await client.disposeModel();
  });
  it("preserves native tool call IDs through receipt continuation", async () => {
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(candidate);
    behavior = "tool";
    const output = await client.generate({ ...request, workload: "tool", tools: [{ name: "inspect_relay", description: "Inspect",
      inputSchema: { type: "object", properties: { id: { type: "string", description: "ID" } }, required: ["id"], additionalProperties: false } }] });
    expect(output.turn).toEqual({ type: "tool_call", call: { tool: "inspect_relay", args: { id: "R-17" } } });
    behavior = "success";
    await client.generate({ ...request, workload: "tool", messages: [...request.messages,
      { role: "assistant", content: output.raw, toolCalls: output.toolHistoryCalls! },
      { role: "tool", content: '{"ok":true}', name: "inspect_relay", toolCallId: "call-17" }] });
    expect(lastBody!.messages[1].tool_calls[0].id).toBe("call-17");
    expect(lastBody!.messages[2].tool_call_id).toBe("call-17");
    const final = await client.generate({ ...request, workload: "tool" });
    expect(final.turn).toEqual({ type: "final", answer: "READY" });
    behavior = "limit";
    expect((await client.generate({ ...request, workload: "tool" })).turn).toBeUndefined();
    await client.disposeModel();
  });
});
