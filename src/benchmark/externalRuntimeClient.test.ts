import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import { readFileSync } from "node:fs";
import { ExternalBenchmarkRuntimeClient, validateExternalRuntime } from "./externalRuntimeClient";
import { toolLoop } from "./benchmarkRunner";
import evaluationPolicy from "./evaluationPolicy";
import { checkAdapterConformance } from "./adapterConformance";
import { parseBrowserModelCard } from "./modelCards";
import type { ExternalRuntimeConfig } from "./types";

const candidate = parseBrowserModelCard(JSON.parse(readFileSync(
  new URL("../../experiments/qwen4-mini/cpu/qwen4.json", import.meta.url), "utf8"))).candidate;
const config = JSON.parse(readFileSync(new URL("../../experiments/qwen4-mini/runtime-cpu.json", import.meta.url), "utf8")) as ExternalRuntimeConfig;
let server: Server;
let endpoint: string;
let behavior = "success";
let serverContext = 4096;
let tokenCount = 9;
let runtimeCommit = config.engineVersion.slice(0, 9);
let serverTemperature = 0;
let lastBody: Record<string, any>;
beforeAll(async () => {
  server = createServer(async (req, res) => {
    if (req.url === "/v1/models") { res.end(JSON.stringify({ data: [{ id: config.model }] })); return; }
    if (req.url === "/props") { res.end(JSON.stringify({ model_alias: config.model,
      total_slots: 1, model_ftype: "IQ4_XS - 4.25 bpw", build_info: `b13178-${runtimeCommit}`,
      default_generation_settings: { n_ctx: serverContext, params: { temperature: serverTemperature, top_p: 1, top_k: 0, min_p: 0, "speculative.types": "none" } } })); return; }
    let data = "";
    for await (const part of req) data += part;
    const body = JSON.parse(data);
    if (req.url === "/apply-template") { res.end(JSON.stringify({ prompt: JSON.stringify(body) })); return; }
    if (req.url === "/tokenize") { res.end(JSON.stringify({ tokens: Array(tokenCount).fill(1) })); return; }
    lastBody = body;
    if (behavior === "http-error") { res.writeHead(503); res.end(); return; }
    if (behavior === "hang") { req.on("close", () => res.end()); return; }
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    if (behavior === "malformed-sse") { res.end("data: invalid\n\n"); return; }
    const delta = behavior === "batch" && !body.messages.some((message: any) => message.role === "tool")
      ? {reasoning_content:"Think separately.",tool_calls:[{index:0,id:"batch-one",function:{name:"inspect_relay",arguments:'{"id":"R-17"}'}},{index:1,id:"batch-two",function:{name:"retire_relay",arguments:'{"id":"R-17"}'}}]}
      : behavior === "tool" ? { tool_calls: [{ index: 0, id: "call-17", type: "function",
      function: { name: "inspect_relay", arguments: '{"id":"R-17"}' } }] }
      : { content: behavior === "structured" ? (body.response_format ? '{"ok":true}' : '```json\n{"ok":true}\n```') : behavior === "canonical-tool" ? '{"type":"tool_call","call":{"tool":"inspect_relay","args":{"id":"R-17"}}}' : behavior === "bad-model-output" ? "<tool_call>broken" : "READY" };
    res.write(`data: ${JSON.stringify({ model: behavior === "model-mismatch" ? "wrong-model" : config.model, choices: [{ index: 0, delta, finish_reason: null }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta: {}, finish_reason: behavior === "limit" ? "length" : behavior === "tool" ? "tool_calls" : "stop" }], usage: { prompt_tokens: 9, completion_tokens: 2 }, timings: {prompt_ms:1,predicted_ms:2,predicted_per_second:1000} })}\n\n`);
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
  it("delivers every initial fixture receipt in the provider-visible conversation", async () => {
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(candidate);
    behavior = "success";
    for (const fixture of [evaluationPolicy.cases.B5, evaluationPolicy.cases.B6,
      { ...evaluationPolicy.cases.B3.scenarios[3]!, maxTurns: 1 }]) {
      const loop = await toolLoop(client, fixture.task, fixture.tools, "fixture", 256, fixture.initialHistory, fixture.maxTurns);
      const history = lastBody!.messages;
      expect(history.map((message: any) => message.role)).toEqual(["system", "user", "assistant", "tool"]);
      expect(history[2].tool_calls[0]).toMatchObject({ id: "fixture-1", function: {
        name: fixture.initialHistory[0]!.call.tool,
        arguments: JSON.stringify(fixture.initialHistory[0]!.call.args),
      } });
      expect(history[3]).toEqual({ role: "tool", tool_call_id: "fixture-1",
        content: JSON.stringify(fixture.initialHistory[0]!.receipt) });
      const outputEvent = JSON.parse(JSON.stringify(loop.events)).find((event: any) => event.type === "model-output");
      expect(outputEvent.data.contextUsage.inputTokens).toBe(9);
    }
    await client.disposeModel();
  });
  it("supports deployment contexts and rejects mismatches and overflowing budgets without generation", async () => {
    behavior = "success";
    for (const context of [4096, 8192, 16384, 32768]) {
      serverContext = context;
      const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint, context });
      await client.initialize(candidate);
      const result = await client.generate(request);
      expect(result.contextUsage).toMatchObject({ allocated: context, inputTokens: 9, outputAllocation: 16, totalConsumed: 11 });
      expect(client.getProvenance()!.independentlyVerified).toEqual({});
      tokenCount = context;
      await expect(client.generate(request)).rejects.toThrow("exceed deployment context");
      tokenCount = 9;
      expect((await client.generate(request)).raw).toBe("READY");
      await client.disposeModel();
    }
    serverContext = 8192;
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint }).initialize(candidate)).rejects.toThrow("context differs");
    serverContext = 4096;
    runtimeCommit = "deadbeef0";
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint }).initialize(candidate)).rejects.toThrow("runtime revision differs");
    runtimeCommit = config.engineVersion.slice(0, 9);
    serverTemperature = 1;
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint }).initialize(candidate)).rejects.toThrow("temperature differs");
    serverTemperature = 0;
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint,
      expectedObserved: { model: "wrong" } }).initialize(candidate)).rejects.toThrow("model differs");
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint,
      expectedObserved: { runtimeBinaryDigest: "unknown" } }).initialize(candidate)).rejects.toThrow("unavailable");
    for (const context of [0, -1, 4096.5, NaN, Infinity])
      expect(() => validateExternalRuntime({ ...config, endpoint, context })).toThrow();
    await expect(new ExternalBenchmarkRuntimeClient({ ...config, endpoint, context: 8192 }).initialize({ ...candidate, maxContextTokens: 4096 })).rejects.toThrow("advertised");
    expect(() => validateExternalRuntime({ ...config, endpoint, plugin: "unregistered" })).toThrow("not registered");
  });
  it("preserves conformance and discovers the selected deployment", async () => {
    expect(checkAdapterConformance(candidate).passed).toBe(true);
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(candidate);
    for (const mode of ["success", "limit", "http-error", "malformed-sse", "bad-model-output", "model-mismatch"]) {
      behavior = mode;
      if (mode === "http-error" || mode === "malformed-sse" || mode === "model-mismatch") await expect(client.generate(request)).rejects.toThrow();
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
  it("records prepared history after a cardinality-changing transformation", async () => {
    const folded = { ...candidate, compatibilityProfile: { ...candidate.compatibilityProfile, chat: {
      ...candidate.compatibilityProfile.chat, promptPlacement: "user-only" as const, userOnlyFormatting: {
        systemTemplate: "{{content}}", messageTemplate: "{{role}}: {{content}}",
        toolTemplate: "{{name}}: {{content}}", separator: "\n",
      },
    } } };
    const client = new ExternalBenchmarkRuntimeClient({ ...config, endpoint });
    await client.initialize(folded);
    behavior = "success";
    const result = await client.generate({ ...request, workload: "tool", messages: [
      { role: "system", content: "Rules" }, ...request.messages,
      { role: "assistant", content: "Inspect", toolCalls: [{ id: "x", name: "inspect_relay", arguments: { id: "R-17" } }] },
      { role: "tool", name: "inspect_relay", toolCallId: "x", content: "healthy" },
    ] });
    expect(result.invocation!.messages).toEqual(lastBody!.messages);
    expect(result.invocation!.messages).toHaveLength(1);
    expect(lastBody!.messages[0].tool_calls).toBeUndefined();
    expect(lastBody!.messages[0].content).toContain("inspect_relay: healthy");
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

it("completes a native batch through provider normalization, authorization and associated receipts",async()=>{
 const client=new ExternalBenchmarkRuntimeClient({...config,endpoint});await client.initialize(candidate);behavior="batch";
 const result=await toolLoop(client,"Inspect",["inspect_relay"],"fixture",1024);
 expect(result.calls).toHaveLength(2);expect(result.receipts.map(r=>r.ok)).toEqual([true,false]);
 expect(lastBody.messages.slice(-2).map((m:any)=>m.tool_call_id)).toEqual(["batch-one","batch-two"]);
 expect((result.generations[0]?.providerResponse as import("arcanai").GenerateResult)?.reasoning).toBe("Think separately.");
 expect(result.generations[0]?.metrics.reasoningTokens).toBeUndefined();
 expect(result.generations[0]?.metrics.providerTimings?.outputGenerationMs).toBe(2);
 expect(result.generations[0]?.metrics.preflightMs).toBeGreaterThanOrEqual(0);
 expect(result.generations[0]?.metrics.requestInclusiveMs).toBeGreaterThanOrEqual(result.generations[0]!.metrics.preflightMs!);
 behavior="success";expect((await client.generate(request)).final).toBe("READY");await client.disposeModel();
});
it("retains failed provider response and invocation evidence and enforces runtime output capacity",async()=>{
 const client=new ExternalBenchmarkRuntimeClient({...config,endpoint,capacity:{maxOutputTokens:2048,minimumTokensPerSecond:4,requestAllowanceMs:1000},timeouts:{discoveryMs:1000,totalMs:1000000,idleMs:1000}});
 await client.initialize(candidate);await expect(client.generate({...request,maxNewTokens:4096})).rejects.toThrow("capacity");
 behavior="malformed-sse";try{await client.generate(request);throw Error("expected failure");}catch(error:any){expect(error.evidence.invocation).toBeDefined();expect(error.evidence.providerResponse.status).toBe("error");}
 behavior="success";expect((await client.generate(request)).final).toBe("READY");await client.disposeModel();
});

it('measures exact prepared input without inference and preserves generation availability afterward',async()=>{
 behavior='success';serverContext=config.context;tokenCount=9;
 const client=new ExternalBenchmarkRuntimeClient({...config,endpoint});await client.initialize(candidate);
 const before=lastBody;const measured=await client.countPreparedInput(request);expect(measured).toMatchObject({tokens:9,counting:'server-tokenizer'});expect(lastBody).toBe(before);
 tokenCount=config.context;expect((await client.countPreparedInput(request)).tokens).toBe(config.context);await expect(client.generate(request)).rejects.toThrow('exceed deployment context');
 tokenCount=9;expect((await client.generate(request)).final).toBe('READY');await client.disposeModel();
});

it("transports canonical schema requests through ArcanAI and retains raw text with independent validation",async()=>{
 behavior='structured';
 const schema={type:'object',properties:{ok:{type:'boolean'}},required:['ok'],additionalProperties:false};
 const capabilityEvidence=['model','runtime'].map(scope=>({schemaVersion:'1' as const,scope:scope as 'model'|'runtime',source:'conformance-verified' as const,model:config.model,features:{jsonSchema:'supported' as const},reference:'controlled fixture'}));
 const client=new ExternalBenchmarkRuntimeClient({...config,endpoint,capabilityEvidence});await client.initialize(candidate);
 try{
  const prompted=await client.generate({...request,structuredOutput:{mode:'prompted-json',schema}});
  expect(prompted.raw).toBe('```json\n{"ok":true}\n```');expect(prompted.final).toBe(prompted.raw);
  expect((prompted.providerResponse as any).structuredOutput.status).toBe('invalid-json');expect(lastBody.response_format).toBeUndefined();
  const native=await client.generate({...request,structuredOutput:{mode:'native-schema',schema}});
  expect(lastBody.response_format).toEqual({type:'json_schema',json_schema:{name:'result',strict:true,schema}});
  expect((native.providerResponse as any).structuredOutput.status).toBe('valid');expect(native.invocation?.structuredOutput?.mode).toBe('native-schema');
  expect(native.metrics.structuredValidationMs).toBeGreaterThanOrEqual(0);
 }finally{behavior='success';await client.disposeModel();}
});
it('rejects capability evidence bound to another deployment model',()=>{
 expect(()=>validateExternalRuntime({...config,capabilityEvidence:[{schemaVersion:'1',scope:'runtime',source:'runtime-observed',model:'other',features:{jsonSchema:'supported'}}]})).toThrow('model');
});
