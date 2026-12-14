import {runtimeDeadline} from "./runtimeDeadline.mjs";
import { createArcanAI,validateCapabilityEvidence,validateStructuredOutput, type GenerateResult, type Message } from "arcanai";
import executionPolicy, { validateOutputBudget } from "./executionPolicy";
import defaults from "./fixtures/external-runtime-defaults.json";
import evaluationPolicy from "./evaluationPolicy";
import { externalRuntimeRegistrations } from "./externalRuntimeRegistration";
import { arcanaiMessages } from "./arcanaiCardBridge";
import { buildModelInvocation, parseAdapterOutput } from "./modelAdapters";
import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { BrowserModelCandidate, CanonicalGenerationRequest, ExternalRuntimeConfig,
  GenerationResult, InitializationMetrics } from "./types";

/** Operator-owned endpoint configuration. Cards never select network targets. */
export function validateExternalRuntime(value: ExternalRuntimeConfig): URL {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("ADAPTER_FAILURE: runtime profile must be an object");
  const allowed = new Set(["endpoint", "model", "engine", "engineVersion", "accelerator", "context",
    "plugin", "inspection", "timeouts", "capacity", "configurationId", "inference", "hardware", "expectedObserved", "deploymentEvidence","capabilityEvidence"]);
  for (const key of Object.keys(value)) if (!allowed.has(key))
    throw new Error(`ADAPTER_FAILURE: unsupported runtime profile field ${key}`);
  if(value.capabilityEvidence!==undefined){
    if(!Array.isArray(value.capabilityEvidence))throw new Error("ADAPTER_FAILURE: capabilityEvidence must be an array");
    for(const item of value.capabilityEvidence)validateCapabilityEvidence(item,value.model);
  }
  const url = new URL(value.endpoint);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.username || url.password
    || url.search || url.hash || url.pathname !== "/v1/")
    throw new Error("ADAPTER_FAILURE: external evaluation requires http://127.0.0.1:<port>/v1/");
  if (!value.engine || !value.engineVersion
    || !["cpu", "vulkan", "hybrid"].includes(value.accelerator) || (!Number.isSafeInteger(value.context) || value.context <= 0)
    || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(value.configurationId)
    || !value.model || !value.inference || typeof value.inference !== "object")
    throw new Error("ADAPTER_FAILURE: incomplete external runtime provenance");
  for (const [field, values] of Object.entries({ inference: value.inference, hardware: value.hardware,
    expectedObserved: value.expectedObserved })) {
    if (values === undefined) continue;
    if (!values || typeof values !== "object" || Array.isArray(values)
      || Object.values(values).some(entry => !["string", "number", "boolean"].includes(typeof entry)
        || (typeof entry === "number" && !Number.isFinite(entry))))
      throw new Error(`ADAPTER_FAILURE: runtime ${field} must contain finite scalar values`);
  }
  if (value.deploymentEvidence && (!Array.isArray(value.deploymentEvidence)
    || value.deploymentEvidence.some(entry => !entry.reference || !entry.description || !/^[a-f0-9]{64}$/.test(entry.digest))))
    throw new Error("ADAPTER_FAILURE: deployment evidence requires a reference, SHA-256 digest and description");
  if (!Object.hasOwn(externalRuntimeRegistrations, value.plugin ?? defaults.plugin))
    throw new Error("ADAPTER_FAILURE: external runtime plugin is not registered");
  if (value.inspection !== undefined && !["inventory", "llama-cpp"].includes(value.inspection))
    throw new Error("ADAPTER_FAILURE: unsupported runtime inspection");
  if (value.timeouts && (Object.keys(value.timeouts).length !== 3
    || !["discoveryMs", "totalMs", "idleMs"].every(key => Object.hasOwn(value.timeouts!, key))))
    throw new Error("ADAPTER_FAILURE: runtime timeouts require discoveryMs, totalMs and idleMs");
  if (value.timeouts && value.timeouts.idleMs > value.timeouts.totalMs)
    throw new Error("ADAPTER_FAILURE: idle timeout exceeds total timeout");
  for (const timeout of Object.values(value.timeouts ?? defaults.timeouts))
    if (!Number.isSafeInteger(timeout) || timeout <= 0 || timeout > 86400000)
      throw new Error("ADAPTER_FAILURE: invalid runtime timeout");
  if (value.capacity && (!Number.isSafeInteger(value.capacity.maxOutputTokens)
    || value.capacity.maxOutputTokens < 1 || value.capacity.maxOutputTokens >= value.context || value.capacity.maxOutputTokens > executionPolicy.runtimes.external.scoredOutputTokens
    || !Number.isFinite(value.capacity.minimumTokensPerSecond) || value.capacity.minimumTokensPerSecond <= 0
    || (value.capacity.minimumInputTokensPerSecond !== undefined && (!Number.isFinite(value.capacity.minimumInputTokensPerSecond) || value.capacity.minimumInputTokensPerSecond <= 0))
    || !Number.isSafeInteger(value.capacity.requestAllowanceMs) || value.capacity.requestAllowanceMs < 1))
    throw new Error("ADAPTER_FAILURE: invalid runtime capacity");
  return url;
}

