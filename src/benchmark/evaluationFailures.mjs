/** Shared failure attribution; unknown failures are never model-quality failures. */
export function classifyEvaluationFailure(error) {
  const message =
    error instanceof Error
      ? error.message
      : typeof error?.message === "string"
        ? error.message
        : String(error);
  return {
    classification: /UNSUPPORTED_EVALUATION/.test(message)
      ? "unsupported-condition"
      : /input tokens plus output|allocated context|possible truncation/i.test(
            message,
          )
        ? "context-limit-failure"
        : /cancel|abort/i.test(message)
          ? "cancellation"
          : /ADAPTER_FAILURE/.test(message)
            ? "adapter-failure"
            : /RESOURCE_FAILURE/.test(message)
              ? "resource-failure"
              : /TOOL_FAILURE/.test(message)
                ? "tool-failure"
                : "harness-failure",
    message,
    ...(error && typeof error === "object" && "evidence" in error
      ? { evidence: structuredClone(error.evidence) }
      : {}),
  };
}
