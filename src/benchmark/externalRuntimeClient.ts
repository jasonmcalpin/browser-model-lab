import { createArcanAI, type GenerateResult, type Message } from "arcanai";
import { openAICompatiblePlugin } from "arcanai/plugins/openai-compatible";
import { buildModelInvocation, parseAdapterOutput } from "./modelAdapters";
import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { BrowserModelCandidate, CanonicalGenerationRequest, ExternalRuntimeConfig,
  GenerationResult, InitializationMetrics } from "./types";

/** Operator-owned endpoint configuration. Cards never select network targets. */
export function validateExternalRuntime(value: ExternalRuntimeConfig): URL {
  const url = new URL(value.endpoint);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.username || url.password
    || url.search || url.hash || url.pathname !== "/v1/")
    throw new Error("ADAPTER_FAILURE: external evaluation requires http://127.0.0.1:<port>/v1/");
  if (value.engine !== "llama-cpp" || !/^[a-f0-9]{40}$/.test(value.engineVersion)
    || !["cpu", "vulkan", "hybrid"].includes(value.accelerator) || value.context !== 4096
    || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value.configurationId)
    || !value.model || !value.inference || typeof value.inference !== "object")
    throw new Error("ADAPTER_FAILURE: incomplete external runtime provenance");
  return url;
}

export class ExternalBenchmarkRuntimeClient implements BenchmarkRuntimeClient {
  private readonly engine = createArcanAI("off");
  private candidate: BrowserModelCandidate | undefined;
  private active: AbortController | undefined;

  constructor(private readonly config: ExternalRuntimeConfig) {
    validateExternalRuntime(config);
    // Redirects cannot expand the explicitly authorized loopback target.
    this.engine.register({ id: "external", plugin: openAICompatiblePlugin({
      baseUrl: config.endpoint,
      fetch: (input, init) => fetch(input, { ...init, redirect: "error" }),
    }) });
  }

