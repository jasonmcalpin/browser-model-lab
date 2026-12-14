import {
  definition,
  referenceCases,
  generateFixture,
  addDistractors,
} from "./fixtures";
import { isObject, strings } from "./domain";
import { logicalModels, scheduleSolution, shortestPlan } from "./solvers";
import type { Fixture } from "./domain";
/** Closed fixture metadata and finite domain validation, before model loading. */
export function validateCaseDefinitions(value: unknown): void {
  if (!Array.isArray(value) || !value.length)
    throw new Error(
      "HARNESS_FAILURE: reasoning cases must be a nonempty array",
    );
  const seen = new Set<string>();
  for (const item of value) {
    if (
      !isObject(item) ||
      typeof item.id !== "string" ||
      !/^AR-[A-Za-z0-9._-]{1,76}$/.test(item.id) ||
      seen.has(item.id) ||
      !Number.isSafeInteger(item.revision) ||
      (item.revision as number) < 1 ||
      !definition.categories.some(
        (c) => c.id === item.category && c.validator === item.validator,
      ) ||
      !Number.isInteger(item.difficulty) ||
      !definition.difficulties.some((d) => d.level === item.difficulty) ||
      !strings(item.dependencies) ||
      !strings(item.criticalFailures) ||
      !isObject(item.parameters) ||
      !Number.isInteger(item.requiredContextTokens) ||
      !Number.isInteger(item.minimumOutputTokens) ||
      !Array.isArray(item.permittedTools) ||
      item.permittedTools.length
    )
      throw new Error("HARNESS_FAILURE: invalid reasoning case definition");
    const p = item.parameters;
    if (
      !Number.isInteger(p.width) ||
      (p.width as number) < 1 ||
      (p.width as number) > definition.generationLimits.maxTasks ||
      !Number.isInteger(p.changes) ||
      (p.changes as number) < 0 ||
      (p.changes as number) >= definition.generationLimits.maxTurns ||
      typeof p.intentionallyImpossible !== "boolean"
    )
      throw new Error(
        "HARNESS_FAILURE: fixture generator parameters exceed finite limits",
      );
    seen.add(item.id);
  }
  for (const item of value)
    if (item.dependencies.some((id: string) => !seen.has(id)))
      throw new Error("HARNESS_FAILURE: unknown case dependency");
}
export function validateFixture(f: Fixture, caseDefinitions = referenceCases): void {
  if (
    !caseDefinitions.some(
      (c) =>
        c.id === f.caseId &&
        c.revision === f.caseRevision &&
        c.category === f.category &&
        c.difficulty === f.difficulty,
    ) ||
    !Number.isSafeInteger(f.seed) ||
    f.generatorRevision !== definition.generatorRevision ||
    !definition.variants.some(
      (v) => v.id === f.variant && v.partition === f.partition,
    )
  )
    throw new Error("HARNESS_FAILURE: invalid fixture identity");
  const p = f.problem;
  const domains = [
    "logic",
    "schedule",
    "knowledge",
    "epistemic",
    "plan",
    "systems",
    "records",
    "stages",
  ].filter((k) => Object.hasOwn(p, k));
  if (domains.length !== 1)
    throw new Error("HARNESS_FAILURE: fixture must have one finite domain");
  if (p.logic) {
    const ids = p.logic.premises.map((p) => p.id);
    if (
      new Set(ids).size !== ids.length ||
      new Set(p.logic.atoms).size !== p.logic.atoms.length ||
      p.logic.atoms.length > definition.generationLimits.maxAtoms
    )
      throw new Error("HARNESS_FAILURE: duplicate logic symbols");
    const atoms = p.logic.atoms;
    for (const premise of p.logic.premises) {
      const symbols = premise.fact
        ? [premise.fact.atom]
        : (premise.exactlyOne ?? [
            ...premise.when!.map((x) => x.atom),
            premise.then!.atom,
          ]);
      if (symbols.some((a) => !atoms.includes(a)))
        throw new Error("HARNESS_FAILURE: dangling premise atom");
    }
    if (!logicalModels(p.logic).models.length)
      throw new Error("HARNESS_FAILURE: unintended inconsistent premises");
  }
  if (p.schedule || p.stages) {
    for (const schedule of p.stages ?? [p.schedule!]) {
      if (
        schedule.tasks.length > definition.generationLimits.maxTasks ||
        schedule.horizon > definition.generationLimits.maxHorizon ||
        new Set(schedule.tasks.map((t) => t.id)).size !==
          schedule.tasks.length ||
        schedule.tasks.some(
          (t) =>
            t.duration < 1 ||
            t.release < 0 ||
            t.deadline > schedule.horizon ||
            t.after.some((id) => !schedule.tasks.some((t) => t.id === id)),
        )
      )
        throw new Error("HARNESS_FAILURE: invalid schedule");
    }
    if (
      p.schedule &&
      Boolean(scheduleSolution(p.schedule)) ===
        f.parameters.intentionallyImpossible
    )
      throw new Error("HARNESS_FAILURE: schedule has unintended solvability");
  }
  if (
    p.plan &&
    Boolean(shortestPlan(p.plan)) === f.parameters.intentionallyImpossible
  )
    throw new Error("HARNESS_FAILURE: plan has unintended solvability");
  if (p.records) {
    if (p.records.records.length > definition.generationLimits.maxRecords + 64)
      throw new Error("HARNESS_FAILURE: record ceiling");
    const keys = p.records.records.map((r) => r.key + "@" + r.revision);
    if (
      new Set(keys).size !== keys.length ||
      new Set(p.records.records.map((r) => r.id)).size !== keys.length
    )
      throw new Error("HARNESS_FAILURE: ambiguous record revisions");
  }
}
export function validateReferenceInventory() {
  validateCaseDefinitions(referenceCases);
  for (const c of referenceCases) validateFixture(generateFixture(c.id));
  return {
    cases: referenceCases.length,
    categories: definition.categories.length,
    difficulties: definition.difficulties.length,
  };
}

export function reproduceFixture(f: Fixture) {
  const base = generateFixture(f.caseId, f.variant);
  const expected = f.problem.records
    ? addDistractors(base, f.materialization!.distractorRecords)
    : base;
  if (JSON.stringify(expected) !== JSON.stringify(f))
    throw new Error(
      "HARNESS_FAILURE: fixture cannot be reproduced from its recorded seed and parameters: " +
        f.id,
    );
  return expected;
}
