import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { CanonicalGenerationRequest, GenerationResult, ScoreBreakdown } from "./types";

/** One bounded evaluation lifecycle: successful prefixes survive later exceptions. */
export class EvaluationEvidence {
  currentCase = "initialization";
  readonly generations: Array<{ caseId: string; request: CanonicalGenerationRequest; result?: GenerationResult; failure?: unknown }> = [];
  readonly scores: ScoreBreakdown[] = [];
  readonly completed: string[] = [];
  constructor(private readonly client: BenchmarkRuntimeClient) {}
  runtime(): BenchmarkRuntimeClient {
    return new Proxy(this.client, { get: (target, key) => key === "generate"
      ? async (request: CanonicalGenerationRequest): Promise<GenerationResult> => {
        const entry: EvaluationEvidence["generations"][number] = { caseId: this.currentCase, request: structuredClone(request) };
        this.generations.push(entry);
        try { const result = await target.generate(request); entry.result = structuredClone(result); return result; }
        catch (error) {
          entry.failure = { message: error instanceof Error ? error.message : String(error),
            ...((error && typeof error === "object" && "evidence" in error) ? { evidence: structuredClone(error.evidence) } : {}) };
          throw error;
        }
      } : typeof Reflect.get(target, key) === "function" ? Reflect.get(target, key).bind(target) : Reflect.get(target, key) });
  }
}
