import { useEffect, useMemo, useRef, useState } from "react";
import guideUrl from "../../../docs/CAPABILITY-DASHBOARD.md?url";
import catalogUrl from "../../../catalog/model-runtime-catalog.json?url";
import limits from "./limits.json";
import filterDefinitions from "./filters.json";
import {
  comparisonWarnings,
  facetValues,
  filterObservations,
  metricRange,
  metricValues,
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
import { pretty, allocation, score, ArtifactLink } from "./presentation";
import { EvidenceDetails } from "./EvidenceDetails";
import { Comparison } from "./Comparison";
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
                          <small>Variant {row.variant} · Guidance {row.guidance}</small>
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
                            aria-label={`Inspect evidence for ${row.model} ${row.caseId} variant ${row.variant} budget ${row.budget}`}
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
            <Comparison
              compared={compared}
              warnings={warnings}
              onClear={() => setSelected([])}
              onRemove={(id) =>
                setSelected((ids) => ids.filter((value) => value !== id))
              }
              onInspect={setInspect}
            />
          )}
          {detail && (
            <div
              ref={detailPanel}
              tabIndex={-1}
              data-testid="evidence-detail-focus"
            >
              <EvidenceDetails row={detail} />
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
