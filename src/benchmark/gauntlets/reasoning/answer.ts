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
  const fences = [...value.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  if (fences.length || value.includes("```")) {
    if (fences.length !== 1) return rejected("ambiguous-or-incomplete-fence");
    const block = fences[0]!;
    const outside =
      value.slice(0, block.index) + value.slice(block.index! + block[0].length);
    if (/[{}]/.test(outside) || outside.includes("```"))
      return rejected("additional-or-incomplete-proposal");
    try {
      const parsed: unknown = JSON.parse(block[1]!);
      return isObject(parsed)
        ? {
            answer: parsed,
            format: { selection: "single-fenced-object", strictJson: false },
          }
        : rejected("answer-is-not-an-object");
    } catch {
      return rejected("invalid-json");
    }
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
  if (spans.length !== 1)
    return rejected(spans.length ? "ambiguous-objects" : "missing-object");
  const span = spans[0]!;
  if (
    value.slice(0, span.start).trimEnd().endsWith("[") ||
    value.slice(span.end).trimStart().startsWith("]")
  )
    return rejected("object-is-an-array-element");
  try {
    const parsed: unknown = JSON.parse(value.slice(span.start, span.end));
    return isObject(parsed)
      ? {
          answer: parsed,
          format: { selection: "single-embedded-object", strictJson: false },
        }
      : rejected("answer-is-not-an-object");
  } catch {
    return rejected("invalid-json");
  }
}
