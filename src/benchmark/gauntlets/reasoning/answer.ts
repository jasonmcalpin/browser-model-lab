import { isObject, type Answer, type ReasoningAnswerFormat } from "./domain";

/** Select one complete visible proposal. Never repair JSON or inspect reasoning telemetry. */
export function selectReasoningAnswer(text: string): {
  answer?: Answer;
  format: ReasoningAnswerFormat;
} {
  const value = text.trim();
  const rejected = (rejection: string) => ({
    format: { selection: "unavailable" as const, strictJson: false, rejection },
  });
  try {
    const parsed: unknown = JSON.parse(value);
    return isObject(parsed)
      ? {
          answer: parsed,
          format: { selection: "bare-object", strictJson: true },
        }
      : rejected("answer-is-not-an-object");
  } catch {
    /* A wrapper is allowed only around a unique complete object. */
  }
  const spans: Array<{ start: number; end: number }> = [];
  let start = -1,
    depth = 0,
    quoted = false,
    escaped = false;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if (start < 0) {
      if (c === "}") return rejected("unmatched-object-boundary");
      if (c === "{") {
        start = i;
        depth = 1;
      }
      continue;
    }
    if (quoted) {
      if (escaped) escaped = false;
      else if (c === "\\") escaped = true;
      else if (c === '"') quoted = false;
      continue;
    }
    if (c === '"') quoted = true;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) {
      spans.push({ start, end: i + 1 });
      start = -1;
    }
  }
  if (start >= 0) return rejected("incomplete-object");
  const proposals: typeof spans = [];
  for (const span of spans) {
    const candidate = value.slice(span.start, span.end);
    try {
      if (isObject(JSON.parse(candidate))) proposals.push(span);
    } catch {
      // Mathematical sets in prose are not JSON proposals. A malformed
      // JSON-shaped proposal still prevents selecting a convenient valid one.
      if (/^\{\s*(?:"|[A-Za-z_$][\w$-]*\s*:)/.test(candidate))
        return rejected("invalid-json");
    }
  }
  if (proposals.length !== 1)
    return rejected(proposals.length ? "ambiguous-objects" : "missing-object");
  const span = proposals[0]!;
  if (
    value.slice(0, span.start).trimEnd().endsWith("[") ||
    value.slice(span.end).trimStart().startsWith("]")
  )
    return rejected("object-is-an-array-element");
  try {
    const parsed: unknown = JSON.parse(value.slice(span.start, span.end));
    if (!isObject(parsed)) return rejected("answer-is-not-an-object");
    // Markup outside the selected bytes is diagnostic, never repaired into JSON.
    const beforeFences = (value.slice(0, span.start).match(/```/g) ?? [])
      .length;
    const afterFences = (value.slice(span.end).match(/```/g) ?? []).length;
    return {
      answer: parsed,
      format: {
        selection:
          beforeFences || afterFences
            ? "single-fenced-object"
            : "single-embedded-object",
        strictJson: false,
        ...(beforeFences || afterFences
          ? { wrapperComplete: beforeFences === 1 && afterFences === 1 }
          : {}),
      },
    };
  } catch {
    return rejected("invalid-json");
  }
}
