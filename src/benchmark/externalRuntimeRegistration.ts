import defaults from "./fixtures/external-runtime-defaults.json";
import {discoverCapabilities,type ExecutionCard,type ModelPlugin,type PluginExecutionRequest,type StructuredOutputRequest} from "arcanai";
import { openAICompatiblePlugin, inspectOpenAICompatibleRuntime, countLlamaCppInputTokens } from "arcanai/plugins/openai-compatible";
import type { BrowserModelCandidate, CanonicalGenerationRequest, ExternalRuntimeConfig, ModelInvocation } from "./types";

export interface ExternalRuntimeRegistration {
  prepare(config: ExternalRuntimeConfig, candidate: BrowserModelCandidate,
    invocation: ModelInvocation, request: CanonicalGenerationRequest): ExecutionCard;
  create(config: ExternalRuntimeConfig, transport: typeof fetch): ModelPlugin;
  inspect(config: ExternalRuntimeConfig, transport: typeof fetch, signal: AbortSignal): Promise<{
    model: string; source: string; attributes: Record<string, unknown>;
  }>;
  countInputTokens?(config: ExternalRuntimeConfig, transport: typeof fetch,
    request: PluginExecutionRequest, signal: AbortSignal): Promise<number>;
}

/** Trusted host registration. Profiles select registered IDs, never module paths or code. */
export const externalRuntimeRegistrations: Readonly<Record<string, ExternalRuntimeRegistration>> = {
  "openai-compatible": {
    prepare(config, candidate, invocation, request) {
      const settings = invocation.settings;
      if ([settings.topK, settings.minP, settings.repetitionPenalty, settings.presencePenalty].some(value => value !== undefined))
        throw new Error("ADAPTER_FAILURE: this provider plugin does not support the requested sampling controls");
      const thinking = request.reasoningOverride ?? candidate.compatibilityProfile.reasoning.enabledForBenchmark;
      if (thinking !== undefined && config.inference.thinking !== undefined && thinking !== config.inference.thinking)
        throw new Error("ADAPTER_FAILURE: card reasoning mode differs from runtime profile");
      if (request.reasoningOverride !== undefined && request.reasoningOverride !== config.inference.thinking)
        throw new Error("ADAPTER_FAILURE: request reasoning mode differs from server profile");
      return { schemaVersion: request.structuredOutput?"1.1":"1.0", id: candidate.id, execution: {
        ...(request.structuredOutput?{structuredOutput:request.structuredOutput}:{}),
        plugin: "@arcanai/plugin-openai-compatible", instance: "external", model: config.model,
        options: { maxTokens: settings.maxNewTokens,
          ...(settings.temperature === undefined ? {} : { temperature: settings.temperature }),
          ...(settings.topP === undefined ? {} : { topP: settings.topP }) },
        providerOptions: request.tools?.length ? { tools: request.tools.map(tool => ({ type: "function",
          function: { name: tool.name, description: tool.description,
            parameters: { ...tool.inputSchema, required: [...tool.inputSchema.required] } },
        })) } : {},
      } };
    },
    create: (config, transport) => openAICompatiblePlugin({ baseUrl: config.endpoint, fetch: transport, captureFailurePayloads: true }),
    async inspect(config, transport, signal) {
      const observation = await inspectOpenAICompatibleRuntime(
        { baseUrl: config.endpoint, fetch: transport }, config.model, signal,
        config.inspection ?? defaults.inspection as "llama-cpp");
      const revision = observation.attributes.runtimeCommit;
      if (typeof revision === "string" && /^[a-f0-9]{7,40}$/i.test(config.engineVersion)
        && !config.engineVersion.startsWith(revision))
        throw new Error("ADAPTER_FAILURE: observed runtime revision differs from runtime profile");
      for (const key of ["temperature", "topP", "topK", "minP", "specType"] as const)
        if (observation.attributes[key] !== undefined && config.inference[key] !== undefined
          && observation.attributes[key] !== config.inference[key])
          throw new Error(`ADAPTER_FAILURE: observed runtime ${key} differs from runtime profile`);
      return observation;
    },
    countInputTokens: (config, transport, request, signal) => {
      if ((config.inspection ?? defaults.inspection) !== "llama-cpp")
        throw new Error("ADAPTER_FAILURE: selected runtime has no registered input token counter");
      return countLlamaCppInputTokens({ baseUrl: config.endpoint, fetch: transport }, request, signal);
    },
  },
};

/** Metadata-only preview; plugin construction/discovery performs no endpoint requests. */
export function structuredOutputSupport(config:ExternalRuntimeConfig,mode:StructuredOutputRequest['mode']):string|undefined {
  if(mode==='prompted-json')return undefined;
  const registration=externalRuntimeRegistrations[config.plugin??defaults.plugin]!;
  const plugin=registration.create(config,fetch);
  const view=discoverCapabilities({id:'external',plugin,capabilityEvidence:[...(config.capabilityEvidence??[])]},{schemaVersion:'1.0',id:'preview',execution:{plugin:plugin.id,instance:'external',model:config.model}});
  const state=view.features[mode==='native-schema'?'jsonSchema':'jsonMode'].effective;
  return state==='supported'?undefined:`${mode} capability is ${state} for selected model/runtime`;
}
