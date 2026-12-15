import type { BenchmarkRuntimeClient } from "./runtimeClient";
import type { CanonicalGenerationRequest, GenerationResult, ScoreBreakdown } from "./types";

/** One bounded evaluation lifecycle: successful prefixes survive later exceptions. */
export class EvaluationEvidence {
  currentCase = "initialization";
  readonly generations: Array<{ caseId: string; request: CanonicalGenerationRequest; result?: GenerationResult; failure?: unknown }> = [];
  readonly scores: ScoreBreakdown[] = [];
  readonly completed: string[] = [];
  constructor(private readonly client: BenchmarkRuntimeClient, private readonly onEvidence?: (entry: unknown) => void) {}
  generatedTokens(): number {
    return this.generations.reduce((sum, entry) => {
      const failure = entry.failure as { evidence?: { providerResponse?: import("arcanai").GenerateResult } } | undefined;
      return sum + (entry.result?.metrics.generatedTokens ?? failure?.evidence?.providerResponse?.usage?.outputTokens ?? 0);
    }, 0);
  }
  runtime(): BenchmarkRuntimeClient {
    return new Proxy(this.client, { get: (target, key) => key === "generate"
      ? async (request: CanonicalGenerationRequest): Promise<GenerationResult> => {
        const entry: EvaluationEvidence["generations"][number] = { caseId: this.currentCase, request: structuredClone(request) };
        this.generations.push(entry);
        this.onEvidence?.({event: "invocation-start", caseId: this.currentCase, request: structuredClone(request)});
        try { const result = await target.generate(request); entry.result = structuredClone(result); this.onEvidence?.({event: "generation-complete", ...structuredClone(entry)}); return result; }
        catch (error) {
          entry.failure = { message: error instanceof Error ? error.message : String(error),
            ...((error && typeof error === "object" && "evidence" in error) ? { evidence: structuredClone(error.evidence) } : {}) };
          this.onEvidence?.({event: "generation-failed", ...structuredClone(entry)});
          throw error;
        }
      } : typeof Reflect.get(target, key) === "function" ? Reflect.get(target, key).bind(target) : Reflect.get(target, key) });
  }
}

/** Failure metadata is produced by BML's own execution boundaries, never a scorer. */
export function preservePartial(error: unknown, details: Record<string, unknown>): Error {
  return Object.assign(error instanceof Error ? error : new Error(String(error)), structuredClone(details));
}
export function partialField<T>(error: unknown, key: string): T | undefined {
  return error && typeof error === "object" && key in error
    ? structuredClone((error as Record<string, unknown>)[key]) as T : undefined;
}

export {classifyEvaluationFailure} from "./evaluationFailures.mjs";
