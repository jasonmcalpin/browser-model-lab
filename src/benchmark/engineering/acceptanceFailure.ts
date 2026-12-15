import { classifyEvaluationFailure } from "../evaluationEvidence";
import { WorkspaceInvariantViolation } from "./workspace";
/** Bounded diagnostics, not a second error authority. Original categories stay separate from normalization. */
export function errorDetails(
  error: unknown,
  depth = 0,
  seen = new Set<unknown>(),
): Record<string, unknown> {
  if (depth > 4 || seen.size >= 32) return { truncated: "diagnostic limit" };
  if (seen.has(error)) return { truncated: "already recorded reference" };
  const get = (key: string) => {
    try {
      return error && typeof error === "object"
        ? (error as Record<string, unknown>)[key]
        : undefined;
    } catch {
      return undefined;
    }
  };
  const name = get("name");
  const rawMessage = get("message");
  let message: string;
  try {
    message =
      typeof get("message") === "string"
        ? (get("message") as string)
        : String(error);
  } catch {
    message = "Error description unavailable";
  }
  const details: Record<string, unknown> = {
    name: typeof name === "string" ? name : typeof error,
    message: message.slice(0, 4096),
  };
  for (const key of [
    "code",
    "classification",
    "retryable",
    "rule",
    "path",
    "stack",
    "recoveryDirectory",
  ]) {
    const value = get(key);
    if (["string", "number", "boolean"].includes(typeof value))
      details[key] = typeof value === "string" ? value.slice(0, 8192) : value;
  }
  const evidence = get("evidence");
  if (evidence !== undefined) {
    try {
      const json = JSON.stringify(structuredClone(evidence));
      details.evidence =
        json && json.length <= 8192
          ? JSON.parse(json)
          : { unavailable: "diagnostic size/encoding limit" };
    } catch {
      details.evidence = { unavailable: "not JSON serializable" };
    }
  }
  seen.add(error);
  const cause = get("cause");
  if (cause !== undefined) details.cause = errorDetails(cause, depth + 1, seen);
  const errors = get("errors");
  try {
    if (Array.isArray(errors)) {
      details.errors = errors
        .slice(0, 8)
        .map((e) => errorDetails(e, depth + 1, seen));
      if (errors.length > 8) details.truncatedErrors = errors.length - 8;
    }
  } catch {
    details.errors = { unavailable: "aggregate diagnostics unavailable" };
  }
  return details;
}
export function evaluatorError(message: string) {
  return Object.assign(new Error(message), {
    classification: "evaluator-failure",
  });
}
export function acceptanceFailure(
  error: unknown,
  operation: string,
  checkId: string,
) {
  const original = errorDetails(error);
  let classification: string;
  let observedViolation = false;
  try {
    observedViolation = error instanceof WorkspaceInvariantViolation;
  } catch {
    /* Unknown thrown object; no invariant evidence. */
  }
  if (observedViolation) classification = "workspace-invariant-violation";
  else if (original.classification === "evaluator-failure")
    classification = "evaluator-failure";
  else if (
    typeof original.code === "string" &&
    /^(EIO|EACCES|EPERM|ENOSPC|EMFILE|ENFILE|ENOMEM|ENOENT|ETIMEDOUT)$/.test(
      original.code,
    )
  )
    classification = "infrastructure-failure";
  else if (original.name === "AbortError" || original.code === "ABORT_ERR")
    classification = "cancellation";
  else if (
    /^(UNSUPPORTED_EVALUATION|RESOURCE_FAILURE|ADAPTER_FAILURE|TOOL_FAILURE|HARNESS_FAILURE):/.test(
      String(original.message),
    )
  )
    classification = classifyEvaluationFailure({
      message: String(original.message),
    }).classification;
  else classification = "unknown-failure";
  return { classification, operation, checkId, original };
}
export function stopAcceptance(
  cause: unknown,
  results: unknown[],
  secondary?: { error: unknown },
  cancelled?: { reason: unknown },
) {
  const original = errorDetails(cause),
    cleanup = secondary === undefined ? null : errorDetails(secondary.error);
  const failure = new Error(
    cancelled
      ? "Cancellation during acceptance"
      : secondary !== undefined
        ? "RESOURCE_FAILURE: acceptance probe cleanup unresolved"
        : String(original.message),
    { cause },
  );
  return Object.assign(failure, {
    partialAcceptance: structuredClone(results),
    ...(original.recoveryDirectory
      ? { recoveryDirectory: original.recoveryDirectory }
      : {}),
    evidence: {
      ...(original.evidence && typeof original.evidence === "object"
        ? original.evidence
        : {}),
      acceptanceError: original,
      ...(cleanup ? { cleanupError: cleanup } : {}),
      ...(cancelled ? { cancellation: errorDetails(cancelled.reason) } : {}),
    },
  });
}
