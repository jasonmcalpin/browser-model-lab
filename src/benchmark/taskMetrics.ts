import type { GenerationResult, TaskRuntimeMetrics } from "./types";

export function summarizeTaskMetrics(generations: readonly GenerationResult[], toolMs: number, endToEndMs: number,
  tokensToFirstValidToolCall?: number, tokensToFinalAnswer?: number): TaskRuntimeMetrics {
  const totalGeneratedTokens = generations.reduce((sum, generation) => sum + generation.metrics.generatedTokens, 0);
  return {
    reachedValidToolCall: tokensToFirstValidToolCall !== undefined,
    reachedFinalAnswer: tokensToFinalAnswer !== undefined,
    ...(tokensToFirstValidToolCall === undefined ? {} : { tokensToFirstValidToolCall }),
    ...(tokensToFinalAnswer === undefined ? {} : { tokensToFinalAnswer }),
    totalGeneratedTokens,
    ...(generations[0]?.metrics.firstTokenMs === undefined ? {} : { ttftMs: generations[0].metrics.firstTokenMs }),
    modelMs: generations.reduce((sum, generation) => sum + generation.metrics.generationMs, 0),
    toolMs,
    endToEndMs,
  };
}

