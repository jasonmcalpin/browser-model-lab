import {runtimeDeadline} from "../src/benchmark/runtimeDeadline.mjs";
import { readFileSync } from "node:fs";
export const reasoningDefinition = JSON.parse(
  readFileSync(
    new URL("../gauntlets/advanced-reasoning/definition.json", import.meta.url),
    "utf8",
  ),
);
export const reasoningCases = JSON.parse(
  readFileSync(
    new URL("../generated/test-definitions/gauntlets/advanced-reasoning/cases.json", import.meta.url),
    "utf8",
  ),
);
export function validateReasoningSelection(value = {}) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some(
      (k) =>
        !["categories", "levels", "cases", "variants", "inputTokens"].includes(
          k,
        ),
    )
  )
    throw new Error("Invalid reasoning selection");
  for (const [key, allowed] of Object.entries({
    categories: reasoningDefinition.categories.map((c) => c.id),
    levels: reasoningDefinition.difficulties.map((d) => d.level),
    cases: reasoningCases.map((c) => c.id),
    variants: reasoningDefinition.variants.map((v) => v.id),
  })) {
    const values = value[key];
    if (
      values !== undefined &&
      (!Array.isArray(values) ||
        !values.length ||
        new Set(values).size !== values.length ||
        values.some((x) => !allowed.includes(x)))
    )
      throw new Error("Invalid reasoning " + key);
  }
  if (
    value.inputTokens !== undefined &&
    (!Number.isSafeInteger(value.inputTokens) ||
      value.inputTokens < 256 ||
      value.inputTokens >
        reasoningDefinition.generationLimits.maxPreparedInputTokens)
  )
    throw new Error("Invalid reasoning input target");
  const selected = reasoningCases.filter(
    (c) =>
      (!value.categories || value.categories.includes(c.category)) &&
      (!value.levels || value.levels.includes(c.difficulty)) &&
      (!value.cases || value.cases.includes(c.id)),
  );
  if (
    !selected.length ||
    selected.some((c) =>
      c.dependencies.some((id) => !selected.some((c) => c.id === id)),
    )
  )
    throw new Error("Invalid reasoning selection or prerequisites");
  return {
    selection: value,
    cases: selected,
    variants: value.variants ?? ["reference"],
  };
}
const executionPolicy=JSON.parse(readFileSync(new URL("../src/benchmark/fixtures/execution-policy.json",import.meta.url),"utf8"));
const runtimeDefaults=JSON.parse(readFileSync(new URL("../src/benchmark/fixtures/external-runtime-defaults.json",import.meta.url),"utf8"));
export function reasoningPreview(selection, profile, budget) {
  const selected = validateReasoningSelection(selection);
  const problems = [];
  if (
    selected.cases.some((c) => c.category === "long-context") &&
    (!profile || profile.inspection !== "llama-cpp")
  )
    problems.push(
      "selected long-context cases require exact prepared-input counting; use an inspected llama.cpp profile",
    );
  if (budget > 0 && selected.cases.some((c) => budget < c.minimumOutputTokens))
    problems.push("output allocation below selected case requirement");
  if (profile) {
    for (const c of selected.cases) {
      const input =
        c.category === "long-context"
          ? (selection?.inputTokens ?? c.parameters.targetInputTokens)
          : null;
      if(budget>0){try{runtimeDeadline(profile.capacity,input??0,budget,profile.timeouts??runtimeDefaults.timeouts,executionPolicy.runtimes.external.maxRequestMs);}catch(error){problems.push(error.message);}}
      if (budget > (profile.capacity?.maxOutputTokens ?? Infinity))
        problems.push("output exceeds profile capacity");
      if (input !== null && input + budget > profile.context)
        problems.push(
          `${c.id}: nominal input target plus output exceeds allocated context`,
        );
      if (profile.context < c.requiredContextTokens)
        problems.push(`${c.id}: deployment context below case requirement`);
    }
  }
  return {
    ...selected,
    knownIncompatibilities: [...new Set(problems)],
    note: "Nominal input targets are preview estimates; exact prepared input is measured before generation. No inputs are silently truncated.",
  };
}
