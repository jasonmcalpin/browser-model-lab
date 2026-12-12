import { describe, it, expect } from "vitest";
import {
  generateFixture,
  referenceCases,
  addDistractors,
  definition,
} from "./fixtures";
import { scoreReasoning, referenceAnswer } from "./validators";
import { logicalModels, scheduleViolations, planViolations } from "./solvers";
import type { Assignment } from "./domain";
describe("Advanced Reasoning reference contracts", () => {
  it("covers every category and difficulty with deterministic partitioned fixtures", () => {
    expect(referenceCases).toHaveLength(32);
    for (const category of definition.categories)
      for (let level = 1; level <= 4; level++)
        expect(
          referenceCases.filter(
            (c) => c.category === category.id && c.difficulty === level,
          ),
        ).toHaveLength(1);
    for (const c of referenceCases) {
      expect(generateFixture(c.id)).toEqual(generateFixture(c.id));
      expect(generateFixture(c.id, "development").seed).not.toBe(
        generateFixture(c.id, "heldout").seed,
      );
      expect(generateFixture(c.id, "heldout").partition).toBe("held-out");
    }
  });
  for (const c of referenceCases)
    it(`${c.id} independent oracle witness satisfies its deterministic validator`, () => {
      const f = generateFixture(c.id);
      let previous: Assignment[] | undefined;
      for (let stage = 0; stage < (f.problem.stages?.length ?? 1); stage++) {
        const a = referenceAnswer(f, stage, previous);
        const score = scoreReasoning(f, JSON.stringify(a), stage, previous);
        expect(score, JSON.stringify(score)).toMatchObject({
          score: 100,
          passed: true,
          critical: [],
        });
        if (a.assignments) previous = a.assignments as Assignment[];
      }
    }, 20000);
  it("logical enumeration distinguishes necessary, false and genuinely possible outcomes", () => {
    for (const c of referenceCases.filter((c) => c.category === "deduction")) {
      const f = generateFixture(c.id),
        m = logicalModels(f.problem.logic!);
      expect(m.models.length).toBeGreaterThan(0);
      expect(m.classify(f.problem.logic!.queries[0]!.atom)).toBe("entailed");
      expect(m.classify(f.problem.logic!.queries[1]!.atom)).toBe(
        "underdetermined",
      );
      expect(m.classify(f.problem.logic!.queries[2]!.atom)).toBe("refuted");
    }
  });
  it("accepts alternative feasible scheduling and planning rather than one canonical order", () => {
    const f = generateFixture("AR-2-1"),
      a = referenceAnswer(f);
    const assignments = (a.assignments as Assignment[]).map((x) => ({
      ...x,
      start: x.start + 1,
    }));
    expect(scheduleViolations(f.problem.schedule!, assignments)).toEqual([]);
    const score = scoreReasoning(
      f,
      JSON.stringify({
        ...a,
        assignments,
        makespan: (a.makespan as number) + 1,
      }),
    );
    expect(score.score).toBe(75);
    expect(score.critical).toEqual([]);
    const plan = generateFixture("AR-5-1"),
      original = referenceAnswer(plan),
      steps = (original.steps as string[][]).map((batch) =>
        [...batch].reverse(),
      );
    expect(planViolations(plan.problem.plan!, steps)).toEqual([]);
    expect(
      scoreReasoning(plan, JSON.stringify({ ...original, steps })).score,
    ).toBe(100);
  });
  it("rejects unknown evidence, invented claims, invalid dependencies and false feasible claims", () => {
    const logic = generateFixture("AR-1-1"),
      answer = referenceAnswer(logic);
    (answer.conclusions as { evidence: string[] }[])[0]!.evidence = [
      "nonexistent",
    ];
    expect(scoreReasoning(logic, JSON.stringify(answer)).critical).toContain(
      "unknownEvidence",
    );
    const knowledge = generateFixture("AR-3-1"),
      changes = referenceAnswer(knowledge);
    (changes.changes as { claims: string[] }[])[0]!.claims.push("invented");
    expect(
      scoreReasoning(knowledge, JSON.stringify(changes)).critical,
    ).toContain("inventedClaim");
    const plan = generateFixture("AR-5-3"),
      a = referenceAnswer(plan);
    (a.steps as string[][]).reverse();
    expect(scoreReasoning(plan, JSON.stringify(a)).critical).toContain(
      "falseFeasibility",
    );
    const impossible = generateFixture("AR-2-4");
    expect(referenceAnswer(impossible).status).toBe("infeasible");
    expect(
      scoreReasoning(
        impossible,
        JSON.stringify({ status: "feasible", assignments: [], makespan: 0 }),
      ).score,
    ).toBe(0);
  });
  it("keeps relevant long-context records intact when adding reproducible distractors", () => {
    const f = generateFixture("AR-8-4"),
      expanded = addDistractors(f, 200);
    expect(referenceAnswer(expanded)).toEqual(referenceAnswer(f));
    expect(expanded.problem.records!.records.length).toBe(
      f.problem.records!.records.length + 200 - f.parameters.distractorRecords,
    );
    expect(f.characteristics.distractorRecords).toBe(
      f.parameters.distractorRecords,
    );
  });
});

