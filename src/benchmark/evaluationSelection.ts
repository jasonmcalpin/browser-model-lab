import evaluationPolicy from "./evaluationPolicy";
/** Resolve a finite, data-owned case selection before any model is loaded. */
export function evaluationSelection(purpose: "qualification" | "discovery" = "qualification",
  selected: readonly string[] = Object.keys(evaluationPolicy.caseMaxima)) {
  const known = Object.keys(evaluationPolicy.caseMaxima);
  if (!["qualification", "discovery"].includes(purpose) || !selected.length
    || new Set(selected).size !== selected.length || selected.some(id => !known.includes(id))
    || (purpose === "qualification" && selected.length !== known.length))
    throw new Error("UNSUPPORTED_EVALUATION: invalid evaluation selection");
  const dependencies = evaluationPolicy.purposeDependencies as Record<string, readonly string[]>;
  if (selected.some(id => dependencies[id]!.some(dependency => !selected.includes(dependency))))
    throw new Error("UNSUPPORTED_EVALUATION: selected cases omit required prerequisites");
  return { purpose, selectedCases: known.filter(id => selected.includes(id)) };
}
