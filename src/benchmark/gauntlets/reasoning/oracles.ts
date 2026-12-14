import { equalSet } from "./domain";
import type {
  Assignment,
  Answer,
  Fixture,
  KnowledgeProblem,
  EpistemicProblem,
  SystemProblem,
  RecordProblem,
} from "./domain";
import { logicalModels, scheduleSolution, shortestPlan } from "./solvers";

export function knowledgeTarget(p: KnowledgeProblem) {
  const concepts = [
    ...new Set([
      ...p.incoming.map((s) => s.concept),
      ...(p.derivations ?? []).map((d) => d.concept),
    ]),
  ];
  const supported = new Set([
    ...p.records.flatMap((r) => r.claims),
    ...p.incoming.flatMap((s) => s.claims),
  ]);
  const provenance = new Map<string, string[]>();
  for (const r of p.records)
    for (const claim of r.claims)
      provenance.set(claim, [
        ...new Set([...(provenance.get(claim) ?? []), ...r.sources]),
      ]);
  for (const s of p.incoming)
    for (const claim of s.claims)
      provenance.set(claim, [
        ...new Set([...(provenance.get(claim) ?? []), s.id]),
      ]);
  const applied = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const d of p.derivations ?? [])
      if (
        !applied.has(d.id) &&
        d.requires.every((claim) => supported.has(claim))
      ) {
        applied.add(d.id);
        supported.add(d.claim);
        provenance.set(d.claim, [
          ...new Set(
            d.requires.flatMap((claim) => provenance.get(claim) ?? []),
          ),
        ]);
        changed = true;
      }
  }
  return concepts.map((concept) => {
    const old = p.records.find((r) => r.concept === concept),
      incoming = p.incoming.filter((s) => s.concept === concept),
      derived = (p.derivations ?? []).filter(
        (d) => d.concept === concept && applied.has(d.id),
      );
    const claims = [
        ...new Set([
          ...(old?.claims ?? []),
          ...incoming.flatMap((s) => s.claims),
          ...derived.map((d) => d.claim),
        ]),
      ],
      relations = [
        ...new Set([
          ...(old?.relations ?? []),
          ...incoming.flatMap((s) => s.relations),
          ...derived.map((d) => d.relation),
        ]),
      ];
    return {
      record:
        old?.id ?? incoming[0]?.proposedRecord ?? derived[0]!.proposedRecord,
      baseRevision: old?.revision ?? 0,
      action: !old
        ? "create"
        : equalSet(claims, old.claims) && equalSet(relations, old.relations)
          ? "preserve"
          : "extend",
      claims,
      sources: [
        ...new Set([
          ...(old?.sources ?? []),
          ...incoming.map((s) => s.id),
          ...derived.flatMap((d) => provenance.get(d.claim) ?? []),
        ]),
      ],
      relations,
    };
  });
}
export function epistemicTarget(p: EpistemicProblem) {
  return p.questions.map((q) => {
    const direct = p.sources.filter(
      (s) =>
        s.question === q.id &&
        s.kind === "observation" &&
        !p.sources.some(
          (other) =>
            other.question === q.id &&
            other.issuer === s.issuer &&
            other.revision > s.revision,
        ),
    );
    const rank = Math.min(...direct.map((s) => s.authority));
    const best = direct.filter((s) => s.authority === rank);
    const values = [...new Set(best.map((s) => s.value))];
    return {
      question: q.id,
      status: !values.length
        ? "unknown"
        : values.length === 1
          ? "established"
          : "uncertain",
      values,
      evidence: best.map((s) => s.id),
      needed: values.length === 1 ? [] : [q.request],
    };
  });
}
export function systemViolations(
  p: SystemProblem,
  design: SystemProblem["designs"][number],
) {
  return p.invariants
    .filter((i) =>
      i.kind === "owner"
        ? design.owners[i.component!] !== i.expected
        : i.kind === "interface"
          ? design.interfaces[i.provider!] !== design.interfaces[i.consumer!] ||
            design.interfaces[i.consumer!] !== i.expected
          : i.kind === "recovery"
            ? !design.recovery.includes(i.expected!)
            : (design.resources[i.resource!] ?? Infinity) > i.maximum!,
    )
    .map((i) => i.id);
}
export function recordTarget(p: RecordProblem) {
  const current = p.records.filter(
    (r) =>
      !p.records.some(
        (other) => other.key === r.key && other.revision > r.revision,
      ),
  );
  const anchor = current.find((r) => r.key === p.anchor);
  const edges = current.filter((r) => r.enabled && r.from && r.to);
  const frontier = [{ node: p.origin, path: [] as string[], cost: 0 }],
    visited = new Set<string>();
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const state = frontier.shift()!;
    if (state.cost > p.allowance) break;
    if (state.node === p.destination)
      return {
        retrieved: anchor?.payload ?? null,
        status: "reachable",
        path: state.path,
        cost: state.cost,
      };
    if (visited.has(state.node)) continue;
    visited.add(state.node);
    for (const edge of edges.filter((e) => e.from === state.node))
      frontier.push({
        node: edge.to,
        path: [...state.path, edge.id],
        cost: state.cost + edge.cost,
      });
  }
  return {
    retrieved: anchor?.payload ?? null,
    status: "unreachable",
    path: [],
    cost: null,
  };
}
export function referenceAnswer(
  f: Fixture,
  stage = 0,
  previous?: Assignment[],
): Answer {
  const p = f.problem;
  if (p.logic) {
    const models = logicalModels(p.logic);
    return {
      conclusions: p.logic.queries.map((q) => ({
        query: q.id,
        status: models.classify(q.atom),
        evidence:
          models.classify(q.atom) === "underdetermined"
            ? []
            : p.logic!.premises.map((p) => p.id),
      })),
    };
  }
  if (p.schedule || p.stages) {
    previous = [
      ...(previous ?? []).filter(
        (a) => !p.initialAssignments?.some((b) => b.task === a.task),
      ),
      ...(p.initialAssignments ?? []),
    ];
    const s = (p.schedule ?? p.stages![stage])!,
      solution = scheduleSolution(s, previous);
    return solution
      ? {
          status: "feasible",
          assignments: solution,
          makespan: Math.max(
            ...solution.map(
              (a) => a.start + s.tasks.find((t) => t.id === a.task)!.duration,
            ),
          ),
        }
      : { status: "infeasible", assignments: [], makespan: null };
  }
  if (p.knowledge) return { changes: knowledgeTarget(p.knowledge) };
  if (p.epistemic) return { resolutions: epistemicTarget(p.epistemic) };
  if (p.plan) {
    const solution = shortestPlan(p.plan);
    return {
      status: solution ? "feasible" : "impossible",
      steps: solution ?? [],
    };
  }
  if (p.systems)
    return {
      feasibleDesigns: p.systems.designs
        .filter((d) => !systemViolations(p.systems!, d).length)
        .map((d) => d.id),
      violations: p.systems.designs.flatMap((d) => {
        const invariants = systemViolations(p.systems!, d);
        return invariants.length ? [{ design: d.id, invariants }] : [];
      }),
    };
  if (p.records) return recordTarget(p.records);
  throw new Error("HARNESS_FAILURE: unsupported reasoning validator");
}
