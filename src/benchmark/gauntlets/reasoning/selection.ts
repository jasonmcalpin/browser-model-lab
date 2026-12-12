import { definition, referenceCases, generateFixture } from "./fixtures";
export interface ReasoningSelection {
  categories?: string[];
  levels?: number[];
  cases?: string[];
  variants?: string[];
  inputTokens?: number;
}
export function selectReasoning(input: ReasoningSelection = {}) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some(
      (key) =>
        !["categories", "levels", "cases", "variants", "inputTokens"].includes(
          key,
        ),
    )
  )
    throw new Error("UNSUPPORTED_EVALUATION: invalid reasoning selection");
  const lists = [
    ["categories", input.categories, definition.categories.map((c) => c.id)],
    ["levels", input.levels, definition.difficulties.map((d) => d.level)],
    ["cases", input.cases, referenceCases.map((c) => c.id)],
    ["variants", input.variants, definition.variants.map((v) => v.id)],
  ] as const;
  for (const [key, values, allowed] of lists)
    if (
      values !== undefined &&
      (!Array.isArray(values) ||
        !values.length ||
        new Set<unknown>(values).size !== values.length ||
        values.some(
          (value) => !(allowed as readonly unknown[]).includes(value),
        ))
    )
      throw new Error("UNSUPPORTED_EVALUATION: invalid reasoning " + key);
  if (
    input.inputTokens !== undefined &&
    (!Number.isSafeInteger(input.inputTokens) ||
      input.inputTokens < 256 ||
      input.inputTokens > definition.generationLimits.maxPreparedInputTokens)
  )
    throw new Error("UNSUPPORTED_EVALUATION: invalid reasoning input target");
  const selected = referenceCases.filter(
    (c) =>
      (!input.categories || input.categories.includes(c.category)) &&
      (!input.levels || input.levels.includes(c.difficulty)) &&
      (!input.cases || input.cases.includes(c.id)),
  );
  if (
    !selected.length ||
    selected.some((c) =>
      c.dependencies.some((id) => !selected.some((c) => c.id === id)),
    )
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: empty selection or missing prerequisite",
    );
  const ordered: typeof selected = [];
  const pending = [...selected];
  while (pending.length) {
    const i = pending.findIndex((c) =>
      c.dependencies.every((id) => ordered.some((c) => c.id === id)),
    );
    if (i < 0)
      throw new Error("UNSUPPORTED_EVALUATION: cyclic reasoning prerequisites");
    ordered.push(pending.splice(i, 1)[0]!);
  }
  const fixtures = ordered.flatMap((c) =>
    (input.variants ?? ["reference"]).map((variant) =>
      generateFixture(c.id, variant),
    ),
  );
  return { selection: structuredClone(input), cases: selected, fixtures };
}
