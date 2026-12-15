/** Reproducible projection over authoritative test-collection artifacts; no scoring authority. */
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { engineeringCampaigns } from "../../scripts/engineering-campaign.mjs";
import { engineeringProjection } from "../../scripts/engineering-evidence.mjs";
import { executionConsistency } from "../../src/benchmark/statistics/intervals.mjs";
const root = path.resolve(import.meta.dirname, "../..");
const read = (p) => JSON.parse(readFileSync(path.join(root, p), "utf8"));
const campaigns = engineeringCampaigns(root),
  campaign = campaigns[0].definition;
const planSources = new Map(
  campaigns.flatMap((c) =>
    c.definition.groups.flatMap((g) => g.plans.map((id) => [id, c])),
  ),
);
const plans = [...planSources.keys()];
const artifacts = readdirSync(path.join(root, "docs/benchmarks/runs"))
  .sort()
  .filter((f) => f.startsWith("test-collection-") && f.endsWith(".json"))
  .map((f) => ({
    file: "docs/benchmarks/runs/" + f,
    data: read("docs/benchmarks/runs/" + f),
  }))
  .filter((a) => plans.includes(a.data.plan?.id));
const rows = artifacts.flatMap(({ file, data }) =>
  data.candidates.flatMap((c) =>
    c.observations.map((o) => ({
      artifact: file,
      plan: data.plan.id,
      campaignKind: planSources.get(data.plan.id).kind,
      evaluationPurpose: data.purpose,
      model: c.candidateId,
      testId: o.testId,
      variant: o.variant,
      completionStatus: o.completionStatus,
      passed: o.passed ?? null,
      engineering: engineeringProjection(o.result, o.generations ?? []),
    })),
  ),
);
const conditions = plans.map((plan) => ({
  plan,
  campaignKind: planSources.get(plan).kind,
  artifacts: artifacts
    .filter((a) => a.data.plan.id === plan)
    .map((a) => a.file),
  observations: rows.filter((r) => r.plan === plan).length,
}));
const repeats = rows
  .map((r) => ({
    plan: r.plan,
    testId: r.testId,
    variant: r.variant,
    ...executionConsistency(
      rows
        .filter(
          (x) =>
            x.plan === r.plan &&
            x.testId === r.testId &&
            x.variant === r.variant,
        )
        .map((x) => x.passed),
    ),
  }))
  .filter(
    (r, i, all) =>
      all.findIndex(
        (x) =>
          x.plan === r.plan && x.testId === r.testId && x.variant === r.variant,
      ) === i,
  );
const telemetry = [];
const directory =
  "docs/benchmarks/verification/engineering-lab-mini-2026-12-15";
if (existsSync(path.join(root, directory)))
  for (const file of readdirSync(path.join(root, directory))
    .sort()
    .filter((f) => f.startsWith("telemetry-") && f.endsWith(".jsonl"))) {
    const samples = readFileSync(path.join(root, directory, file), "utf8")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map(JSON.parse);
    const kb = (text, key) => {
      const m = text?.match(new RegExp("^" + key + ":\\s+(\\d+)", "m"));
      return m ? Number(m[1]) * 1024 : null;
    };
    const values = (key, fn) => samples.map(fn).filter(Number.isFinite);
    const available = values("available", (s) => kb(s.meminfo, "MemAvailable")),
      rss = values("rss", (s) => kb(s.status, "VmHWM")),
      swap = values(
        "swap",
        (s) => kb(s.meminfo, "SwapTotal") - kb(s.meminfo, "SwapFree"),
      );
    const sensors = [
      ...new Set(samples.flatMap((s) => Object.keys(s.thermal ?? {}))),
    ];
    telemetry.push({
      source: directory + "/" + file,
      samples: samples.length,
      minimumAvailableBytes: available.length ? Math.min(...available) : null,
      maximumObservedProcessHighWaterBytes: rss.length
        ? Math.max(...rss)
        : null,
      maximumHostSwapBytes: swap.length ? Math.max(...swap) : null,
      sensorMaximumMilliC: Object.fromEntries(
        sensors.map((sensor) => [
          sensor,
          Math.max(
            ...samples.map((s) => s.thermal?.[sensor]).filter(Number.isFinite),
          ),
        ]),
      ),
      method:
        "Two-second host samples, including loading. VmHWM is kernel process high-water; integrated GPU counters are global. Raw diskstats and io.stat retained; no invented per-task SSD attribution.",
    });
  }
const summary = {
  schemaVersion: 2,
  diagnosticResearchUnits: campaigns
    .filter((c) => c.kind === "diagnostic")
    .map((c) => ({
      revision: c.definition.revision,
      ...c.definition.researchUnits,
    })),
  campaignRevision: campaign.revision,
  researchUnits: campaign.researchUnits,
  conditions,
  rows,
  repeats,
  telemetry,
  confidenceInterval: null,
  limitations: [
    "One project domain; no independently sampled project population.",
    "Longitudinal stages are correlated; guidance order and cache reuse are confounded.",
    "Guidance and inspection token splits unavailable; bytes are not tokens.",
    "Architectural checks establish named invariants, not general design quality.",
  ],
};
const output = "docs/benchmarks/engineering-lab-mini-2026-12-15.generated";
const markdown = [
  "# Engineering laboratory reference observations",
  "",
  "Generated from immutable BML raw evidence. Discovery only; no engineering qualification.",
  "",
  "| Campaign | Plan | Case / variant | Completion | Passed | Stages correct / executed / planned |",
  "| --- | --- | --- | --- | --- | --- |",
  ...rows.map((r) => {
    const stages = r.engineering?.stages ?? [];
    return `| ${r.campaignKind} | ${r.plan} | ${r.testId} / ${r.variant} | ${r.completionStatus} | ${r.passed ?? "unmeasured"} | ${stages.filter((s) => s.passed === true).length} / ${stages.filter((s) => s.completionStatus !== "unexecuted-prerequisite-failure").length} / ${stages.length} |`;
  }),
  "",
  "Full per-stage functional, architectural and execution checks, costs, changes and provenance are in the adjacent generated JSON and linked raw artifacts.",
  "",
  "No confidence intervals: these tasks and successive stages are not an independent project sample.",
  "",
];
for (const [file, value] of [
  [output + ".json", JSON.stringify(summary, null, 2) + "\n"],
  [output + ".md", markdown.join("\n")],
]) {
  if (process.argv.includes("--check")) {
    if (readFileSync(path.join(root, file), "utf8") !== value)
      throw Error("Stale engineering report: " + file);
  } else writeFileSync(path.join(root, file), value);
}
console.log(
  JSON.stringify({
    conditions: conditions.length,
    artifacts: artifacts.length,
    observations: rows.length,
  }),
);
