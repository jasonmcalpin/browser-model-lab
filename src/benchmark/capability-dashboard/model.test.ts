import { describe, it, expect } from "vitest";
import fixture from "./fixtures/catalog.json";
import {
  comparisonWarnings,
  evidenceUrl,
  facetValues,
  filterObservations,
  metricRange,
  metricValues,
  observations,
  parseCatalog,
} from "./model";

describe("catalog dashboard read model", () => {
  it("loads the authoritative schema, preserving identities, history and raw evidence without mutation", () => {
    const value = structuredClone(fixture),
      before = JSON.stringify(value),
      catalog = parseCatalog(value),
      rows = observations(catalog);
    expect(rows.length).toBeGreaterThan(2);
    expect(JSON.stringify(value)).toBe(before);
    expect(rows.some((r) => r.kind === "advanced-reasoning")).toBe(true);
    expect(rows.some((r) => r.kind === "test-collection")).toBe(true);
    expect(rows.some((r) => r.contract === "historical-scorer")).toBe(true);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });
  it("filters the same observation across every condition and searches recorded identities", () => {
    const rows = observations(parseCatalog(fixture));
    const sample = rows.find((r) => r.kind === "advanced-reasoning")!;
    expect(
      filterObservations(
        rows,
        {
          model: sample.model,
          category: sample.category,
          difficulty: sample.difficulty,
          budget: sample.budget,
          context: sample.context,
          machine: sample.machine,
          thinking: sample.thinking,
          contract: sample.contract,
          purpose: sample.purpose,
        },
        sample.caseId,
      ),
    ).toContain(sample);
    expect(filterObservations(rows, { budget: "99999" }, "")).toEqual([]);
    expect(facetValues(rows, "category")).toContain(sample.category);
  });
  it("preserves zero, missing, unsupported and partial outcomes as distinct evidence", () => {
    const catalog = parseCatalog(structuredClone(fixture));
    const row = observations(catalog).find(
      (r) => r.kind === "advanced-reasoning",
    )!;
    row.detail.score = 0;
    row.detail.completionStatus = "resource-failure";
    const zero = observations(catalog).find((r) => r.id === row.id)!;
    expect(zero.score).toBe(0);
    expect(zero.completion).toBe("resource-failure");
    row.detail.score = null;
    expect(
      observations(catalog).find((r) => r.id === row.id)!.score,
    ).toBeNull();
    expect(metricRange([])).toBe("Unavailable");
    expect(metricRange([0], "ms")).toBe("0 ms");
  });
  it("keeps measurement methods separate and never fabricates old catalog measurements", () => {
    const catalog = parseCatalog(fixture),
      row = observations(catalog).find((r) => r.measurements.length)!;
    expect(metricValues(row, "requestInclusiveMs").length).toBeGreaterThan(0);
    expect(metricValues(row, "inventedReasoningTokens")).toEqual([]);
    const older = structuredClone(fixture);
    for (const p of older.profiles)
      for (const e of p.evidence)
        delete (e as unknown as Record<string, unknown>).measurements;
    expect(
      observations(parseCatalog(older)).every(
        (r) => r.measurements.length === 0,
      ),
    ).toBe(true);
  });
  it("explains incompatible conditions without granting a new qualification", () => {
    const row = observations(parseCatalog(fixture))[0]!;
    const second = {
      ...row,
      budget: "12288",
      machine: "different",
      scorer: "different",
      purpose: "discovery",
    };
    const warnings = comparisonWarnings([row, second]);
    expect(warnings).toContain("Different output allocations.");
    expect(warnings).toContain("Different machines.");
    expect(
      warnings.some((w) =>
        w.includes("not a current deployment qualification"),
      ),
    ).toBe(true);
  });
  it("validates imported catalogs and rejects duplicate identities", () => {
    expect(() => parseCatalog({ ...fixture, schemaVersion: 999 })).toThrow(
      "Invalid capability catalog",
    );
    expect(() =>
      parseCatalog({
        ...fixture,
        profiles: [fixture.profiles[0], fixture.profiles[0]],
      }),
    ).toThrow("duplicate");
  });
  it("bounds raw links to this repository and rejects traversal and executable URLs", () => {
    expect(evidenceUrl("docs/benchmarks/runs/example.json")).toMatch(
      /^https:\/\/github.com\/jasonmcalpin\/browser-model-lab\/blob\/main\//,
    );
    for (const path of [
      "javascript:alert(1)",
      "https://example.com/a.json",
      "docs/benchmarks/runs/../secret.json",
      "docs/benchmarks/runs/%2e%2e.json",
    ])
      expect(evidenceUrl(path)).toBeNull();
  });
});