export class ExternalBenchmarkRuntimeClient implements BenchmarkRuntimeClient {
  private readonly engine = createArcanAI("off");
  private readonly plugin: import("arcanai").ModelPlugin;
  private candidate: BrowserModelCandidate | undefined;
  private active: AbortController | undefined;
  private provenance: import("./types").RuntimeProvenance | undefined;
  private readonly transport: typeof fetch = (input, init) => fetch(input, { ...init, redirect: "error" });
  private readonly provenanceHistory: import("./types").RuntimeProvenance[] = [];
  getProvenanceHistory() { return structuredClone(this.provenanceHistory); }
  getProvenance() { return this.provenance && structuredClone(this.provenance); }
  private get registration() { return externalRuntimeRegistrations[this.config.plugin ?? defaults.plugin]!; }
  private get timeouts() { return this.config.timeouts ?? defaults.timeouts; }

  constructor(private readonly config: ExternalRuntimeConfig) {
    this.config = structuredClone(config);
    validateExternalRuntime(this.config);
    // Redirects cannot expand the explicitly authorized loopback target.
    this.plugin = this.registration.create(this.config, this.transport);
    this.engine.register({ id: "external", plugin: this.plugin,capabilityEvidence:[...(this.config.capabilityEvidence??[])] });
  }

