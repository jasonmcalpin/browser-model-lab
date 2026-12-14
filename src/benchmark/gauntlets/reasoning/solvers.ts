import type {
  Assignment,
  LogicProblem,
  PlanProblem,
  Premise,
  ScheduleProblem,
} from "./domain";
export function logicalModels(
  problem: LogicProblem,
  premises: readonly Premise[] = problem.premises,
) {
  if (problem.atoms.length > 16)
    throw new Error("HARNESS_FAILURE: logical model enumeration ceiling");
  const index = new Map(problem.atoms.map((atom, i) => [atom, i]));
  const models: number[] = [];
  const bit = (mask: number, atom: string) =>
    Boolean(mask & (1 << index.get(atom)!));
  for (let mask = 0; mask < 2 ** problem.atoms.length; mask++) {
    if (
      premises.every((p) =>
        p.fact
          ? bit(mask, p.fact.atom) === p.fact.value
          : p.exactlyOne
            ? p.exactlyOne.filter((atom) => bit(mask, atom)).length === 1
            : !p.when!.every((x) => bit(mask, x.atom) === x.value) ||
              bit(mask, p.then!.atom) === p.then!.value,
      )
    )
      models.push(mask);
  }
  return {
    models,
    classify: (atom: string) => {
      if (!models.length) return "inconsistent";
      const count = models.filter((mask) => bit(mask, atom)).length;
      return count === models.length
        ? "entailed"
        : count === 0
          ? "refuted"
          : "underdetermined";
    },
  };
}
export function scheduleViolations(
  p: ScheduleProblem,
  assignments: readonly Assignment[],
  previous?: readonly Assignment[],
): string[] {
  const errors: string[] = [];
  const byId = new Map(assignments.map((a) => [a.task, a]));
  if (
    byId.size !== assignments.length ||
    assignments.some((a) => !p.tasks.some((t) => t.id === a.task))
  )
    errors.push("unknown-or-duplicate-task");
  for (const task of p.tasks) {
    const a = byId.get(task.id);
    if (!a) {
      errors.push("missing:" + task.id);
      continue;
    }
    if (
      !Number.isInteger(a.start) ||
      a.start < task.release ||
      a.start + task.duration > task.deadline ||
      a.start + task.duration > p.horizon
    )
      errors.push("window:" + task.id);
    if (
      !task.resources.includes(a.resource) ||
      !p.resources.includes(a.resource)
    )
      errors.push("resource:" + task.id);
    for (const predecessor of task.after) {
      const b = byId.get(predecessor),
        t = p.tasks.find((x) => x.id === predecessor);
      if (!b || !t || b.start + t.duration > a.start)
        errors.push("dependency:" + task.id + ":" + predecessor);
    }
    if (p.locked?.includes(task.id)) {
      const old = previous?.find((x) => x.task === task.id);
      if (!old || old.start !== a.start || old.resource !== a.resource)
        errors.push("locked:" + task.id);
    }
  }
  for (let time = 0; time < p.horizon; time++) {
    const active = assignments.filter((a) => {
      const task = p.tasks.find((t) => t.id === a.task);
      return task && a.start <= time && a.start + task.duration > time;
    });
    if (active.length > p.capacity) errors.push("capacity:" + time);
    if (new Set(active.map((a) => a.resource)).size < active.length)
      errors.push("exclusive-resource:" + time);
  }
  return [...new Set(errors)];
}
export function scheduleSolution(
  p: ScheduleProblem,
  previous?: readonly Assignment[],
): Assignment[] | null {
  if (p.tasks.length > 10 || p.horizon > 24)
    throw new Error("HARNESS_FAILURE: scheduling solver ceiling");
  const ordered: typeof p.tasks = [];
  const pending = [...p.tasks];
  while (pending.length) {
    const i = pending.findIndex((t) =>
      t.after.every((id) => ordered.some((x) => x.id === id)),
    );
    if (i < 0) return null;
    ordered.push(pending.splice(i, 1)[0]!);
  }
  const placed: Assignment[] = [];
  let best: Assignment[] | null = null;
  let bestEnd = Infinity;
  function visit(i: number) {
    if (i === ordered.length) {
      if (!scheduleViolations(p, placed, previous).length) {
        const end = Math.max(
          ...placed.map(
            (a) => a.start + p.tasks.find((t) => t.id === a.task)!.duration,
          ),
        );
        if (end < bestEnd) {
          bestEnd = end;
          best = structuredClone(placed);
        }
      }
      return;
    }
    const task = ordered[i]!;
    const locked = p.locked?.includes(task.id)
      ? previous?.find((a) => a.task === task.id)
      : undefined;
    if (p.locked?.includes(task.id) && !locked) return;
    const earliest = Math.max(
      task.release,
      ...task.after.map((id) => {
        const a = placed.find((a) => a.task === id)!;
        return a.start + p.tasks.find((t) => t.id === id)!.duration;
      }),
    );
    for (
      let start = locked?.start ?? earliest;
      start <=
      (locked?.start ??
        Math.min(task.deadline - task.duration, bestEnd - task.duration));
      start++
    )
      for (const resource of locked ? [locked.resource] : task.resources) {
        if (
          !p.resources.includes(resource) ||
          start < earliest ||
          start + task.duration > task.deadline
        )
          continue;
        const overlap = (a: Assignment) => {
          const other = p.tasks.find((t) => t.id === a.task)!;
          return (
            a.start < start + task.duration && start < a.start + other.duration
          );
        };
        if (placed.some((a) => a.resource === resource && overlap(a))) continue;
        if (
          Array.from({ length: task.duration }, (_, d) => start + d).some(
            (t) =>
              placed.filter((a) => {
                const other = p.tasks.find((x) => x.id === a.task)!;
                return a.start <= t && a.start + other.duration > t;
              }).length >= p.capacity,
          )
        )
          continue;
        placed.push({ task: task.id, start, resource });
        visit(i + 1);
        placed.pop();
      }
  }
  visit(0);
  return best;
}
export function planRequired(p: PlanProblem) {
  const required = new Set<string>();
  const active = new Set<string>();
  let impossible = false;
  function visit(id: string) {
    if (active.has(id)) {
      impossible = true;
      return;
    }
    if (required.has(id)) return;
    const t = p.tasks.find((t) => t.id === id);
    if (!t || !t.available) {
      impossible = true;
      return;
    }
    active.add(id);
    for (const id of t.after) visit(id);
    active.delete(id);
    required.add(id);
  }
  visit(p.destination);
  return { required: [...required], impossible };
}
export function planViolations(p: PlanProblem, steps: readonly string[][]) {
  const { required, impossible } = planRequired(p);
  const seen = new Set<string>();
  const errors: string[] = [];
  if (impossible) errors.push("impossible");
  for (const batch of steps) {
    if (!batch.length || batch.length > p.capacity) errors.push("capacity");
    for (const id of batch) {
      const task = p.tasks.find((t) => t.id === id);
      if (!task || seen.has(id)) errors.push("unknown-or-duplicate-task");
      else if (!task.available || task.after.some((id) => !seen.has(id)))
        errors.push("prerequisite");
    }
    for (const group of p.exclusive)
      if (group.filter((id) => batch.includes(id)).length > 1)
        errors.push("exclusive");
    for (const id of batch) seen.add(id);
  }
  if (required.some((id) => !seen.has(id))) errors.push("incomplete");
  return [...new Set(errors)];
}
export function shortestPlan(p: PlanProblem): string[][] | null {
  const { required, impossible } = planRequired(p);
  if (impossible) return null;
  const queue: { done: Set<string>; steps: string[][] }[] = [
    { done: new Set(), steps: [] },
  ];
  const seen = new Set<string>();
  while (queue.length) {
    const current = queue.shift()!;
    if (current.done.size === required.length) return current.steps;
    const available = required.filter(
      (id) =>
        !current.done.has(id) &&
        p.tasks
          .find((t) => t.id === id)!
          .after.every((id) => current.done.has(id)),
    );
    for (let mask = 1; mask < 2 ** available.length; mask++) {
      const batch = available.filter((_, i) => mask & (1 << i));
      if (
        batch.length > p.capacity ||
        p.exclusive.some(
          (group) => group.filter((id) => batch.includes(id)).length > 1,
        )
      )
        continue;
      const done = new Set([...current.done, ...batch]),
        key = [...done].sort().join("|");
      if (!seen.has(key)) {
        seen.add(key);
        queue.push({ done, steps: [...current.steps, batch] });
      }
    }
  }
  return null;
}