  async initialize(candidate: BrowserModelCandidate): Promise<InitializationMetrics> {
    if (candidate.backend !== this.config.accelerator || candidate.compatibilityProfile.runtime.kind !== "external")
      throw new Error("ADAPTER_FAILURE: candidate and external execution profile disagree");
    if (candidate.compatibilityProfile.chat.promptPlacement !== "preserve-roles"
      || candidate.compatibilityProfile.tools.mode !== "native-template")
      throw new Error("ADAPTER_FAILURE: external execution requires role-preserving native tool profiles");
    const started = performance.now();
    const response = await fetch(new URL("models", this.config.endpoint), {
      redirect: "error", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`RESOURCE_FAILURE: discovery HTTP ${response.status}`);
    const inventory = await response.json() as { data?: { id: string }[] };
    if (!inventory.data?.some(model => model.id === this.config.model))
      throw new Error("RESOURCE_FAILURE: configured model absent from endpoint inventory");
    this.candidate = candidate;
    return { readyMs: performance.now() - started, cacheEntriesBefore: [], cacheEntriesAfter: [],
      requestedUrls: [new URL("models", this.config.endpoint).href] };
  }

  async generate(request: CanonicalGenerationRequest): Promise<GenerationResult> {
    if (!this.candidate) throw new Error("ADAPTER_FAILURE: external runtime is not initialized");
    if (this.active) throw new Error("ADAPTER_FAILURE: concurrent external generation");
    const candidate = this.candidate;
    const invocation = structuredClone(buildModelInvocation(candidate, request));
    const settings = invocation.settings;
    if ([settings.topK, settings.minP, settings.repetitionPenalty, settings.presencePenalty].some(value => value !== undefined))
      throw new Error("ADAPTER_FAILURE: this provider plugin does not support the requested sampling controls");
    if (request.reasoningOverride !== undefined && request.reasoningOverride !== this.config.inference.thinking)
      throw new Error("ADAPTER_FAILURE: request reasoning mode differs from server profile");
    // ArcanAI owns native tool serialization/parsing; BML supplies canonical history.
    const messages: Message[] = invocation.messages.map(message => ({
      role: message.role, content: message.content,
      ...(message.toolCalls ? { toolCalls: message.toolCalls } : {}),
      ...(message.toolCallId ? { toolCallId: message.toolCallId, toolName: message.name! } : {}),
    }));
    // Invocation preparation may project legacy fields away. Native history is
    // carried from the canonical request at the integration boundary.
    for (let i = 0; i < messages.length; i++) {
      const original = request.messages[i];
      if (original?.toolCalls) messages[i]!.toolCalls = original.toolCalls;
      if (original?.toolCallId) {
        messages[i]!.toolCallId = original.toolCallId;
        messages[i]!.toolName = original.name!;
      }
    }
    const controller = new AbortController();
    this.active = controller;
    const started = performance.now();
    let firstTokenAt: number | undefined;
    let result: GenerateResult | undefined;
    try {
      for await (const event of this.engine.stream({
        card: { schemaVersion: "1.0", id: candidate.id, execution: {
          plugin: "@arcanai/plugin-openai-compatible", instance: "external", model: this.config.model,
          options: { maxTokens: settings.maxNewTokens,
            ...(settings.temperature === undefined ? {} : { temperature: settings.temperature }),
            ...(settings.topP === undefined ? {} : { topP: settings.topP }) },
          providerOptions: request.tools?.length ? { tools: request.tools.map(tool => ({ type: "function",
            function: { name: tool.name, description: tool.description, parameters: { ...tool.inputSchema, required: [...tool.inputSchema.required] } } })) } : {},
        } }, messages, signal: controller.signal, diagnostics: "off", timers: { totalMs: 180000, idleMs: 90000 },
      })) {
        if (event.type === "text-delta" || event.type === "reasoning-delta" || event.type === "tool-call")
          firstTokenAt ??= performance.now();
        if (event.type === "completed" || event.type === "failed") result = event.result;
      }
      if (!result || result.status !== "success") {
        const kind = /INVALID_|UNSUPPORTED_/.test(result?.error?.code ?? "") ? "ADAPTER_FAILURE" : "RESOURCE_FAILURE";
        throw new Error(`${kind}: ArcanAI ${result?.status ?? "missing-result"} ${result?.error?.code ?? ""}: ${result?.error?.message ?? ""}`);
      }
      const count = result.usage?.outputTokens;
      if (count === undefined || !Number.isSafeInteger(count) || count < 0)
        throw new Error("ADAPTER_FAILURE: provider omitted valid output token usage");
      const elapsed = performance.now() - started;
      const raw = result.text ?? "";
      const parsed = parseAdapterOutput(candidate, raw);
      if ((result.toolCalls?.length ?? 0) > 1)
        throw new Error("ADAPTER_FAILURE: benchmark turn supports one tool call");
      const historyCalls = result.toolCalls?.length ? result.toolCalls : parsed.turn?.type === "tool_call"
        ? [{ id: `bml-${result.executionId}`, name: parsed.turn.call.tool,
          arguments: parsed.turn.call.args as import("arcanai").JsonRecord }] : [];
      const call = historyCalls[0];
      return { raw, final: parsed.final, invocation, providerResponse: result,
        ...(call ? { toolHistoryCalls: historyCalls, turn: { type: "tool_call" as const,
          call: { tool: call.name, args: call.arguments } } } : parsed.turn ? { turn: parsed.turn }
          : request.workload === "tool" && result.finishReason === "stop" && parsed.final.trim()
            ? { turn: { type: "final" as const, answer: parsed.final } } : {}),
        metrics: { generationMs: elapsed, generatedTokens: count, tokensPerSecond: count / (elapsed / 1000),
          ...(firstTokenAt === undefined ? {} : { firstTokenMs: firstTokenAt - started }),
          termination: result.finishReason === "length" ? "TOKEN_LIMIT" : result.finishReason === "stop" ? "EOS" : "UNKNOWN" } };
    } finally { if (this.active === controller) this.active = undefined; }
  }

  async generateVision(): Promise<never> { throw new Error("ADAPTER_FAILURE: text-only external profile"); }
  cancel(): void { this.active?.abort(); }
  async disposeModel(): Promise<void> { this.cancel(); this.candidate = undefined; }
  async clearCache(): Promise<never> { throw new Error("ADAPTER_FAILURE: external cache ownership belongs to operator"); }
  terminate(): void { this.cancel(); }
}
