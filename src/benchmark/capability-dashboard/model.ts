import Ajv2020 from "ajv/dist/2020.js";
import limits from "./limits.json";
import schema from "../../../schemas/model-runtime-catalog.schema.json";

type ObjectValue = Record<string, unknown>;
export const object = (value: unknown): ObjectValue =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as ObjectValue)
    : {};
export const objects = (value: unknown): ObjectValue[] =>
  Array.isArray(value)
    ? value.filter(
        (v) => v !== null && typeof v === "object" && !Array.isArray(v),
      )
    : [];
export const text = (value: unknown, fallback = "Unknown"): string =>
  typeof value === "string" && value.length ? value : fallback;
export const number = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;
const canonical = (value: unknown): unknown =>
  Array.isArray(value)
    ? value.map(canonical)
    : value !== null && typeof value === "object"
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((key) => [key, canonical(object(value)[key])]),
        )
      : value;
const snapshot = (value: unknown) => JSON.stringify(canonical(value));
const strings = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
export interface Catalog {
  schemaVersion: 1;
  generatorVersion: string;
  generatedAt?: string | null;
  sourceRevision?: string | null;
  profiles: ObjectValue[];
  declaredModelsWithoutEvidence: ObjectValue[];
  excludedEvidence?: ObjectValue[];
}
const validate = new Ajv2020({ allErrors: true, strict: false }).compile(
  schema,
);
export function parseCatalog(value: unknown): Catalog {
  const profileValues = object(value).profiles;
  if (
    Array.isArray(profileValues) &&
    profileValues.length > limits.maximumProfiles
  )
    throw new Error("Capability catalog exceeds dashboard profile limit.");
  let visited = 0;
  const pending: Array<[unknown, number]> = [[value, 0]];
  while (pending.length) {
    const [part, depth] = pending.pop()!;
    if (depth > limits.maximumNesting || ++visited > limits.maximumValues)
      throw new Error(
        "Capability catalog exceeds dashboard nesting or complexity limits.",
      );
    if (part !== null && typeof part === "object")
      for (const child of Object.values(part)) pending.push([child, depth + 1]);
  }
  if (!validate(value))
    throw new Error(
      "Invalid capability catalog: " +
        validate.errors
          ?.slice(0, 5)
          .map((e) => `${e.instancePath || "/"} ${e.message}`)
          .join("; "),
    );
  const profiles = objects(object(value).profiles);
  let evidenceCount = 0,
    observationCount = 0,
    measurementCount = 0;
  for (const p of profiles)
    for (const e of objects(p.evidence)) {
      evidenceCount++;
      measurementCount += Array.isArray(e.measurements)
        ? e.measurements.length
        : 0;
      observationCount +=
        objects(object(e.reasoning).observations).length +
        objects(object(e.testCollection).observations).length +
        Object.keys(object(e.historicalRoles)).length +
        2;
      for (const b of Object.values(object(e.budgets)))
        observationCount += objects(object(b).scores).length + 1;
      if (
        evidenceCount > limits.maximumEvidence ||
        observationCount > limits.maximumObservations ||
        measurementCount > limits.maximumMeasurements
      )
        throw new Error(
          "Capability catalog exceeds dashboard record limits; select a smaller catalog snapshot.",
        );
    }
  if (profiles.length > limits.maximumProfiles)
    throw new Error("Capability catalog exceeds dashboard profile limit.");
  const ids = objects(object(value).profiles).map((p) => p.id);
  if (new Set(ids).size !== ids.length)
    throw new Error(
      "Invalid capability catalog: duplicate execution profile identity",
    );
  return value as unknown as Catalog;
}
export interface Observation {
  id: string;
  categories: string[];
  model: string;
  revision: string;
  engine: string;
  engineVersion: string;
  configuration: string;
  protocol: string;
  host: string;
  accelerator: string;
  dtype: string;
  machine: string;
  hardware: string;
  kind: string;
  category: string;
  difficulty: string;
  caseId: string;
  fixture: string;
  variant: string;
  budget: string;
  context: string;
  inputTarget: string;
  thinking: string;
  outputMode:string;
  guidance:string;
  purpose: string;
  contract: string;
  evidenceState: string;
  qualification: string;
  completion: string;
  scorer: string;
  evaluation: string;
  score: number | null;
  maximum: number | null;
  rating: string;
  artifact: string;
  profile: ObjectValue;
  evidence: ObjectValue;
  detail: ObjectValue;
  measurements: ObjectValue[];
}
export type FilterKey =
  | "model"
  | "variant"
  | "guidance"
  | "configuration"
  | "dtype"
  | "protocol"
  | "engine"
  | "host"
  | "accelerator"
  | "machine"
  | "hardware"
  | "kind"
  | "category"
  | "difficulty"
  | "budget"
  | "context"
  | "inputTarget"
  | "thinking"
  | "outputMode"
  | "purpose"
  | "contract"
  | "evidenceState"
  | "qualification"
  | "completion";
