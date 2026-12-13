import { useEffect, useMemo, useRef, useState } from "react";
import guideUrl from "../../../docs/CAPABILITY-DASHBOARD.md?url";
import catalogUrl from "../../../catalog/model-runtime-catalog.json?url";
import limits from "./limits.json";
import filterDefinitions from "./filters.json";
import {
  comparisonWarnings,
  evidenceUrl,
  facetValues,
  filterObservations,
  metricRange,
  metricValues,
  number,
  object,
  objects,
  observations,
  parseCatalog,
  text,
  type Catalog,
  type FilterKey,
  type Filters,
  type Observation,
} from "./model";
import "./dashboard.css";
const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const allocation = (value: string) =>
  value === "Unknown" ? "Unavailable" : `${value} tokens`;
const score = (row: Observation) =>
  row.score === null
    ? "Unmeasured"
    : `${row.score}${row.maximum === null ? " (scale unavailable)" : " / " + row.maximum}`;
function ArtifactLink({ path }: { path: string }) {
  const url = evidenceUrl(path);
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {path.split("/").at(-1)}
    </a>
  ) : (
    <span>Unsupported artifact reference</span>
  );
}
function Metric({
  row,
  name,
  unit,
}: {
  row: Observation;
  name: string;
  unit: string;
}) {
  return <>{metricRange(metricValues(row, name), unit)}</>;
}
function Detail({ row }: { row: Observation }) {
  const provenance = objects(row.evidence.runtimeProvenance);
  return (
    <section
      className="ui-panel dashboard-detail"
      aria-label="Evidence details"
    >
      <h2>
        {row.caseId} · {row.model}
      </h2>
      <p>
        <ArtifactLink path={row.artifact} /> · {text(row.evidence.generatedAt)}{" "}
        · {row.machine}
      </p>
      {row.evidence.inferenceArtifact &&
        row.evidence.inferenceArtifact !== row.artifact && (
          <p>
            Reused inference:{" "}
            <ArtifactLink path={text(row.evidence.inferenceArtifact, "")} />.
            This scoring view is not a new model trial.
          </p>
        )}
      <p>
        {row.purpose} evidence · {row.contract} · {row.evidenceState}. Catalog
        profile status: {row.qualification}. These are distinct conditions.
      </p>
      <p>
        {Array.isArray(object(row.profile.currentQualification).evidence) &&
        (
          object(row.profile.currentQualification).evidence as unknown[]
        ).includes(row.artifact)
          ? "This artifact is referenced by the catalog qualification. Inspect its contract and scope below."
          : "This artifact does not support the catalog’s current qualification."}
      </p>
      <dl className="dashboard-facts">
        <div>
          <dt>Recorded result</dt>
          <dd>
            {score(row)} · {row.completion} · {row.rating}
          </dd>
        </div>
        <div>
          <dt>Runtime / quantization</dt>
          <dd>
            {row.engine} {row.engineVersion} · {row.host} · {row.accelerator} ·{" "}
            {row.dtype}
          </dd>
        </div>
        <div>
          <dt>Output / allocated context</dt>
          <dd>
            {allocation(row.budget)} / {allocation(row.context)}
          </dd>
        </div>
        <div>
          <dt>Input target</dt>
          <dd>
            {allocation(row.inputTarget)}; prepared inputs remain separate
            below.
          </dd>
        </div>
        <div>
          <dt>Thinking</dt>
          <dd>{row.thinking}</dd>
        </div>
        <div>
          <dt>Declared hardware capacity</dt>
          <dd>
            {row.hardware}; RAM{" "}
            {metricRange(
              number(
                object(
                  row.evidence.declaredHardware ??
                    object(row.profile.execution).declaredHardware,
                ).osVisibleMemoryBytes,
              ) === null
                ? []
                : [
                    Number(
                      object(
                        row.evidence.declaredHardware ??
                          object(row.profile.execution).declaredHardware,
                      ).osVisibleMemoryBytes,
                    ) /
                      1024 ** 3,
                  ],
              "GiB",
            )}{" "}
            (declaration)
          </dd>
        </div>
        <div>
          <dt>Observed cache storage</dt>
          <dd>
            {metricRange(
              number(object(row.evidence.performance).cacheBytes) === null
                ? []
                : [
                    Number(object(row.evidence.performance).cacheBytes) /
                      1024 ** 2,
                  ],
              "MiB",
            )}{" "}
            (not process RAM)
          </dd>
        </div>
        <div>
          <dt>Peak process memory / thermal / SSD</dt>
          <dd>
            Unavailable in this catalog. Declared host capacity is not measured
            consumption.
          </dd>
        </div>
        <div>
          <dt>Reported readiness</dt>
          <dd>
            Cold{" "}
            {metricRange(
              number(object(row.evidence.performance).coldReadyMs) === null
                ? []
                : [Number(object(row.evidence.performance).coldReadyMs)],
              "ms",
            )}
            ; warm{" "}
            {metricRange(
              number(object(row.evidence.performance).warmReadyMedianMs) ===
                null
                ? []
                : [Number(object(row.evidence.performance).warmReadyMedianMs)],
              "ms",
            )}
          </dd>
        </div>
        <div>
          <dt>Artifact SHA-256</dt>
          <dd>
            {text(
              row.evidence.artifactSha256,
              "Unavailable in this catalog version",
            )}
          </dd>
        </div>
      </dl>
      <h3>Catalog responsibility assessments</h3>
      <p>
        Recorded-profile scope:{" "}
        {text(object(row.profile.currentQualification).contractStatus)}. These
        are the catalog’s assessments, not new ratings inferred from this case.
      </p>
      {Object.keys(
        object(object(row.profile.currentQualification).capabilities),
      ).length ? (
        <div
          className="dashboard-scroll"
          tabIndex={0}
          aria-label="Catalog responsibility assessments"
        >
          <table>
            <caption>Existing responsibility ratings and sample counts</caption>
            <thead>
              <tr>
                <th>Responsibility</th>
                <th>Recorded rating</th>
                <th>Recorded score</th>
                <th>Samples</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                object(object(row.profile.currentQualification).capabilities),
              ).map(([id, v]) => {
                const assessment = object(v);
                return (
                  <tr key={id}>
                    <th scope="row">{id}</th>
                    <td>{text(assessment.latestRating)}</td>
                    <td>
                      {assessment.latestRating === "UNMEASURED"
                        ? "Unmeasured"
                        : `${assessment.latestScore ?? "Unavailable"} / ${assessment.latestMaximum ?? "Unavailable"}`}
                    </td>
                    <td>
                      {text(assessment.sampleSize?.toString(), "Unavailable")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p>
          No responsibility ratings are recorded for this profile. Task
          discovery does not create one.
        </p>
      )}
      <h3>Recorded measurement records</h3>
      <p>
        Ranges summarize only the records for this task and budget. They are not
        pooled across machines. Case model time, pure generation and
        request-inclusive time retain different names. Missing fields are
        unavailable.
      </p>
      {!row.measurements.length ? (
        <p>No per-task measurements projected for this observation.</p>
      ) : (
        <div
          className="dashboard-scroll"
          tabIndex={0}
          aria-label="Measurement records"
        >
          <table>
            <caption>
              Measurements with source locations in the raw artifact
            </caption>
            <thead>
              <tr>
                <th>Kind / source</th>
                <th>Prepared input / allocation</th>
                <th>Generation / request</th>
                <th>Throughput / request throughput</th>
                <th>Preflight</th>
                <th>First reasoning / visible / tool</th>
                <th>Output / reasoning / visible tokens</th>
                <th>Termination</th>
              </tr>
            </thead>
            <tbody>
              {row.measurements.map((m, i) => {
                const metrics = object(m.metrics),
                  context = object(m.context);
                const value = (key: string, unit = "") =>
                  metricRange(
                    number(metrics[key]) === null ? [] : [Number(metrics[key])],
                    unit,
                  );
                return (
                  <tr key={i}>
                    <td>
                      {text(m.kind)}
                      <br />
                      {text(m.source)}
                    </td>
                    <td>
                      {text(context.inputTokens?.toString(), "Unavailable")} /{" "}
                      {text(
                        context.outputAllocation?.toString(),
                        "Unavailable",
                      )}
                      <br />
                      {text(m.counting, "Counting method unavailable")}
                    </td>
                    <td>
                      {value("generationMs", "ms")} /{" "}
                      {value("requestInclusiveMs", "ms")}
                      <br />
                      Case model: {value("modelMs", "ms")}
                    </td>
                    <td>
                      {value("tokensPerSecond", "tokens/s")} /{" "}
                      {value("requestInclusiveTokensPerSecond", "tokens/s")}
                    </td>
                    <td>{value("preflightMs", "ms")}</td>
                    <td>
                      {value("firstReasoningMs", "ms")} /{" "}
                      {value("firstVisibleMs", "ms")} /{" "}
                      {value("firstToolCallMs", "ms")}
                      <br />
                      Legacy first token: {value("firstTokenMs", "ms")}
                    </td>
                    <td>
                      {value("generatedTokens")} / {value("reasoningTokens")} /{" "}
                      {value("visibleOutputTokens")}
                    </td>
                    <td>{text(m.termination, "Unavailable")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <details>
        <summary>Case evidence, partial results and failures</summary>
        <pre>
          {pretty({
            observation: row.detail,
            failures: row.evidence.failures,
            limitations: row.evidence.qualificationLimitations,
            affectedCases: row.evidence.affectedCases,
            partial: row.evidence.partial,
            rescoring: row.evidence.rescoreEvidence,
            supersededBy: row.evidence.scoringSupersededBy,
          })}
        </pre>
      </details>
      <details>
        <summary>
          Declared, observed, independently verified and unavailable provenance
        </summary>
        {provenance.length ? (
          <pre>{pretty(provenance)}</pre>
        ) : (
          <p>
            No runtime provenance snapshot was recorded. Machine labels are not
            deployment attestation.
          </p>
        )}
      </details>
      <details>
        <summary>
          Exact model, runtime, evaluation and protocol conditions
        </summary>
        <pre>
          {pretty({
            profileId: row.profile.id,
            model: row.profile.model,
            execution: row.profile.execution,
            evaluation: row.profile.evaluation,
            observedProtocol: row.evidence.protocol,
            conditions: row.evidence.conditions,
            case: row.detail,
          })}
        </pre>
      </details>
      <details>
        <summary>Authoritative catalog qualification and scope</summary>
        <pre>{pretty(row.profile.currentQualification)}</pre>
      </details>
    </section>
  );
}
export function CapabilityDashboard() {
  const [catalog, setCatalog] = useState<Catalog>(),
    [error, setError] = useState(""),
    [source, setSource] = useState("Repository catalog"),
    [attempt, setAttempt] = useState(0);
  const [filters, setFilters] = useState<Filters>({}),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<string[]>([]),
    [inspect, setInspect] = useState<string>();
  const file = useRef<HTMLInputElement>(null),
    importEpoch = useRef(0),
    detailPanel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (inspect) {
      detailPanel.current?.focus();
      detailPanel.current?.scrollIntoView({ block: "start" });
    }
  }, [inspect]);
  useEffect(() => {
    const controller = new AbortController(),
      epoch = ++importEpoch.current;
    setError("");
    fetch(catalogUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok)
          throw Error(`Catalog request failed (${response.status})`);
        return response.json() as Promise<unknown>;
      })
      .then((value) => {
        if (epoch === importEpoch.current) {
          setCatalog(parseCatalog(value));
          setSource("Repository catalog");
          setSelected([]);
          setInspect(undefined);
          setPage(0);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted && epoch === importEpoch.current)
          setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      controller.abort();
      importEpoch.current++;
    };
  }, [attempt]);
  const rows = useMemo(() => (catalog ? observations(catalog) : []), [catalog]);
  const filtered = useMemo(
    () => filterObservations(rows, filters, query),
    [rows, filters, query],
  );
  const compared = useMemo(
    () => rows.filter((r) => selected.includes(r.id)),
    [rows, selected],
  );
  const warnings = useMemo(() => comparisonWarnings(compared), [compared]);
  const detail = rows.find((row) => row.id === inspect),
    pages = Math.max(1, Math.ceil(filtered.length / 25));
  function change(key: FilterKey, value: string) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(0);
  }
  async function importFile(value: File | undefined) {
    if (!value) return;
    const epoch = ++importEpoch.current;
    try {
      if (value.size > limits.maximumImportBytes)
        throw Error("Catalog exceeds the 32 MiB import limit.");
      const next = parseCatalog(JSON.parse(await value.text()));
      if (epoch !== importEpoch.current) return;
      setCatalog(next);
      setSource(`Imported: ${value.name} (not independently verified)`);
      setFilters({});
      setQuery("");
      setSelected([]);
      setInspect(undefined);
      setPage(0);
      setError("");
    } catch (e) {
      if (epoch === importEpoch.current)
        setError(
          (e instanceof Error ? e.message : String(e)) +
            (catalog
              ? " Previous catalog remains visible."
              : " No catalog is loaded."),
        );
    }
    if (file.current) file.current.value = "";
  }
  function download() {
    if (!catalog) return;
    const url = URL.createObjectURL(
      new Blob([pretty(catalog) + "\n"], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "model-runtime-catalog.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
  const filterGroup = (group: string) => (
    <div className="dashboard-filters">
      {filterDefinitions
        .filter((f) => f.group === group)
        .map((field) => (
          <label key={field.key}>
            {field.label}
            <select
              aria-label={field.label}
              value={filters[field.key as FilterKey] ?? ""}
              onChange={(e) => change(field.key as FilterKey, e.target.value)}
            >
              <option value="">All</option>
              {facetValues(rows, field.key as FilterKey).map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        ))}
    </div>
  );
  return (
    <main className="capability-dashboard">
      <header>
        <p className="eyebrow">RECORDED EVALUATION EVIDENCE</p>
        <h1>Model comparison &amp; capability dashboard</h1>
        <p>
          Compare demonstrated outcomes under explicit execution conditions.
          Discovery success, declared features and current qualification are
          distinct. Browsing this view does not load an inference model.
        </p>
        <a href={guideUrl} target="_blank" rel="noopener noreferrer">
          Dashboard guide (Markdown)
        </a>
      </header>
      <section className="ui-panel" aria-label="Catalog source">
        <h2>Capability catalog</h2>
        <p>
          {source} · {catalog?.generatorVersion ?? "Loading…"} ·{" "}
          {catalog?.profiles.length ?? 0} execution profiles · {rows.length}{" "}
          recorded observations
        </p>
        {catalog && (
          <p>
            Generated {catalog.generatedAt ?? "date unavailable"} · source
            revision {catalog.sourceRevision ?? "unavailable"}. This is a stored
            snapshot, not a live availability check.
          </p>
        )}
        <label>
          Import capability catalog
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void importFile(e.target.files?.[0])}
          />
        </label>{" "}
        <button
          className="ui-secondary"
          onClick={() => setAttempt((n) => n + 1)}
        >
          Reload repository catalog
        </button>{" "}
        <button className="ui-quiet" onClick={download} disabled={!catalog}>
          Download catalog
        </button>
        {error && <p role="alert">{error}</p>}
        {!catalog && !error && <p role="status">Loading catalog evidence…</p>}
      </section>
      {catalog && (
        <>
          <section className="ui-panel" aria-label="Evidence filters">
            <h2>Explore evidence</h2>
            <label>
              Search model, test, revision or artifact
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(0);
                }}
              />
            </label>
            {filterGroup("common")}
            <details>
              <summary>Runtime, hardware and resource conditions</summary>
              {filterGroup("conditions")}
            </details>
            <details>
              <summary>Purpose, qualification and historical evidence</summary>
              {filterGroup("history")}
            </details>
            <button
              className="ui-quiet"
              onClick={() => {
                setFilters({});
                setQuery("");
                setPage(0);
              }}
            >
              Reset filters
            </button>
            <p role="status" data-testid="observation-count">
              {filtered.length} matching observations · {compared.length}{" "}
              selected for comparison
            </p>
            <p>
              All recorded contracts are visible by default. A catalog profile
              status applies to that profile; an individual row does not grant a
              responsibility qualification.
            </p>
          </section>
          <section className="ui-panel" aria-label="Recorded observations">
            <h2>Recorded outcomes</h2>
            <p>
              Select up to four observations, then inspect their differences
              below. Raw links open the repository; offline users can inspect
              the recorded catalog details and local artifact paths.
            </p>
            {!filtered.length ? (
              <p>
                No observations match these conditions. This is unmeasured
                coverage, not a zero score. Reset filters to explore other
                conditions.
              </p>
            ) : (
              <div
                className="dashboard-scroll"
                tabIndex={0}
                aria-label="Observation results"
              >
                <table>
                  <caption>
                    Task evidence; no cross-model aggregate ranking
                  </caption>
                  <thead>
                    <tr>
                      <th>Compare</th>
                      <th>Model / runtime</th>
                      <th>Task / capability</th>
                      <th>Budget / context</th>
                      <th>Outcome</th>
                      <th>Evidence contract</th>
                      <th>Request latency</th>
                      <th>Generation throughput</th>
                      <th>Inspect</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.slice(page * 25, (page + 1) * 25).map((row) => (
                      <tr key={row.id}>
                        <td>
                          <input
                            type="checkbox"
                            aria-label={`Compare ${row.model} ${row.caseId}, budget ${row.budget}, ${row.purpose}, ${text(row.evidence.generatedAt)}`}
                            checked={selected.includes(row.id)}
                            disabled={
                              !selected.includes(row.id) && selected.length >= 4
                            }
                            onChange={(e) =>
                              setSelected((ids) =>
                                e.target.checked
                                  ? [...ids, row.id]
                                  : ids.filter((id) => id !== row.id),
                              )
                            }
                          />
                        </td>
                        <td>
                          {row.model}
                          <small>
                            {row.engine} / {row.host} / {row.dtype}
                            <br />
                            {row.machine} · thinking {row.thinking}
                          </small>
                        </td>
                        <td>
                          {row.caseId}
                          <small>
                            {row.category} ·{" "}
                            {row.difficulty === "Unknown"
                              ? "Difficulty unspecified"
                              : "Level " + row.difficulty}
                          </small>
                        </td>
                        <td>
                          {allocation(row.budget)}
                          <small>Context {allocation(row.context)}</small>
                        </td>
                        <td>
                          {score(row)}
                          <small>
                            {row.completion}
                            {row.kind === "role" ? " · " + row.rating : ""}
                          </small>
                        </td>
                        <td>
                          {row.purpose}
                          <small>
                            {row.contract}
                            <br />
                            {row.evidenceState}
                            <br />
                            Profile: {row.qualification}
                          </small>
                        </td>
                        <td>
                          <Metric
                            row={row}
                            name="requestInclusiveMs"
                            unit="ms"
                          />
                        </td>
                        <td>
                          <Metric
                            row={row}
                            name="tokensPerSecond"
                            unit="tokens/s"
                          />
                        </td>
                        <td>
                          <button
                            className="ui-secondary"
                            aria-label={`Inspect evidence for ${row.model} ${row.caseId} budget ${row.budget}`}
                            onClick={() => setInspect(row.id)}
                          >
                            Inspect evidence
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <div className="dashboard-pagination">
              <button
                className="ui-secondary"
                disabled={page === 0}
                onClick={() => setPage((n) => n - 1)}
              >
                Previous page
              </button>
              <span>
                Page {page + 1} of {pages}
              </span>
              <button
                className="ui-secondary"
                disabled={page + 1 >= pages}
                onClick={() => setPage((n) => n + 1)}
              >
                Next page
              </button>
            </div>
          </section>
          {!!compared.length && (
            <section className="ui-panel" aria-label="Selected comparison">
              <h2>Selected comparison</h2>
              <button className="ui-quiet" onClick={() => setSelected([])}>
                Clear comparison
              </button>
              <p>
                Selections remain explicit when filters change. Differences
                below prevent treating these as interchangeable qualifications
                or directly comparable timings.
              </p>
              {warnings.length ? (
                <ul aria-label="Comparison limitations">
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              ) : (
                <p>
                  No differences in the inspected fields. This is not
                  independent deployment attestation or statistical reliability
                  evidence.
                </p>
              )}
              <div
                className="dashboard-scroll"
                tabIndex={0}
                aria-label="Side-by-side comparison"
              >
                <table>
                  <caption>
                    Selected task observations, with original conditions
                  </caption>
                  <thead>
                    <tr>
                      <th>Condition</th>
                      {compared.map((r) => (
                        <th key={r.id}>
                          {r.model}
                          <br />
                          {r.caseId}
                          <br />
                          <button
                            className="ui-quiet"
                            aria-label={`Remove ${r.model} ${r.caseId} from comparison`}
                            onClick={() =>
                              setSelected((ids) =>
                                ids.filter((id) => id !== r.id),
                              )
                            }
                          >
                            Remove
                          </button>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Score", (r: Observation) => score(r)],
                      ["Recorded role rating", (r: Observation) => r.rating],
                      ["Completion", (r: Observation) => r.completion],
                      [
                        "Output budget",
                        (r: Observation) => allocation(r.budget),
                      ],
                      ["Context", (r: Observation) => allocation(r.context)],
                      ["Difficulty", (r: Observation) => r.difficulty],
                      [
                        "Purpose / scorer",
                        (r: Observation) => r.purpose + " / " + r.scorer,
                      ],
                      [
                        "Machine / declared hardware",
                        (r: Observation) => r.machine + " / " + r.hardware,
                      ],
                      ["Thinking", (r: Observation) => r.thinking],
                      [
                        "Prepared input",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "inputTokens", "context"),
                            "tokens",
                          ),
                      ],
                      [
                        "Generated output",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "generatedTokens"),
                            "tokens",
                          ),
                      ],
                      [
                        "Reported reasoning",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "reasoningTokens"),
                            "tokens",
                          ),
                      ],
                      [
                        "Reported visible output",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "visibleOutputTokens"),
                            "tokens",
                          ),
                      ],
                      [
                        "Request latency",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "requestInclusiveMs"),
                            "ms",
                          ),
                      ],
                      [
                        "Pure generation",
                        (r: Observation) =>
                          metricRange(metricValues(r, "generationMs"), "ms"),
                      ],
                      [
                        "Generation throughput",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "tokensPerSecond"),
                            "tokens/s",
                          ),
                      ],
                      [
                        "Request throughput",
                        (r: Observation) =>
                          metricRange(
                            metricValues(r, "requestInclusiveTokensPerSecond"),
                            "tokens/s",
                          ),
                      ],
                      [
                        "Preflight",
                        (r: Observation) =>
                          metricRange(metricValues(r, "preflightMs"), "ms"),
                      ],
                    ].map(([label, render]) => (
                      <tr key={String(label)}>
                        <th scope="row">{String(label)}</th>
                        {compared.map((row) => (
                          <td key={row.id}>
                            {(render as (r: Observation) => string)(row)}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">Evidence</th>
                      {compared.map((row) => (
                        <td key={row.id}>
                          <ArtifactLink path={row.artifact} />
                          <br />
                          <button
                            className="ui-secondary"
                            onClick={() => setInspect(row.id)}
                          >
                            Inspect selected evidence
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}
          {detail && (
            <div
              ref={detailPanel}
              tabIndex={-1}
              data-testid="evidence-detail-focus"
            >
              <Detail row={detail} />
            </div>
          )}
          <details className="ui-panel">
            <summary>
              Declared models without evaluation evidence (
              {catalog.declaredModelsWithoutEvidence.length})
            </summary>
            <p>These declarations establish no demonstrated capability.</p>
            <ul>
              {catalog.declaredModelsWithoutEvidence.map((m, i) => (
                <li key={i}>
                  {text(m.modelId)} · {text(m.revision)} · unmeasured
                </li>
              ))}
            </ul>
          </details>
          <details className="ui-panel">
            <summary>
              Excluded integration evidence (
              {catalog.excludedEvidence?.length ?? 0})
            </summary>
            <p>
              Excluded by the authoritative catalog, not silently removed or
              assigned zero.
            </p>
            <ul>
              {objects(catalog.excludedEvidence).map((e, i) => (
                <li key={i}>
                  <ArtifactLink path={text(e.artifact, "")} /> ·{" "}
                  {text(e.classification)} · {text(e.reason)}
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </main>
  );
}
