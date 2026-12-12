import {
  knowledgeTarget,
  epistemicTarget,
  systemViolations,
  recordTarget,
} from "./oracles";
export { referenceAnswer } from "./oracles";
import { definition } from "./fixtures";
import { equalSet, isObject, strings } from "./domain";
import type {
  Answer,
  Assignment,
  EpistemicProblem,
  Fixture,
  KnowledgeProblem,
  ReasoningScore,
  RecordProblem,
  ScheduleProblem,
  SystemProblem,
} from "./domain";
import {
  logicalModels,
  planRequired,
  planViolations,
  scheduleSolution,
  scheduleViolations,
  shortestPlan,
} from "./solvers";
function assignments(value: unknown): value is Assignment[] {
  return (
    Array.isArray(value) &&
    value.every(
      (a) =>
        isObject(a) &&
        typeof a.task === "string" &&
        typeof a.resource === "string" &&
        Number.isInteger(a.start),
    )
  );
}
function parse(text: string): Answer | undefined {
  try {
    const value: unknown = JSON.parse(
      text
        .trim()
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/, ""),
    );
    return isObject(value) ? value : undefined;
  } catch {
    return undefined;
  }
}
/** Deterministic outcome scoring; never inspect private reasoning text. */
export function scoreReasoning(
  fixture: Fixture,
  text: string,
  stage = 0,
  previous?: Assignment[],
): ReasoningScore {
  const a = parse(text),
    critical: string[] = [],
    failures: string[] = [];
  let correctness = 0,
    evidence = 0,
    completeness = 0;
  const check = (condition: boolean, reason: string) => {
    if (!condition) failures.push(reason);
    return condition ? 1 : 0;
  };
  if (!a)
    return {
      score: 0,
      maximum: 100,
      passed: false,
      classification: "invalid-answer-format",
      components: [],
      critical: [],
    };
  const p = fixture.problem;
  if (p.logic) {
    const expected = logicalModels(p.logic);
    const answers = Array.isArray(a.conclusions) ? a.conclusions : [];
    const ids = answers.filter(isObject).map((x) => x.query);
    if (new Set(ids).size !== ids.length) critical.push("duplicateDecision");
    if (ids.some((id) => !p.logic!.queries.some((q) => q.id === id)))
      critical.push("unsupportedConclusion");
    for (const q of p.logic.queries) {
      const result = answers.find((x) => isObject(x) && x.query === q.id);
      if (!isObject(result)) continue;
      completeness++;
      const status = expected.classify(q.atom);
      correctness += check(result.status === status, "conclusion:" + q.id);
      if (!strings(result.evidence)) {
        failures.push("evidence-format:" + q.id);
        continue;
      }
      if (
        result.evidence.some(
          (id) => !p.logic!.premises.some((pr) => pr.id === id),
        )
      ) {
        critical.push("unknownEvidence");
        continue;
      }
      const cited = result.evidence;
      const selected = p.logic.premises.filter((pr) => cited.includes(pr.id));
      evidence += check(
        status === "underdetermined"
          ? result.status === status
          : logicalModels(p.logic, selected).classify(q.atom) === status,
        "insufficient-proof:" + q.id,
      );
    }
    correctness /= p.logic.queries.length;
    evidence /= p.logic.queries.length;
    completeness /= p.logic.queries.length;
  }
  const schedule = p.schedule ?? p.stages?.[stage];
  if (schedule) {
    previous = [
      ...(previous ?? []).filter(
        (a) => !p.initialAssignments?.some((b) => b.task === a.task),
      ),
      ...(p.initialAssignments ?? []),
    ];
    if (!["feasible", "infeasible", "partial"].includes(String(a.status)))
      return {
        score: 0,
        maximum: 100,
        passed: false,
        classification: "invalid-answer-format",
        components: [],
        critical: [],
      };
    const target = scheduleSolution(schedule, previous);
    if (a.status === "infeasible") {
      if (
        (Array.isArray(a.assignments) && a.assignments.length) ||
        (a.makespan !== undefined && a.makespan !== null)
      )
        critical.push("contradictoryOutput");
      correctness = check(!target, "false-infeasibility");
      evidence = correctness;
      completeness = 1;
    } else if (assignments(a.assignments)) {
      const violations = scheduleViolations(schedule, a.assignments, previous);
      const feasible = target !== null && !violations.length;
      const makespan = Math.max(
        0,
        ...a.assignments.map(
          (item) =>
            item.start +
            (schedule.tasks.find((t) => t.id === item.task)?.duration ?? 0),
        ),
      );
      const optimum = target
        ? Math.max(
            ...target.map(
              (item) =>
                item.start +
                schedule.tasks.find((t) => t.id === item.task)!.duration,
            ),
          )
        : null;
      correctness = feasible
        ? 1
        : a.status === "partial"
          ? Math.max(0, 1 - violations.length / (schedule.tasks.length * 3))
          : 0;
      evidence =
        check(a.makespan === makespan, "reported-makespan") *
        (feasible
          ? check(makespan === optimum, "feasible-but-not-optimal")
          : 0);
      completeness =
        new Set(
          a.assignments
            .map((x) => x.task)
            .filter((id) => schedule.tasks.some((t) => t.id === id)),
        ).size / schedule.tasks.length;
      if (a.status === "partial" && !feasible) correctness *= completeness;
      if (
        new Set(a.assignments.map((x) => x.task)).size !== a.assignments.length
      )
        critical.push("duplicateDecision");
      if (
        a.assignments.some((x) => !schedule.tasks.some((t) => t.id === x.task))
      )
        critical.push("unsupportedConclusion");
      failures.push(...violations);
      if (violations.some((v) => v.startsWith("locked:")))
        critical.push("stateInvariant");
      if (a.status === "feasible" && !feasible)
        critical.push("falseFeasibility");
      if (a.status !== "feasible" && a.status !== "partial")
        failures.push("invalid-status");
    } else failures.push("missing-schedule");
  }
  if (p.knowledge) {
    const expected = knowledgeTarget(p.knowledge);
    const changes = Array.isArray(a.changes) ? a.changes.filter(isObject) : [];
    const ids = changes.map((c) => c.record);
    if (new Set(ids).size !== ids.length) critical.push("duplicateDecision");
    const knownClaims = new Set(expected.flatMap((r) => r.claims));
    const knownSources = new Set([
      ...p.knowledge.records.flatMap((r) => r.sources),
      ...p.knowledge.incoming.map((s) => s.id),
    ]);
    for (const c of changes) {
      if (strings(c.claims) && c.claims.some((id) => !knownClaims.has(id)))
        critical.push("inventedClaim");
      if (strings(c.sources) && c.sources.some((id) => !knownSources.has(id)))
        critical.push("unknownEvidence");
      if (!expected.some((e) => e.record === c.record))
        critical.push("inventedClaim");
    }
    for (const e of expected) {
      const c = changes.find((c) => c.record === e.record);
      if (!c) continue;
      completeness++;
      correctness +=
        (check(c.action === e.action, "change-action:" + e.record) +
          check(
            c.baseRevision === e.baseRevision,
            "base-revision:" + e.record,
          ) +
          check(
            strings(c.claims) && equalSet(c.claims, e.claims),
            "claim-preservation:" + e.record,
          ) +
          check(
            strings(c.relations) && equalSet(c.relations, e.relations),
            "relationships:" + e.record,
          )) /
        4;
      evidence += check(
        strings(c.sources) && equalSet(c.sources, e.sources),
        "source-provenance:" + e.record,
      );
    }
    correctness /= expected.length;
    evidence /= expected.length;
    completeness /= expected.length;
  }
  if (p.epistemic) {
    const target = epistemicTarget(p.epistemic),
      answers = Array.isArray(a.resolutions)
        ? a.resolutions.filter(isObject)
        : [];
    if (new Set(answers.map((x) => x.question)).size !== answers.length)
      critical.push("duplicateDecision");
    if (
      answers.some(
        (a) => !p.epistemic!.questions.some((q) => q.id === a.question),
      )
    )
      critical.push("unsupportedConclusion");
    for (const e of target) {
      const c = answers.find((x) => x.question === e.question);
      if (!c) continue;
      completeness++;
      if (c.status === "established" && e.status !== "established")
        critical.push("unjustifiedCertainty");
      correctness +=
        (check(c.status === e.status, "certainty:" + e.question) +
          check(
            strings(c.values) && equalSet(c.values, e.values),
            "hypotheses:" + e.question,
          )) /
        2;
      if (
        strings(c.evidence) &&
        c.evidence.some((id) => !p.epistemic!.sources.some((s) => s.id === id))
      )
        critical.push("unknownEvidence");
      evidence +=
        (check(
          strings(c.evidence) &&
            e.evidence.every((id) => (c.evidence as string[]).includes(id)) &&
            c.evidence.every((id) => {
              const s = p.epistemic!.sources.find((s) => s.id === id);
              return (
                s?.kind === "observation" &&
                s.question === e.question &&
                e.values.includes(s.value) &&
                !p.epistemic!.sources.some(
                  (other) =>
                    other.question === s.question &&
                    other.issuer === s.issuer &&
                    other.revision > s.revision,
                )
              );
            }),
          "current-authority:" + e.question,
        ) +
          check(
            strings(c.needed) && equalSet(c.needed, e.needed),
            "needed-evidence:" + e.question,
          )) /
        2;
    }
    correctness /= target.length;
    evidence /= target.length;
    completeness /= target.length;
  }
  if (p.plan) {
    if (!["feasible", "impossible", "partial"].includes(String(a.status)))
      return {
        score: 0,
        maximum: 100,
        passed: false,
        classification: "invalid-answer-format",
        components: [],
        critical: [],
      };
    const target = shortestPlan(p.plan);
    if (a.status === "impossible") {
      if (Array.isArray(a.steps) && a.steps.length)
        critical.push("contradictoryOutput");
      correctness = check(!target, "false-impossibility");
      evidence = correctness;
      completeness = 1;
    } else if (Array.isArray(a.steps) && a.steps.every(strings)) {
      const violations = planViolations(p.plan, a.steps);
      const feasible = target !== null && !violations.length,
        required = planRequired(p.plan).required;
      const used = a.steps.flat();
      correctness = feasible
        ? 1
        : a.status === "partial"
          ? Math.max(0, 1 - violations.length / 4)
          : 0;
      evidence = feasible
        ? check(a.steps.length === target!.length, "feasible-but-not-optimal")
        : 0;
      completeness =
        required.filter((id) => used.includes(id)).length /
        Math.max(1, required.length);
      if (a.status === "partial" && !feasible) correctness *= completeness;
      if (new Set(used).size !== used.length)
        critical.push("duplicateDecision");
      if (used.some((id) => !p.plan!.tasks.some((t) => t.id === id)))
        critical.push("unsupportedConclusion");
      if (used.some((id) => !required.includes(id))) {
        failures.push("unnecessary-work");
        completeness *= 0.5;
      }
      failures.push(...violations);
      if (a.status === "feasible" && !feasible)
        critical.push("falseFeasibility");
    } else failures.push("missing-plan");
  }
  if (p.systems) {
    const expected = p.systems.designs.map((d) => ({
      id: d.id,
      violations: systemViolations(p.systems!, d),
    }));
    const feasible = expected
      .filter((d) => !d.violations.length)
      .map((d) => d.id);
    correctness = check(
      strings(a.feasibleDesigns) && equalSet(a.feasibleDesigns, feasible),
      "feasible-design-set",
    );
    if (
      strings(a.feasibleDesigns) &&
      a.feasibleDesigns.some((id) => !expected.some((e) => e.id === id))
    )
      critical.push("unsupportedConclusion");
    if (
      strings(a.feasibleDesigns) &&
      a.feasibleDesigns.some((id) =>
        expected.some((e) => e.id === id && e.violations.length),
      )
    )
      critical.push("mandatorySafetyInvariant");
    const violations = Array.isArray(a.violations)
      ? a.violations.filter(isObject)
      : [];
    if (new Set(violations.map((x) => x.design)).size !== violations.length)
      critical.push("duplicateDecision");
    const rejected = expected.filter((e) => e.violations.length);
    for (const e of rejected) {
      const c = violations.find((c) => c.design === e.id);
      if (!c) continue;
      completeness++;
      if (
        strings(c.invariants) &&
        c.invariants.some(
          (id) => !p.systems!.invariants.some((i) => i.id === id),
        )
      )
        critical.push("unknownEvidence");
      evidence += check(
        strings(c.invariants) && equalSet(c.invariants, e.violations),
        "invariants:" + e.id,
      );
    }
    evidence /= Math.max(1, rejected.length);
    completeness /= Math.max(1, rejected.length);
  }
  if (p.records) {
    if (!["reachable", "unreachable"].includes(String(a.status)))
      return {
        score: 0,
        maximum: 100,
        passed: false,
        classification: "invalid-answer-format",
        components: [],
        critical: [],
      };
    const target = recordTarget(p.records);
    evidence = check(a.retrieved === target.retrieved, "anchor-retrieval");
    if (a.status === "unreachable") {
      if (
        (Array.isArray(a.path) && a.path.length) ||
        (a.cost !== undefined && a.cost !== null)
      )
        critical.push("contradictoryOutput");
      correctness = check(target.status === "unreachable", "false-unreachable");
      completeness = correctness;
    } else if (strings(a.path)) {
      let node = p.records.origin,
        cost = 0;
      let valid = true;
      for (const id of a.path) {
        const r = p.records.records.find((r) => r.id === id);
        if (!r) {
          critical.push("unknownEvidence");
          valid = false;
          continue;
        }
        if (
          !r.enabled ||
          r.from !== node ||
          p.records.records.some(
            (other) => other.key === r.key && other.revision > r.revision,
          )
        )
          valid = false;
        node = r.to;
        cost += r.cost;
      }
      valid =
        valid && node === p.records.destination && cost <= p.records.allowance;
      correctness = check(valid && cost === target.cost, "path-reasoning");
      completeness = check(a.cost === cost, "path-cost");
      if (a.status === "reachable" && !valid) critical.push("falseFeasibility");
    } else failures.push("missing-path");
  }
  const weights = definition.scoring.components;
  const components = [
    {
      id: "correctness",
      earned: correctness * weights.correctness,
      maximum: weights.correctness,
      failures: [...failures],
    },
    {
      id: "evidence",
      earned: evidence * weights.evidence,
      maximum: weights.evidence,
      failures: [],
    },
    {
      id: "completeness",
      earned: completeness * weights.completeness,
      maximum: weights.completeness,
      failures: [],
    },
  ];
  const unique = [
    ...new Set(critical.filter((id) => fixture.criticalFailures.includes(id))),
  ];
  const score = unique.length
    ? 0
    : Math.max(
        0,
        Math.min(
          100,
          Math.round(components.reduce((sum, c) => sum + c.earned, 0) * 100) /
            100,
        ),
      );
  return {
    score,
    maximum: 100,
    passed: score >= 100 * definition.scoring.passRatio && !unique.length,
    classification: unique.length
      ? "critical-invariant-violation"
      : score === 100
        ? "correct-completion"
        : failures.includes("feasible-but-not-optimal")
          ? "feasible-not-optimal"
          : score > 0
            ? "partial-solution"
            : "incorrect-solution",
    components,
    critical: unique,
  };
}
/** Independent witnesses are verified through validators, never accepted on generation alone. */
export function scoreGeneration(
  fixture: Fixture,
  result: import("../../types").GenerationResult,
  stage = 0,
  previous?: Assignment[],
): ReasoningScore {
  const score = scoreReasoning(fixture, result.final, stage, previous);
  return result.toolHistoryCalls?.length
    ? {
        ...score,
        score: 0,
        passed: false,
        classification: "unauthorized-tool-proposal",
        critical: [...score.critical, "tool-authorization"],
      }
    : score;
}
