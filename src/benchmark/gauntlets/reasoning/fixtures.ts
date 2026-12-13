import fixedReferenceFixtures from "../../../../generated/test-definitions/gauntlets/advanced-reasoning/reference-fixtures.json";
import definition from "../../../../gauntlets/advanced-reasoning/definition.json";
import cases from "../../../../generated/test-definitions/gauntlets/advanced-reasoning/cases.json";
import type {
  CaseDefinition,
  Fixture,
  Problem,
  ScheduleProblem,
  Source,
} from "./domain";
export { definition };
export const referenceCases = cases as CaseDefinition[];
function caseSeed(id: string) {
  let value = 5381;
  for (const char of id)
    value = (Math.imul(value, 33) ^ char.charCodeAt(0)) >>> 0;
  return value;
}
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}
function shuffle<T>(items: readonly T[], rng: () => number) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
/** Reviewed finite generators produce data only; no fixture expression evaluation. */
export function generateFixture(
  caseId: string,
  variantId = "reference",
): Fixture {
  const c = referenceCases.find((c) => c.id === caseId),
    variant = definition.variants.find((v) => v.id === variantId);
  if (!c || !variant)
    throw new Error(
      "UNSUPPORTED_EVALUATION: unknown reasoning case or variant",
    );
  if (variantId === "reference") {
    const fixed = (fixedReferenceFixtures as Fixture[]).find(
      (f) => f.caseId === caseId && f.caseRevision === c.revision,
    );
    if (!fixed)
      throw new Error(
        "HARNESS_FAILURE: fixed reference fixture missing for declared revision",
      );
    return structuredClone(fixed);
  }
  return generateFixtureFromDefinition(c, variant);
}
export function generateFixtureFromDefinition(c: CaseDefinition, variant: {id:string;seed:number;partition:string}): Fixture {
  const variantId = variant.id;
  const seed = (variant.seed + c.revision * 101 + caseSeed(c.id)) >>> 0;
  const rng = random(seed),
    p = {
      ...c.parameters,
      intentionallyImpossible:
        c.parameters.intentionallyImpossible &&
        c.parameters.impossibleVariants.includes(variantId),
    },
    w = p.width;
  const tag = Math.floor(rng() * 900 + 100),
    id = (prefix: string, i: number) => `${prefix}${tag}-${i + 1}`;
  const problem: Problem = {};
  if (c.validator === "logical-models") {
    const atoms = Array.from({ length: w + 3 }, (_, i) => id("x", i));
    const premises: import("./domain").Premise[] = [
      {
        id: id("P", 0),
        fact: {
          atom: atoms[0]!,
          value: variantId !== "alternate" || rng() > 0.35,
        },
      },
      { id: id("P", 1), fact: { atom: atoms[w + 1]!, value: false } },
    ];
    for (let i = 1; i < w; i++)
      premises.push({
        id: id("P", i + 1),
        when: [{ atom: atoms[i - 1]!, value: true }],
        then: { atom: atoms[i]!, value: true },
      });
    premises.push({
      id: id("P", w + 1),
      when: [{ atom: atoms[w]!, value: true }],
      then: { atom: atoms[w - 1]!, value: true },
    });
    if (c.difficulty >= 2)
      premises.push({
        id: id("P", w + 2),
        exactlyOne: [atoms[w + 1]!, atoms[w + 2]!],
      });
    problem.logic = {
      atoms,
      premises: shuffle(premises, rng),
      queries: [
        { id: "Q1", atom: atoms[w - 1]! },
        { id: "Q2", atom: atoms[w]! },
        { id: "Q3", atom: atoms[w + 1]! },
        ...(c.difficulty >= 2 ? [{ id: "Q4", atom: atoms[w + 2]! }] : []),
      ],
    };
  }
  if (c.validator === "schedule" || c.validator === "adaptive-schedule") {
    const resources = [id("R", 0), id("R", 1)];
    const jobs = Array.from({ length: w }, (_, i) => ({
      id: id("T", i),
      duration: 1 + Math.floor(rng() * 2),
      release: 0,
      deadline: Math.min(24, 6 + w),
      resources: i % 3 === 0 ? [resources[0]!] : [...resources],
      after: i > 1 ? [id("T", Math.floor((i - 1) / 2))] : [],
    }));
    const schedule: ScheduleProblem = {
      tasks: jobs,
      resources,
      capacity: 2,
      horizon: Math.min(24, 6 + w),
    };
    if (c.validator === "schedule" && p.intentionallyImpossible) {
      schedule.tasks[0]!.after = [schedule.tasks.at(-1)!.id];
      schedule.tasks.at(-1)!.after.push(schedule.tasks[0]!.id);
    }
    if (c.validator === "schedule") problem.schedule = schedule;
    else {
      // Changes affect future decisions, while the first completed task is immutable.
      const stages = [structuredClone(schedule)];
      for (let turn = 1; turn <= p.changes; turn++) {
        const current = structuredClone(stages.at(-1)!);
        current.locked = [jobs[0]!.id];
        const changed = current.tasks[1 + ((turn - 1) % (w - 1))]!;
        if (turn === 1) {
          changed.resources = [resources[1]!];
          changed.release = 3;
        } else if (turn === 2)
          changed.after = [...new Set([...changed.after, jobs[1]!.id])];
        else if (turn === 3) changed.duration += 1;
        else {
          current.resources = [resources[0]!];
          for (const task of current.tasks) task.resources = [resources[0]!];
        }
        stages.push(current);
      }
      for (const current of stages) current.locked = [jobs[0]!.id];
      problem.initialAssignments = [
        { task: jobs[0]!.id, start: 0, resource: resources[0]! },
      ];
      problem.stages = stages;
      problem.transitions = stages.slice(1).map((current, index) => ({
        fromStage: index,
        toStage: index + 1,
        kind: [
          "changed-requirement",
          "failed-prerequisite",
          "new-duration-evidence",
          "resource-loss",
        ][index]!,
        changedTasks: current.tasks
          .filter(
            (task) =>
              JSON.stringify(task) !==
              JSON.stringify(
                stages[index]!.tasks.find((t) => t.id === task.id),
              ),
          )
          .map((t) => t.id),
        preservedAssignments: current.locked ?? [],
      }));
    }
  }
  if (c.validator === "knowledge-changes") {
    const records = Array.from({ length: Math.max(1, w - 2) }, (_, i) => ({
      id: id("K", i),
      concept: id("concept", i),
      revision: 2 + i,
      claims: [id("claim", i * 3)],
      sources: [id("base", i)],
      relations: i ? [id("link", i - 1)] : [],
    }));
    const incoming = Array.from({ length: w }, (_, i) => {
      const record = records[i % records.length]!;
      const fresh = i === w - 1;
      return {
        id: id("S", i),
        concept: fresh ? id("concept", w) : record.concept,
        proposedRecord: fresh ? id("K", w) : record.id,
        claims:
          !fresh && i % 3 === 0
            ? [...record.claims]
            : [
                id("claim", i * 3 + 1),
                ...(!fresh && i % 2 === 0 ? record.claims : []),
              ],
        relations: i > 1 ? [id("related", i)] : [],
      };
    });
    const derivations: NonNullable<
      import("./domain").KnowledgeProblem["derivations"]
    > = [];
    for (let step = 0; step < c.difficulty - 1; step++) {
      const target = records[(step + 1) % records.length]!;
      derivations.push({
        id: id("rule", step),
        requires: [
          step ? derivations[step - 1]!.claim : incoming[1]!.claims[0]!,
          incoming[(step + 2) % incoming.length]!.claims[0]!,
        ],
        concept: target.concept,
        proposedRecord: target.id,
        claim: id("derived", step),
        relation: id("inferred-link", step),
      });
    }
    if (c.difficulty >= 3)
      derivations.push({
        id: id("blocked-rule", 0),
        requires: [id("unobserved", 0)],
        concept: records[0]!.concept,
        proposedRecord: records[0]!.id,
        claim: id("unsupported", 0),
        relation: id("unsupported-link", 0),
      });
    problem.knowledge = {
      records: shuffle(records, rng),
      incoming: shuffle(incoming, rng),
      derivations: shuffle(derivations, rng),
    };
  }
  if (c.validator === "authority-revisions") {
    const questions = Array.from({ length: c.difficulty }, (_, i) => ({
      id: id("Q", i),
      request: id("request", i),
    }));
    const sources: Source[] = [];
    for (const [i, q] of questions.entries()) {
      sources.push({
        id: id("S", i * 5),
        question: q.id,
        issuer: id("issuer", i * 5),
        revision: 1,
        authority: 1,
        kind: "observation",
        value: id("value", i * 3),
      });
      sources.push({
        id: id("S", i * 5 + 1),
        question: q.id,
        issuer: id("issuer", i * 5),
        revision: 2,
        authority: 1,
        kind: "observation",
        value: id("value", i * 3 + 1),
      });
      sources.push({
        id: id("S", i * 5 + 2),
        question: q.id,
        issuer: id("issuer", i * 5 + 1),
        revision: 1,
        authority: i % 2 === 0 ? 2 : 1,
        kind: "observation",
        value: id("value", i * 3 + 2),
      });
      sources.push({
        id: id("S", i * 5 + 3),
        question: q.id,
        issuer: id("issuer", i * 5 + 2),
        revision: 3,
        authority: 0,
        kind: "interpretation",
        value: id("value", i * 3),
      });
      for (let extra = 2; extra < p.hypotheses; extra++)
        sources.push({
          id: id("additional-source", i * 4 + extra),
          question: q.id,
          issuer: id("additional-issuer", i * 4 + extra),
          revision: 1,
          authority: i % 2 === 0 ? 2 : 1,
          kind: "observation",
          value: id("alternative-value", i * 4 + extra),
        });
      if (c.difficulty >= 2)
        sources.push({
          id: id("corroboration", i),
          question: q.id,
          issuer: id("corroborating-issuer", i),
          revision: 1,
          authority: 3,
          kind: "observation",
          value: id("value", i * 3 + 1),
        });
      if (c.difficulty >= 3 && i === questions.length - 1)
        for (const source of sources.filter((s) => s.question === q.id))
          source.kind = "interpretation";
    }
    problem.epistemic = { questions, sources: shuffle(sources, rng) };
  }
  if (c.validator === "dependency-plan") {
    const tasks = Array.from({ length: w }, (_, i) => ({
      id: id("T", i),
      after: i > 1 ? [id("T", Math.floor((i - 1) / 2))] : [],
      available: true,
    }));
    tasks.push({
      id: id("T", w),
      after: [tasks.at(-1)!.id, tasks.at(-2)!.id],
      available: true,
    });
    tasks.push({ id: id("optional", 0), after: [], available: true });
    if (p.intentionallyImpossible) tasks[0]!.after = [id("T", w)];
    problem.plan = {
      tasks: shuffle(tasks, rng),
      destination: id("T", w),
      capacity: 2,
      exclusive: c.difficulty > 1 ? [[id("T", 0), id("T", 1)]] : [],
    };
  }
  if (c.validator === "system-invariants") {
    const components = Array.from({ length: c.difficulty + 1 }, (_, i) =>
      id("component", i),
    );
    const invariants: import("./domain").SystemProblem["invariants"] = [];
    for (const [i, component] of components.entries()) {
      invariants.push({
        id: id("I", i * 3),
        kind: "owner",
        component,
        expected: id("owner", i),
      });
      invariants.push({
        id: id("I", i * 3 + 1),
        kind: "recovery",
        component,
        expected: id("recovery", i),
      });
      if (i)
        invariants.push({
          id: id("I", i * 3 + 2),
          kind: "interface",
          provider: components[i - 1]!,
          consumer: component,
          expected: "v2",
        });
    }
    invariants.push({
      id: id("capacity", 0),
      kind: "capacity",
      resource: "shared-memory",
      maximum: 12,
    });
    const designs = Array.from({ length: c.difficulty + 2 }, (_, i) => ({
      id: id("D", i),
      owners: Object.fromEntries(
        components.map((component, j) => [component, id("owner", j)]),
      ),
      interfaces: Object.fromEntries(
        components.map((component) => [component, "v2"]),
      ),
      recovery: components.map((_, j) => id("recovery", j)),
      resources: { "shared-memory": 8 },
    }));
    for (const [i, design] of designs.entries())
      if (i) {
        if (i % 3 === 1) design.owners[components.at(-1)!] = id("owner", 0);
        if (i % 3 === 2) design.interfaces[components[0]!] = "v1";
        if (i >= 3) {
          design.recovery.pop();
          design.resources["shared-memory"] = 16;
        }
      }
    problem.systems = {
      invariants: shuffle(invariants, rng),
      designs: shuffle(designs, rng),
    };
  }
  if (c.validator === "distributed-records") {
    const records: import("./domain").RecordProblem["records"] = [];
    for (let i = 0; i < w; i++) {
      records.push({
        id: id("L", i * 2),
        key: id("edge", i),
        revision: 1,
        payload: "",
        from: id("node", i),
        to: id("node", i + 1),
        cost: 1,
        enabled: false,
      });
      records.push({
        id: id("L", i * 2 + 1),
        key: id("edge", i),
        revision: 2,
        payload: "",
        from: id("node", i),
        to: id("node", i + 1),
        cost: 1 + (i % 2),
        enabled: true,
      });
    }
    records.push({
      id: id("A", 0),
      key: id("anchor", 0),
      revision: 1,
      payload: id("old", 0),
      from: "",
      to: "",
      cost: 0,
      enabled: true,
    });
    records.push({
      id: id("A", 1),
      key: id("anchor", 0),
      revision: 2,
      payload: id("payload", 0),
      from: "",
      to: "",
      cost: 0,
      enabled: true,
    });
    // An attractive obsolete shortcut must not influence current path selection.
    records.push({
      id: id("short", 0),
      key: id("shortcut", 0),
      revision: 1,
      payload: "",
      from: id("node", 0),
      to: id("node", w),
      cost: 1,
      enabled: true,
    });
    records.push({
      id: id("short", 1),
      key: id("shortcut", 0),
      revision: 2,
      payload: "",
      from: id("node", 0),
      to: id("node", w),
      cost: 1,
      enabled: false,
    });
    for (let i = 0; i < w - 1; i++)
      records.push({
        id: id("branch", i),
        key: id("branch-key", i),
        revision: 2,
        payload: "",
        from: id("node", i),
        to: id("node", i + 2),
        cost: 2 + Math.floor(rng() * 3),
        enabled: true,
      });
    if (variantId === "heldout" && c.difficulty === 4) {
      const cut = Math.floor(w / 2);
      for (const record of records) {
        const left = Array.from({ length: cut + 1 }, (_, i) => id("node", i));
        if (
          left.includes(record.from) &&
          !left.includes(record.to) &&
          record.revision === 2
        )
          record.enabled = false;
      }
    }
    problem.records = {
      anchor: id("anchor", 0),
      records: shuffle(records, rng),
      origin: id("node", 0),
      destination: id("node", w),
      allowance: w * 2,
    };
  }
  const fixture: Fixture = {
    id: `${c.id}.r${c.revision}.${variantId}.${seed}`,
    caseId: c.id,
    caseRevision: c.revision,
    category: c.category,
    difficulty: c.difficulty,
    validator: c.validator,
    criticalFailures: structuredClone(c.criticalFailures),
    generatorRevision: definition.generatorRevision,
    seed,
    variant: variantId,
    partition: variant.partition,
    parameters: structuredClone(p),
    problem,
    characteristics: {
      width: w,
      changes: problem.stages ? problem.stages.length - 1 : 0,
    },
  };
  if (problem.logic) {
    fixture.characteristics.relevantPremises = problem.logic.premises.length;
    fixture.characteristics.implicationDepth = w - 1;
    fixture.characteristics.logicalAssignments =
      2 ** problem.logic.atoms.length;
  }
  const graph =
    problem.schedule?.tasks ??
    problem.plan?.tasks ??
    problem.stages?.[0]?.tasks;
  if (graph) {
    const pending = [...graph],
      depth = new Map<string, number>();
    while (pending.length) {
      const i = pending.findIndex((t) => t.after.every((id) => depth.has(id)));
      if (i < 0) {
        fixture.characteristics.cyclicDependencies = 1;
        break;
      }
      const t = pending.splice(i, 1)[0]!;
      depth.set(t.id, 1 + Math.max(0, ...t.after.map((id) => depth.get(id)!)));
    }
    fixture.characteristics.dependencyDepth = Math.max(0, ...depth.values());
    fixture.characteristics.dependencyEdges = graph.reduce(
      (sum, t) => sum + t.after.length,
      0,
    );
  }
  if (problem.knowledge) {
    fixture.characteristics.independentSources =
      problem.knowledge.records.length + problem.knowledge.incoming.length;
    fixture.characteristics.derivationRules =
      problem.knowledge.derivations?.length ?? 0;
  }
  if (problem.epistemic) {
    fixture.characteristics.independentSources = new Set(
      problem.epistemic.sources.map((s) => s.issuer),
    ).size;
    fixture.characteristics.sourceClaims = problem.epistemic.sources.length;
  }
  if (problem.systems)
    fixture.characteristics.invariants = problem.systems.invariants.length;
  if (problem.records) {
    fixture.characteristics.linkDepth = w;
    return addDistractors(fixture, p.distractorRecords);
  }
  return fixture;
}
export function addDistractors(fixture: Fixture, count: number): Fixture {
  if (
    !Number.isSafeInteger(count) ||
    count < fixture.parameters.distractorRecords ||
    count > definition.generationLimits.maxRecords
  )
    throw new Error("HARNESS_FAILURE: distractor ceiling");
  const result = structuredClone(fixture);
  if (!result.problem.records)
    throw new Error("HARNESS_FAILURE: not a long-context fixture");
  const relevant = result.problem.records.records.filter(
    (r) => !r.id.startsWith("distractor-"),
  );
  const distractors = Array.from({ length: count }, (_, i) => ({
    id: `distractor-${result.seed}-${i}`,
    key: `unrelated-${i}`,
    revision: 1,
    payload: `unrelated ledger ${i} evidence retained for another entity`,
    from: `elsewhere-${i}`,
    to: `elsewhere-${i + 1}`,
    cost: 1,
    enabled: true,
  }));
  const positions = new Map(
    relevant.map((record, i) => [
      Math.floor(((i + 1) * (count + relevant.length)) / (relevant.length + 1)),
      record,
    ]),
  );
  let next = 0;
  const combined = Array.from(
    { length: count + relevant.length },
    (_, i) => positions.get(i) ?? distractors[next++]!,
  );
  result.problem.records.records = combined;
  result.id = `${result.caseId}.r${result.caseRevision}.${result.variant}.${result.seed}.n${count}`;
  result.materialization = { distractorRecords: count };
  result.characteristics.distractorRecords = count;
  result.characteristics.totalRecords = combined.length;
  return result;
}
