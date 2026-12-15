export function classifyEvaluationFailure(error: unknown): {
  classification: string;
  message: string;
  evidence?: unknown;
};