  async initialize(candidate: BrowserModelCandidate): Promise<InitializationMetrics> {
    if (candidate.backend !== this.config.accelerator || candidate.compatibilityProfile.runtime.kind !== "external")
      throw new Error("ADAPTER_FAILURE: candidate and external execution profile disagree");
    if (this.config.context < evaluationPolicy.requiredContextTokens)
      throw new Error("ADAPTER_FAILURE: deployment context is insufficient for the evaluation");
    if (candidate.maxContextTokens !== undefined && this.config.context > candidate.maxContextTokens)
      throw new Error("ADAPTER_FAILURE: deployment context exceeds advertised model context");
    if (this.active) throw new Error("ADAPTER_FAILURE: concurrent external initialization");
    const started = performance.now();
    this.candidate = undefined;
    this.provenance = undefined;
    const controller = new AbortController();
    this.active = controller;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(this.timeouts.discoveryMs)]);
    let inspection;
    try { inspection = await this.registration.inspect(this.config, this.transport, signal); }
    catch (error) { const code = (error as { code?: string }).code ?? "";
      throw new Error(`${/ADAPTER_FAILURE:/.test(String(error)) || /MISMATCH|INVALID_/.test(code) ? "ADAPTER_FAILURE" : "RESOURCE_FAILURE"}: runtime inspection: ${String(error)}`); }
    finally { if (this.active === controller) this.active = undefined; }
    const observed: Record<string, unknown> = { model: inspection.model, ...inspection.attributes };
    if (observed.context !== undefined && observed.context !== this.config.context)
      throw new Error("ADAPTER_FAILURE: observed deployment context differs from runtime profile");
    if (observed.parallel !== undefined && this.config.inference.parallel !== undefined
      && observed.parallel !== this.config.inference.parallel)
      throw new Error("ADAPTER_FAILURE: observed deployment parallelism differs from runtime profile");
    for (const [key, expected] of Object.entries(this.config.expectedObserved ?? {})) {
      if (!(key in observed)) throw new Error(`ADAPTER_FAILURE: required runtime observation ${key} is unavailable`);
      if (observed[key] !== expected) throw new Error(`ADAPTER_FAILURE: observed runtime ${key} differs from runtime profile`);
    }
    this.provenance = { version: 1, observedAt: new Date().toISOString(), declared: { modelId: candidate.modelId, revision: candidate.revision,
      quantization: candidate.dtype, engine: this.config.engine, engineVersion: this.config.engineVersion,
      accelerator: this.config.accelerator, context: this.config.context,
      inference: this.config.inference, capabilityEvidence:this.config.capabilityEvidence??[], deploymentEvidence: this.config.deploymentEvidence ?? [], hardware: this.config.hardware ?? null }, observed,
      independentlyVerified: {}, source: inspection.source,
      unavailable: ["engineVersion", "modelArtifactDigest", "modelRevision", "runtimeBinaryDigest",
        "accelerator", "gpuOffloading", "reasoningMode", "hardware",
        ...(observed.quantization === undefined ? ["quantization"] : []),
        ...(observed.specType === undefined ? ["speculation"] : [])],
      qualification: observed.context === undefined ? "inventory-only" : "observed-only" };
    this.provenanceHistory.push(this.provenance);
    this.candidate = structuredClone(candidate);
    return { readyMs: performance.now() - started, cacheEntriesBefore: [], cacheEntriesAfter: [],
      requestedUrls: [new URL("models", this.config.endpoint).href] };
  }

  private prepareRequest(request: CanonicalGenerationRequest) {
    if (!this.candidate) throw new Error("ADAPTER_FAILURE: external runtime is not initialized");
    const candidate = this.candidate!;
    const invocation = {...structuredClone(buildModelInvocation(candidate, request)),...(request.structuredOutput?{structuredOutput:validateStructuredOutput(request.structuredOutput)}:{})};
    const settings = invocation.settings;
    validateOutputBudget(settings.maxNewTokens, "external");
    if (settings.maxNewTokens > (this.config.capacity?.maxOutputTokens ?? executionPolicy.runtimes.external.scoredOutputTokens))
      throw new Error("UNSUPPORTED_EVALUATION: output allocation exceeds runtime profile capacity");
    if (!Number.isSafeInteger(settings.maxNewTokens) || settings.maxNewTokens <= 0 || settings.maxNewTokens >= this.config.context)
      throw new Error("ADAPTER_FAILURE: invalid output allocation for deployment context");
    const card = this.registration.prepare(this.config, candidate, invocation, request);
    // ArcanAI owns native tool serialization/parsing; BML supplies canonical history.
    const messages: Message[] = arcanaiMessages(invocation.messages);
    return {candidate, invocation, settings, card, messages};
  }
  private async countPrepared(prepared: ReturnType<ExternalBenchmarkRuntimeClient['prepareRequest']>, signal: AbortSignal) {
    return this.registration.countInputTokens
      ? this.registration.countInputTokens(this.config, this.transport, {
        model: prepared.card.execution.model, messages: prepared.messages,
        options: prepared.card.execution.options ?? {}, providerOptions: prepared.card.execution.providerOptions ?? {},
        ...(prepared.card.execution.structuredOutput?{structuredOutput:prepared.card.execution.structuredOutput}:{}),
      }, signal) : undefined;
  }
  async countPreparedInput(request: CanonicalGenerationRequest) {
    if (this.active) throw new Error("ADAPTER_FAILURE: concurrent external token counting");
    const started=performance.now(), controller=new AbortController();this.active=controller;
    try {
      const prepared=this.prepareRequest(request);
      const tokens=await this.countPrepared(prepared,AbortSignal.any([controller.signal,AbortSignal.timeout(this.timeouts.discoveryMs)]));
      if(tokens===undefined)throw new Error("UNSUPPORTED_EVALUATION: exact prepared-input counting unavailable");
      return {tokens,counting:"server-tokenizer",durationMs:performance.now()-started};
    } finally {if(this.active===controller)this.active=undefined;}
  }

  async generate(request: CanonicalGenerationRequest): Promise<GenerationResult> {
    if (!this.candidate) throw new Error("ADAPTER_FAILURE: external runtime is not initialized");
    if (this.active) throw new Error("ADAPTER_FAILURE: concurrent external generation");
    const requestStarted = performance.now();
    const prepared = this.prepareRequest(request);
    const {candidate, invocation, settings, card, messages} = prepared;
    const controller = new AbortController();
    this.active = controller;
    const started = performance.now();
    let firstTokenAt: number | undefined;
    let result: GenerateResult | undefined;
    let inputTokens: number | undefined;
    let preflightMs: number | undefined;
    const preparationMs = started - requestStarted;
    try {
      inputTokens = await this.countPrepared(prepared, AbortSignal.any([controller.signal, AbortSignal.timeout(this.timeouts.discoveryMs)]));
      if (inputTokens !== undefined && inputTokens + settings.maxNewTokens > this.config.context)
        throw new Error("ADAPTER_FAILURE: input tokens plus output allocation exceed deployment context");
      if (inputTokens === undefined) throw new Error("ADAPTER_FAILURE: provider cannot establish input budget before execution");
      preflightMs = performance.now() - started;
      const capacity = this.config.capacity;
      const executionDeadline=runtimeDeadline(capacity,inputTokens,settings.maxNewTokens,this.timeouts,executionPolicy.runtimes.external.maxRequestMs);
      for await (const event of this.engine.stream({
        card, messages, signal: controller.signal, diagnostics: "off",
        timers: { totalMs:executionDeadline.totalMs, idleMs:executionDeadline.idleMs },
      })) {
        if (event.type === "text-delta" || event.type === "reasoning-delta" || event.type === "tool-call" || event.type === "tool-call-delta")
          firstTokenAt ??= performance.now();
        if (event.type === "completed" || event.type === "failed") result = event.result;
      }
      if (!result || result.status !== "success") {
        const kind = /INVALID_|UNSUPPORTED_|MODEL_MISMATCH/.test(result?.error?.code ?? "") ? "ADAPTER_FAILURE" : "RESOURCE_FAILURE";
        throw new Error(`${kind}: ArcanAI ${result?.status ?? "missing-result"} ${result?.error?.code ?? ""}: ${result?.error?.message ?? ""}`);
      }
      const count = result.usage?.outputTokens;
      if (count === undefined || !Number.isSafeInteger(count) || count < 0)
        throw new Error("ADAPTER_FAILURE: provider omitted valid output token usage");
      const elapsed = performance.now() - started;
      const raw = result.text ?? "";
      const parsed = parseAdapterOutput(candidate, raw);
      const historyCalls = result.toolCalls?.length ? result.toolCalls : parsed.turn?.type === "tool_call"
        ? [{ id: `bml-${result.executionId}`, name: parsed.turn.call.tool,
          arguments: parsed.turn.call.args as import("arcanai").JsonRecord }] : [];
      const call = historyCalls[0];
      const reportedInput = result.usage?.inputTokens;
      if (reportedInput !== undefined && reportedInput !== inputTokens)
        throw new Error("ADAPTER_FAILURE: provider input usage disagrees with prepared prompt; possible truncation");
      if (inputTokens + count > this.config.context)
        throw new Error("ADAPTER_FAILURE: provider usage exceeds allocated context");
      return { raw, final: parsed.final, invocation, providerResponse: result,
        contextUsage: { allocated: this.config.context, required: Math.max(evaluationPolicy.requiredContextTokens, inputTokens + settings.maxNewTokens),
          evaluationMinimumTokens: evaluationPolicy.requiredContextTokens,
          ...(candidate.maxContextTokens ? { modelAdvertisedMaximum: candidate.maxContextTokens } : {}),
          inputTokens, outputAllocation: settings.maxNewTokens, outputTokens: count,
          totalConsumed: inputTokens + count, counting: "server-tokenizer" },
        ...(call ? { toolHistoryCalls: historyCalls, turn: { type: "tool_call" as const,
          call: { tool: call.name, args: call.arguments } } } : parsed.turn ? { turn: parsed.turn }
          : request.workload === "tool" && result.finishReason === "stop" && parsed.final.trim()
            ? { turn: { type: "final" as const, answer: parsed.final } } : {}),
        metrics: { executionDeadline, generationMs: result.timings?.provider?.outputGenerationMs ?? elapsed - preflightMs,
          generatedTokens: count, tokensPerSecond: result.timings?.provider?.outputTokensPerSecond ?? count / ((elapsed - preflightMs) / 1000),
          requestPreparationMs: preparationMs, preflightMs, inputTokens,
          ...(result.structuredOutput?.validationMs===undefined?{}:{structuredValidationMs:result.structuredOutput.validationMs}),
          requestInclusiveMs: performance.now() - requestStarted,
          requestInclusiveTokensPerSecond: count / ((performance.now() - requestStarted) / 1000),
          ...(result.timings?.provider ? { providerTimings: result.timings.provider } : {}),
          ...(result.usage?.reasoningTokens === undefined ? {} : { reasoningTokens: result.usage.reasoningTokens }),
          ...(result.usage?.visibleOutputTokens === undefined ? {} : { visibleOutputTokens: result.usage.visibleOutputTokens }),
          ...Object.fromEntries(["firstReasoningMs", "firstVisibleMs", "firstToolCallMs"].flatMap(key => {
            const value = result!.timings?.[key as "firstVisibleMs"];
            return value === undefined ? [] : [[key, preparationMs + preflightMs! + value]];
          })),
          ...(firstTokenAt === undefined ? {} : { firstTokenMs: firstTokenAt - started }),
          termination: result.finishReason === "length" ? "TOKEN_LIMIT" : result.finishReason === "stop" ? "EOS" : "UNKNOWN" } };
    } catch (error) {
      const evidence = { invocation, ...(result ? { providerResponse: result } : {}),
        contextUsage: { allocated: this.config.context, outputAllocation: settings.maxNewTokens, inputTokens },
        requestPreparationMs: preparationMs, preflightMs, requestInclusiveMs: performance.now() - requestStarted };
      if (error instanceof Error && /^(ADAPTER|RESOURCE|UNSUPPORTED)_/.test(error.message))
        throw Object.assign(error, { evidence: structuredClone(evidence) });
      const code = (error as { code?: string }).code ?? "";
      throw Object.assign(new Error(`${/INVALID_|UNSUPPORTED_|MISMATCH/.test(code) ? "ADAPTER_FAILURE" : "RESOURCE_FAILURE"}: ${String(error)}`), { evidence: structuredClone(evidence) });
    } finally { if (this.active === controller) this.active = undefined; }
  }

  async generateVision(): Promise<never> { throw new Error("ADAPTER_FAILURE: text-only external profile"); }
  cancel(): void { this.active?.abort(); }
  async disposeModel(): Promise<void> { this.cancel(); this.candidate = undefined; }
  async clearCache(): Promise<never> { throw new Error("ADAPTER_FAILURE: external cache ownership belongs to operator"); }
  terminate(): void { this.cancel(); }
}