it("surfaces harness invalidations without rewriting the retained historical score", () => {
  const catalog = parseCatalog(structuredClone(fixture));
  const first = observations(catalog)[0]!;
  first.evidence.affectedCases = [
    { caseId: first.caseId, roles: [], classification: "HARNESS_FAILURE" },
  ];
  const after = observations(catalog).find((r) => r.id === first.id)!;
  expect(after.completion).toBe("harness-invalidated");
  expect(after.score).toBe(first.score);
  expect(
    comparisonWarnings([after, { ...after, id: "other" }]).some((w) =>
      w.includes("not model-quality failures"),
    ),
  ).toBe(true);
});
it("compares equivalent condition objects independently of JSON key order", () => {
  const row = observations(parseCatalog(fixture))[0]!;
  const left = {
    ...row,
    profile: {
      ...row.profile,
      evaluation: {
        ...((row.profile.evaluation ?? {}) as Record<string, unknown>),
        executionPolicy: { actions: 2, calls: 3 },
      },
    },
  };
  const right = {
    ...row,
    profile: {
      ...row.profile,
      evaluation: {
        ...((row.profile.evaluation ?? {}) as Record<string, unknown>),
        executionPolicy: { calls: 3, actions: 2 },
      },
    },
  };
  expect(comparisonWarnings([left, right])).not.toContain(
    "Dependency, measurement, tool execution or sampling conditions differ.",
  );
});
it("keeps fixture variants and their measurements separate under the same case and budget", () => {
  const catalog = parseCatalog(structuredClone(fixture));
  const p = catalog.profiles.find((p) =>
    Array.isArray((p.evidence as Record<string, unknown>[])[0]?.measurements),
  )!;
  const e = (p.evidence as Record<string, unknown>[])[0]!,
    reasoning = e.reasoning as { observations: Record<string, unknown>[] },
    original = reasoning.observations[0]!;
  reasoning.observations = [
    { ...original, fixtureId: "instance-one" },
    { ...original, fixtureId: "instance-two" },
  ];
  const exemplar = (e.measurements as Record<string, unknown>[])[0]!;
  e.measurements = [
    {
      ...exemplar,
      caseId: original.caseId,
      budget: original.budget,
      fixtureId: "instance-one",
      variant: original.variant,
      inputTarget: original.inputTarget,
      metrics: { requestInclusiveMs: 10 },
    },
    {
      ...exemplar,
      caseId: original.caseId,
      budget: original.budget,
      fixtureId: "instance-two",
      variant: original.variant,
      inputTarget: original.inputTarget,
      metrics: { requestInclusiveMs: 900 },
    },
  ];
  const rows = observations(catalog).filter(
    (r) => r.kind === "advanced-reasoning" && r.profile === p,
  );
  expect(metricValues(rows[0]!, "requestInclusiveMs")).toEqual([10]);
  expect(metricValues(rows[1]!, "requestInclusiveMs")).toEqual([900]);
});
it("bounds imported record counts before building a dashboard view", () => {
  expect(() =>
    parseCatalog({
      ...fixture,
      profiles: Array.from({ length: 10001 }, (_, i) => ({
        ...fixture.profiles[0],
        id: "bounded-" + i,
        evidence: [],
      })),
    }),
  ).toThrow("profile limit");
});
it("rejects deeply nested imported metadata before rendering or comparison", () => {
  const value = structuredClone(fixture);
  let nested: Record<string, unknown> = {};
  for (let i = 0; i < 80; i++) nested = { next: nested };
  (value.profiles[0] as unknown as Record<string, unknown>).extra = nested;
  expect(() => parseCatalog(value)).toThrow("nesting or complexity limits");
});
it("discloses offload, sampling and operational limits when comparing runtime configurations", () => {
  const row = observations(parseCatalog(fixture))[0]!;
  const altered = {
    ...row,
    profile: {
      ...row.profile,
      execution: {
        ...((row.profile.execution ?? {}) as Record<string, unknown>),
        inference: { gpuLayers: 0, specType: "none" },
      },
    },
  };
  expect(comparisonWarnings([row, altered])).toContain(
    "Dependency, measurement, tool execution or sampling conditions differ.",
  );
  expect(facetValues([row], "configuration")).toEqual([row.configuration]);
});
it("uses the recorded reasoning score scale and leaves older missing scales unavailable", () => {
  const catalog = parseCatalog(structuredClone(fixture));
  const original = observations(catalog).find(r => r.kind === "advanced-reasoning")!;
  original.detail.maximum = 100;
  const row = observations(catalog).find(r => r.id === original.id)!;
  expect(row.maximum).toBe(100);
  expect(row.score).toBe(original.score);
  delete original.detail.maximum;
  expect(observations(catalog).find(r => r.id === original.id)!.maximum).toBeNull();
});
it('distinguishes output execution conditions from legacy model declarations',()=>{
 const catalog=parseCatalog(structuredClone(fixture));
 const p=catalog.profiles[0]!,e=(p.evidence as Record<string,unknown>[])[0]!;
 e.conditions={structuredOutput:{mode:'native-schema'}};
 const rows=observations(catalog).filter(r=>r.profile===p&&r.evidence===e);
 expect(rows.length).toBeGreaterThan(0);expect(facetValues(rows,'outputMode')).toEqual(['native-schema']);
 const changed={...rows[0]!,outputMode:'prompted-json'};
 expect(comparisonWarnings([rows[0]!,changed])).toContain('Different output contracts.');
});

it('keeps engineering fixture variants and guidance independently selectable',()=>{
 const sample=observations(parseCatalog(fixture))[0]!;
 const paired={...sample,id:'engineering-variant-control',variant:'continuation',guidance:'selected-skills'};
 const rows=[{...sample,variant:'reference',guidance:'none'},paired];
 expect(filterObservations(rows,{variant:'continuation',guidance:'selected-skills'},'')).toEqual([paired]);
 expect(filterObservations(rows,{},'continuation selected-skills')).toEqual([paired]);
});