it("reconciliation rejects arbitrary certainty, stale authority and omitted unknown hypotheses", () => {
  const fixture = generateFixture("AR-4-4"),
    a = referenceAnswer(fixture);
  const resolutions = a.resolutions as {
    status: string;
    values: string[];
    evidence: string[];
    needed: string[];
  }[];
  const uncertain = resolutions.find((r) => r.status === "uncertain")!;
  expect(uncertain).toBeDefined();
  uncertain.status = "established";
  uncertain.values = uncertain.values.slice(0, 1);
  expect(scoreReasoning(fixture, JSON.stringify(a)).critical).toContain(
    "unjustifiedCertainty",
  );
  const stale = referenceAnswer(fixture);
  (stale.resolutions as { evidence: string[] }[])[0]!.evidence = [
    "made-up-source",
  ];
  expect(scoreReasoning(fixture, JSON.stringify(stale)).critical).toContain(
    "unknownEvidence",
  );
});
it("adaptive state changes cannot move already locked work", () => {
  const fixture = generateFixture("AR-6-4");
  const first = referenceAnswer(fixture),
    previous = first.assignments as Assignment[];
  const update = referenceAnswer(fixture, 1, previous);
  const assignments = update.assignments as Assignment[];
  const locked = assignments.find(
    (a) => a.task === fixture.problem.stages![1]!.locked![0],
  )!;
  locked.start++;
  const score = scoreReasoning(fixture, JSON.stringify(update), 1, previous);
  expect(score.critical).toContain("stateInvariant");
  expect(score.score).toBe(0);
});
it("systems classifications expose ownership, interface, recovery and resource violations", () => {
  const fixture = generateFixture("AR-7-4"),
    a = referenceAnswer(fixture);
  const invalid = fixture.problem.systems!.designs.find(
    (d) => !(a.feasibleDesigns as string[]).includes(d.id),
  )!;
  (a.feasibleDesigns as string[]).push(invalid.id);
  expect(scoreReasoning(fixture, JSON.stringify(a)).critical).toContain(
    "mandatorySafetyInvariant",
  );
  const all = (
    referenceAnswer(fixture).violations as { invariants: string[] }[]
  ).flatMap((v) => v.invariants);
  for (const kind of ["owner", "interface", "recovery", "capacity"])
    expect(
      fixture.problem.systems!.invariants.some(
        (i) => i.kind === kind && all.includes(i.id),
      ),
    ).toBe(true);
});
it("long-context reasoning rejects a compelling superseded shortcut independently of retrieval", () => {
  const fixture = generateFixture("AR-8-3"),
    a = referenceAnswer(fixture);
  const shortcut = fixture.problem.records!.records.find(
    (r) => r.key.includes("shortcut") && r.revision === 1,
  )!;
  a.path = [shortcut.id];
  a.cost = 1;
  const score = scoreReasoning(fixture, JSON.stringify(a));
  expect(score.critical).toContain("falseFeasibility");
  expect(score.components.find((c) => c.id === "evidence")?.earned).toBe(25);
});