export type Filters = Partial<Record<FilterKey, string>>;
function measurementKey(value: Record<string, unknown>): string {
  return snapshot(
    [
      "caseId",
      "budget",
      "fixtureId",
      "variant",
      "inputTarget",
      "testRevision",
      "definitionDigest",
    ].map((key) =>
      value[key] === null ||
      value[key] === undefined ||
      value[key] === "Unknown"
        ? null
        : String(value[key]),
    ),
  );
}
export function observations(catalog: Catalog): Observation[] {
  const rows: Observation[] = [];
  for (const profile of catalog.profiles) {
    const m = object(profile.model),
      ex = object(profile.execution),
      evaluation = object(profile.evaluation),
      q = object(profile.currentQualification);
    for (const evidence of objects(profile.evidence)) {
      const hardware = object(evidence.declaredHardware ?? ex.declaredHardware),
        budgetViews = object(evidence.budgets);
      const state =
        Array.isArray(evidence.scoringSupersededBy) &&
        evidence.scoringSupersededBy.length
          ? "superseded-scoring"
          : evidence.matchesCurrentProtocol === false
            ? "stale-configuration"
            : "recorded";
      const base = {
        model: text(m.modelId),
        revision: text(m.revision),
        engine: text(ex.engine),
        engineVersion: text(ex.engineVersion),
        configuration: text(ex.configurationId),
        protocol: text(object(evidence.protocol).profileId),
        host: text(ex.host),
        accelerator: text(ex.accelerator),
        dtype: text(ex.dtype),
        machine: text(evidence.machine),
        hardware:
          [hardware.product, hardware.cpu, hardware.gpu]
            .filter((v) => typeof v === "string")
            .join(" · ") || "Unknown",
        context: number(ex.context)?.toString() ?? "Unknown",
        thinking:
          typeof object(ex.inference).thinking === "boolean"
            ? object(ex.inference).thinking
              ? "Enabled"
              : "Disabled"
            : "Unknown",
        guidance:text(object(profile.evaluation).engineeringGuidanceId,"Not applicable"),
        outputMode:text(object(object(evidence.conditions).structuredOutput).mode),
        purpose: text(evidence.purpose),
        contract: text(evidence.scoringContractStatus),
        evidenceState: state,
        qualification: text(q.status),
        scorer: text(evidence.scorerRevision),
        evaluation: text(evidence.evaluationRevision),
        artifact: text(evidence.artifact, ""),
        profile,
        evidence,
      };
      const measurementIndex = new Map<string, ObjectValue[]>(),
        productionMeasurements: ObjectValue[] = [];
      for (const record of objects(evidence.measurements)) {
        const key = measurementKey(record),
          group = measurementIndex.get(key) ?? [];
        group.push(record);
        measurementIndex.set(key, group);
        if (text(record.source, "").startsWith("productionFitness"))
          productionMeasurements.push(record);
      }
      function add(
        kind: string,
        caseId: string,
        detail: ObjectValue,
        options: Partial<Observation> = {},
      ) {
        const budget = options.budget ?? "Unknown";
        const categories = options.categories?.length
          ? options.categories
          : [options.category ?? kind];
        const lookup = {
          caseId,
          budget: kind === "test-collection" ? null : budget,
          fixtureId: options.fixture,
          variant: options.variant,
          inputTarget: options.inputTarget,
          testRevision: kind === "test-collection" ? detail.testRevision : null,
          definitionDigest:
            kind === "test-collection" ? detail.definitionDigest : null,
        };
        const measurements =
          kind === "production"
            ? productionMeasurements
            : (measurementIndex.get(measurementKey(lookup)) ?? []);
        const allocations = [
          ...new Set(
            measurements.flatMap((m) =>
              number(object(m.context).allocated) === null
                ? []
                : [String(object(m.context).allocated)],
            ),
          ),
        ];
        const allocated =
          base.context === "Unknown"
            ? allocations.length === 1
              ? allocations[0]!
              : allocations.length
                ? "Mixed"
                : "Unknown"
            : base.context;
        const invalidated = objects(evidence.affectedCases).some(
          (a) => a.caseId === caseId || strings(a.roles).includes(caseId),
        );
        rows.push({
          ...base,
          kind,
          caseId,
          detail,
          budget,
          categories,
          category: kind,
          difficulty: "Unknown",
          inputTarget: "Unknown",
          fixture: "Unknown",
          variant: "Unknown",
          completion: evidence.partial ? "partial" : "Unknown",
          score: null,
          maximum: null,
          rating: "Unmeasured",
          measurements,
          ...options,
          context: allocated,
          ...(invalidated ? { completion: "harness-invalidated" } : {}),
          id: JSON.stringify([
            profile.id,
            evidence.artifact,
            kind,
            caseId,
            budget,
            rows.length,
          ]),
        });
      }
      const before = rows.length;
      if (
        evidence.productionScore !== null &&
        evidence.productionScore !== undefined
      )
        add(
          "production",
          "production",
          {},
          {
            score: number(evidence.productionScore),
            maximum: number(evidence.productionMaximum),
            budget: number(evidence.productionBudget)?.toString() ?? "Unknown",
            completion: evidence.partial ? "partial" : "recorded",
          },
        );
      for (const [budget, value] of Object.entries(budgetViews)) {
        const advanced = object(value),
          scores = objects(advanced.scores);
        if (!scores.length)
          add("advanced", "advanced-gates", advanced, {
            budget,
            completion: text(advanced.completionStatus ?? advanced.status),
            rating:
              advanced.gatePass === false
                ? "Prerequisite failed"
                : "Unmeasured",
          });
        for (const score of scores)
          add("advanced", text(score.id), score, {
            budget,
            category: text(score.id),
            score: number(score.score),
            maximum: number(score.maximum),
            completion: text(advanced.completionStatus ?? advanced.status),
          });
      }
      for (const entry of objects(object(evidence.reasoning).observations))
        add("advanced-reasoning", text(entry.caseId), entry, {
          category: text(entry.category),
          difficulty: number(entry.difficulty)?.toString() ?? "Unknown",
          budget: number(entry.budget)?.toString() ?? "Unknown",
          inputTarget: number(entry.inputTarget)?.toString() ?? "Unknown",
          fixture: text(entry.fixtureId),
          variant: text(entry.variant),
          score: number(entry.score),
          maximum: entry.score === null ? null : number(entry.maximum),
          completion: text(entry.completionStatus),
        });
      const collection = object(evidence.testCollection);
      for (const entry of objects(collection.observations)) {
        const meta = object(entry.metadata);
        add("test-collection", text(entry.testId), entry, {
          categories: strings(meta.categories),
          category: strings(meta.categories).join(", ") || "Unknown",
          difficulty: number(meta.difficulty)?.toString() ?? "Unknown",
          budget: number(collection.budget)?.toString() ?? "Unknown",
          variant: text(entry.variant),
          score: number(entry.score),
          maximum: number(meta.maximum),
          completion: text(entry.completionStatus),
        });
      }
      for (const [role, value] of Object.entries(
        object(evidence.historicalRoles),
      )) {
        const recorded = object(value);
        add("role", role, recorded, {
          category: role,
          score:
            recorded.rating === "UNMEASURED" ? null : number(recorded.score),
          maximum: number(recorded.maximum),
          rating: text(recorded.rating),
          completion: "recorded-role-rating",
        });
      }
      const vision = object(evidence.vision);
      if (vision.status && vision.status !== "not-run")
        add("vision", "vision", vision, {
          score: number(vision.score),
          maximum: number(vision.maximum),
          completion: text(vision.status),
        });
      if (rows.length === before)
        add(
          "unmeasured",
          "unmeasured",
          {},
          {
            completion: evidence.partial ? "partial" : "no-scored-observations",
          },
        );
    }
  }
  return rows;
}
export function filterObservations(
  rows: Observation[],
  filters: Filters,
  query: string,
): Observation[] {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return rows.filter(
    (row) =>
      Object.entries(filters).every(
        ([key, value]) =>
          !value ||
          (key === "category"
            ? row.categories.includes(value)
            : row[key as FilterKey] === value),
      ) &&
      words.every((word) =>
        [
          row.model,
          row.revision,
          row.caseId,
          row.variant,
          row.guidance,
          row.category,
          row.hardware,
          row.dtype,
          row.artifact,
        ]
          .join(" ")
          .toLowerCase()
          .includes(word),
      ),
  );
}
export function facetValues(rows: Observation[], key: FilterKey): string[] {
  return [
    ...new Set(
      rows.flatMap((row) => (key === "category" ? row.categories : row[key])),
    ),
  ].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
export function metricValues(
  row: Observation,
  key: string,
  section: "metrics" | "context" = "metrics",
): number[] {
  return row.measurements.flatMap((record) => {
    const value = number(object(record[section])[key]);
    return value === null ? [] : [value];
  });
}
export function metricRange(values: number[], unit = ""): string {
  if (!values.length) return "Unavailable";
  const render = (value: number) =>
    new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(value) +
    (unit ? " " + unit : "");
  const low = values.reduce((a, b) => Math.min(a, b), Infinity),
    high = values.reduce((a, b) => Math.max(a, b), -Infinity);
  return values.length === 1
    ? render(low)
    : `${render(low)}–${render(high)} (${values.length} records)`;
}
export function comparisonWarnings(rows: Observation[]): string[] {
  if (rows.length < 2) return [];
  const conditions: Array<[keyof Observation, string]> = [
    ["kind", "evaluation families"],
    ["caseId", "tasks"],
    ["fixture", "fixture instances"],
    ["variant", "variants"],
    ["difficulty", "difficulty levels"],
    ["budget", "output allocations"],
    ["context", "allocated contexts"],
    ["inputTarget", "input targets"],
    ["purpose", "evaluation purposes"],
    ["scorer", "scorer revisions"],
    ["evaluation", "evaluation revisions"],
    ["contract", "current/historical contracts"],
    ["evidenceState", "evidence states"],
    ["thinking", "reasoning modes"],
    ["outputMode","output contracts"],
    ["guidance","engineering guidance conditions"],
    ["machine", "machines"],
    ["hardware", "declared hardware"],
    ["host", "execution hosts"],
    ["engineVersion", "runtime versions"],
    ["configuration", "runtime configurations"],
    ["dtype", "quantization or dtype"],
    ["protocol", "observed protocols"],
  ];
  const warnings = conditions
    .filter(([key]) => new Set(rows.map((r) => r[key])).size > 1)
    .map(([, label]) => "Different " + label + ".");
  if (rows.some((r) => r.completion === "harness-invalidated"))
    warnings.push(
      "Selections include known harness-invalidated case or role evidence; these are not model-quality failures.",
    );
  if (
    rows.some((r) =>
      [r.fixture, r.context, r.budget, r.evaluation].includes("Unknown"),
    )
  )
    warnings.push(
      "Some fixture, context, budget or evaluation identity is unavailable; equivalence is not established.",
    );
  if (
    rows.some(
      (r) =>
        r.purpose !== "qualification" ||
        r.qualification !== "current" ||
        r.contract !== "current-scorer" ||
        r.evidenceState !== "recorded",
    )
  )
    warnings.push(
      "Selections include discovery, diagnostic, historical, stale or provenance-limited evidence; observed success is not a current deployment qualification.",
    );
  const identity = rows.map((r) =>
    snapshot([
      object(r.profile.evaluation).engineeringGuidanceDigest,
      object(r.profile.evaluation).executionDependency,
      object(r.profile.evaluation).measurementRevision,
      object(r.profile.evaluation).executionPolicy,
      object(r.evidence.protocol).generationProfiles,
      r.evidence.conditions,
      object(r.profile.execution).inference,
      object(r.profile.execution).capacity,
      object(r.profile.execution).timeouts,
    ]),
  );
  if (new Set(identity).size > 1)
    warnings.push(
      "Dependency, measurement, tool execution or sampling conditions differ.",
    );
  if (
    new Set(rows.map((r) => object(r.detail.trialSummary).attemptCount)).size >
    1
  )
    warnings.push("Recorded trial counts differ.");
  const revisions = rows.map((r) =>
    snapshot([
      r.detail.caseRevision ?? r.detail.testRevision,
      r.detail.definitionDigest,
      r.detail.generatorRevision,
      r.detail.partition,
      object(r.profile.evaluation).gauntletSelection,
    ]),
  );
  if (new Set(revisions).size > 1)
    warnings.push(
      "Case revision, definition, generator, partition or selection conditions differ.",
    );
  if (
    rows.some(
      (r) =>
        !object(r.evidence.conditions).warmup ||
        !object(r.profile.evaluation).executionDependency ||
        !object(r.profile.evaluation).executionPolicy,
    )
  )
    warnings.push(
      "Some warm-up, dependency or execution-policy conditions are unavailable; timing equivalence is not established.",
    );
  if (rows.some((r) => !object(r.profile.evaluation).measurementRevision))
    warnings.push(
      "Measurement methodology is not fully recorded for every selection. Timing equivalence is not established.",
    );
  return warnings;
}
export function evidenceUrl(path: string): string | null {
  if (!/^docs\/benchmarks\/runs\/[A-Za-z0-9][A-Za-z0-9._-]*\.json$/.test(path))
    return null;
  return "https://github.com/jasonmcalpin/browser-model-lab/blob/main/" + path;
}