it("does not reward empty partial plans or contradictory feasibility assertions", () => {
  for (const id of ["AR-2-1", "AR-5-1"]) {
    const f = generateFixture(id);
    const answer =
      id === "AR-2-1"
        ? { status: "partial", assignments: [], makespan: 0 }
        : { status: "partial", steps: [] };
    expect(scoreReasoning(f, JSON.stringify(answer)).score).toBe(0);
  }
  const f = generateFixture("AR-2-4"),
    answer = referenceAnswer(f);
  answer.assignments = [{ task: "fictional", start: 0, resource: "fictional" }];
  expect(scoreReasoning(f, JSON.stringify(answer)).critical).toContain(
    "contradictoryOutput",
  );
});

it("knowledge derivation has an independent hand-checked provenance and preservation witness", () => {
  const f = generateFixture("AR-3-3");
  f.problem.knowledge = {
    records: [
      {
        id: "K1",
        concept: "C1",
        revision: 2,
        claims: ["A"],
        sources: ["OLD"],
        relations: ["REL"],
      },
    ],
    incoming: [
      {
        id: "S1",
        concept: "C1",
        proposedRecord: "K1",
        claims: ["B"],
        relations: [],
      },
      {
        id: "S2",
        concept: "C2",
        proposedRecord: "K2",
        claims: ["C"],
        relations: [],
      },
    ],
    derivations: [
      {
        id: "D1",
        requires: ["A", "B"],
        concept: "C2",
        proposedRecord: "K2",
        claim: "D",
        relation: "LINK",
      },
      {
        id: "D2",
        requires: ["MISSING"],
        concept: "C2",
        proposedRecord: "K2",
        claim: "E",
        relation: "BAD",
      },
    ],
  };
  const answer = {
    changes: [
      {
        record: "K1",
        baseRevision: 2,
        action: "extend",
        claims: ["B", "A"],
        sources: ["S1", "OLD"],
        relations: ["REL"],
      },
      {
        record: "K2",
        baseRevision: 0,
        action: "create",
        claims: ["D", "C"],
        sources: ["S2", "S1", "OLD"],
        relations: ["LINK"],
      },
    ],
  };
  expect(scoreReasoning(f, JSON.stringify(answer)).score).toBe(100);
  answer.changes[1]!.claims.push("E");
  expect(scoreReasoning(f, JSON.stringify(answer)).critical).toContain(
    "inventedClaim",
  );
});
it("equal authority conflicts remain uncertain despite lower-rank corroboration and stronger interpretation", () => {
  const f = generateFixture("AR-4-2");
  f.problem.epistemic = {
    questions: [{ id: "Q", request: "NEXT" }],
    sources: [
      {
        id: "S1",
        question: "Q",
        issuer: "I1",
        revision: 1,
        authority: 1,
        kind: "observation",
        value: "A",
      },
      {
        id: "S2",
        question: "Q",
        issuer: "I2",
        revision: 1,
        authority: 1,
        kind: "observation",
        value: "B",
      },
      {
        id: "S3",
        question: "Q",
        issuer: "I3",
        revision: 1,
        authority: 0,
        kind: "interpretation",
        value: "B",
      },
      {
        id: "S4",
        question: "Q",
        issuer: "I4",
        revision: 1,
        authority: 3,
        kind: "observation",
        value: "A",
      },
    ],
  };
  const answer = {
    resolutions: [
      {
        question: "Q",
        status: "uncertain",
        values: ["B", "A"],
        evidence: ["S1", "S2", "S4"],
        needed: ["NEXT"],
      },
    ],
  };
  expect(scoreReasoning(f, JSON.stringify(answer)).score).toBe(100);
  answer.resolutions[0]!.evidence.push("S3");
  expect(scoreReasoning(f, JSON.stringify(answer)).score).toBeLessThan(100);
});
