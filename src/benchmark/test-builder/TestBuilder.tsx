import { useEffect, useMemo, useRef, useState } from "react";
import inventory from "../../../generated/test-inventory.json";
import template from "../../../test-cards/collections/authoring-examples/example-exact.json";
import {
  assertCard,
  assertPublishedIdentity,
  validateCard,
  validateCollection,
  scoreAnswer,
  key,
  digest,
  resolveGauntlet,
  schemas,
  type TestCard,
  type TestGauntlet,
} from "../test-cards/core.mjs";
import {
  effectivePreview,
  previewTestRun,
  runTestCollection,
  reasoningFixture,
} from "../test-cards/execution";
import { scoreReasoning } from "../gauntlets/reasoning/validators";
import { BROWSER_AI_BENCHMARK_CANDIDATES } from "../candidates";
import { parseBrowserModelCard } from "../modelCards";
import { BenchmarkWorkerClient } from "../workerClient";
import {
  ExternalBenchmarkRuntimeClient,
  validateExternalRuntime,
} from "../externalRuntimeClient";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
import type { ExternalRuntimeConfig } from "../types";
import { ConversationEditor } from "./ConversationEditor";
import "./testBuilder.css";
const gauntletFiles = import.meta.glob(
  "../../../gauntlets/collections/*.json",
  { eager: true, import: "default" },
) as Record<string, TestGauntlet>;
const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const builtin = inventory.map((row) => assertCard(row.card));
function download(value: unknown, name: string) {
  const url = URL.createObjectURL(
    new Blob([pretty(value) + "\n"], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
export function TestBuilder({
  disabled = false,
  onBusyChange,
}: {
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [sourceNames, setSourceNames] = useState<Record<string, string>>({});
  const [folderFilter, setFolderFilter] = useState("");
  const [collection, setCollection] = useState<TestCard[]>([]),
    [text, setText] = useState(pretty(template)),
    [query, setQuery] = useState(""),
    [level, setLevel] = useState(""),
    [membership, setMembership] = useState(""),
    [partition, setPartition] = useState("");
  const [answer, setAnswer] = useState("READY"),
    [manual, setManual] = useState<unknown>(),
    [status, setStatus] = useState("Authoring does not load a model."),
    [busy, setBusy] = useState(false),
    [evidence, setEvidence] = useState<unknown>();
  const [selected, setSelected] = useState<string[]>([]),
    [gauntletText, setGauntletText] = useState(""),
    [gauntletResult, setGauntletResult] = useState(""),
    [coverage, setCoverage] = useState(""),
    [threshold, setThreshold] = useState(1);
  const [modelId, setModelId] = useState(
      BROWSER_AI_BENCHMARK_CANDIDATES[0]!.id,
    ),
    [modelCard, setModelCard] = useState(""),
    [runtimeText, setRuntimeText] = useState(""),
    [budget, setBudget] = useState(256),
    [variant, setVariant] = useState("reference");
  const client = useRef<BenchmarkRuntimeClient | null>(null),
    abort = useRef<AbortController | null>(null);
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  useEffect(
    () => () => {
      abort.current?.abort();
      client.current?.cancel();
      client.current?.terminate();
    },
    [],
  );
  const parsed = useMemo(() => {
    try {
      const value: unknown = JSON.parse(text);
      const issues = validateCard(value);
      const shape = value as Partial<TestCard>;
      const editable =
        shape &&
        typeof shape === "object" &&
        typeof shape.id === "string" &&
        typeof shape.title === "string" &&
        typeof shape.description === "string" &&
        typeof shape.revision === "number" &&
        typeof shape.difficulty === "number" &&
        Array.isArray(shape.categories) &&
        shape.categories.every((c) => typeof c === "string") &&
        shape.scoring &&
        Array.isArray(shape.scoring.rules) &&
        shape.scoring.rules.every(
          (r) => r && typeof r === "object" && typeof r.primitive === "string",
        ) &&
        shape.input &&
        ((shape.input.kind === "engineering" && Array.isArray((shape.input as unknown as {stages:unknown[]}).stages)) || (shape.input.kind === "legacy" &&
          Array.isArray(shape.input.fragments)) ||
          (shape.input.kind === "conversation" &&
            Array.isArray(shape.input.turns) &&
            shape.input.turns.every(
              (t) =>
                Array.isArray(t) &&
                t.every(
                  (m) =>
                    m &&
                    typeof m.role === "string" &&
                    typeof m.content === "string",
                ),
            )));
      return {
        value: issues.length ? null : assertCard(value),
        draft: editable ? (shape as TestCard) : null,
        issues,
      };
    } catch (e) {
      return { value: null, draft: null, issues: [message(e)] };
    }
  }, [text]);
  const sourceOf = (card: TestCard) =>
    inventory.find((r) => key(r.card) === key(card))?.source ??
    sourceNames[key(card)] ??
    "drafts/" + card.id + ".json";
  const cards = [...builtin, ...collection],
    allGauntlets = Object.values(gauntletFiles);
  const visible = cards.filter(
    (c) =>
      (!query ||
        [c.id, c.title, sourceOf(c), ...c.categories, ...c.tags]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase())) &&
      (!folderFilter || sourceOf(c).startsWith(folderFilter + "/")) &&
      (!level || c.difficulty === Number(level)) &&
      (!partition || c.partition === partition) &&
      (!membership ||
        allGauntlets
          .find((g) => g.id === membership)
          ?.tests.some((r) => key(r) === key(c))),
  );
  const update = (change: Partial<TestCard>) => {
    if (parsed.draft) setText(pretty({ ...parsed.draft, ...change }));
  };
  const action = async (fn: () => unknown | Promise<unknown>) => {
    try {
      await fn();
    } catch (e) {
      setStatus(message(e));
    }
  };
  const current = parsed.value;
  const [publicationIssue, setPublicationIssue] = useState("");
  useEffect(() => {
    let active = true;
    setPublicationIssue("");
    if (current)
      void assertPublishedIdentity(current).catch((e) => {
        if (active) setPublicationIssue(message(e));
      });
    return () => {
      active = false;
    };
  }, [current]);
  const addDraft = () => {
    if (!current) throw new Error("Correct validation errors first");
    const rest = collection.filter((c) => key(c) !== key(current)),
      next = [...rest, current];
    const issues = validateCollection([...builtin, ...next]);
    if (issues.length) throw new Error(issues.join("; "));
    setCollection(next);
    setStatus(
      `Added ${key(current)} to imported/draft collection; not automatically selected for execution.`,
    );
  };
  const duplicate = () => {
    if (!current) return;
    setText(
      pretty({
        ...current,
        id: current.id + "-copy",
        revision: 1,
        publication: "draft",
        partition: "development",
        purposes: ["diagnostic", "discovery"],
      }),
    );
    setStatus(
      "New draft identity. Review inputs, scoring and dependencies before use.",
    );
  };
  const exportCard = () => {
    if (!current) throw new Error("Correct validation errors before export");
    download(current, current.id + ".r" + current.revision + ".json");
  };
  const importFiles = async (files: FileList | null) => {
    const incoming: TestCard[] = [],
      sources: Record<string, string> = {};
    const selectedFiles = Array.from(files ?? []).filter((f) =>
      f.name.endsWith(".json"),
    );
    if (
      selectedFiles.length > 2048 ||
      selectedFiles.reduce((sum, f) => sum + f.size, 0) > 32 * 1024 * 1024
    )
      throw new Error("Import exceeds bounded collection file/byte limits");
    for (const file of selectedFiles) {
      if (file.size > 2 * 1024 * 1024)
        throw new Error("Import exceeds 2 MiB per file");
      const value: unknown = JSON.parse(await file.text());
      if (
        value &&
        typeof value === "object" &&
        "tests" in value &&
        !("input" in value)
      ) {
        setGauntletText(pretty(value));
        continue;
      }
      for (const valueCard of Array.isArray(value) ? value : [value]) {
        const card = assertCard(valueCard);
        incoming.push(card);
        sources[key(card)] = file.webkitRelativePath || file.name;
      }
    }
    if (collection.length + incoming.length > 1024)
      throw new Error("Imported collection exceeds 1024 cards");
    const next = [...collection, ...incoming],
      issues = validateCollection([...builtin, ...next]);
    if (issues.length) throw new Error(issues.join("; "));
    setCollection(next);
    setSourceNames((previous) => ({ ...previous, ...sources }));
    if (incoming[0]) setText(pretty(incoming[0]));
    setStatus(
      `Imported ${incoming.length} cards as custom data. Execution requires explicit selection.`,
    );
  };
  const saveFolder = async () => {
    if (!current) throw new Error("Correct validation errors first");
    const picker = (
      window as unknown as {
        showDirectoryPicker?: (options: { mode: string }) => Promise<{
          getFileHandle: (
            name: string,
            options: { create: boolean },
          ) => Promise<{
            createWritable: () => Promise<{
              write: (text: string) => Promise<void>;
              close: () => Promise<void>;
              abort: () => Promise<void>;
            }>;
          }>;
        }>;
      }
    ).showDirectoryPicker;
    if (!picker) {
      exportCard();
      setStatus(
        "Folder saving is unavailable here. Place the exported card in your selected test collection.",
      );
      return;
    }
    const folder = await picker({ mode: "readwrite" }),
      file = await folder.getFileHandle(
        current.id + ".r" + current.revision + ".json",
        { create: true },
      ),
      writer = await file.createWritable();
    try {
      await writer.write(pretty(current) + "\n");
      await writer.close();
    } catch (e) {
      await writer.abort();
      throw e;
    }
    setStatus(
      "Saved into the folder selected in the browser. Existing files with that name are replaced by this explicit save.",
    );
  };
  const selectedCards = () => {
    const items = cards.filter((c) => selected.includes(key(c)));
    if (!items.length) throw new Error("Select tests for the gauntlet");
    return items;
  };
  const compose = async () => {
    const items = selectedCards();
    const gauntlet: TestGauntlet = {
      schemaVersion: 1,
      id: "custom-gauntlet",
      revision: "1",
      title: "Custom gauntlet",
      purpose: "Locally authored capability collection",
      tests: await Promise.all(
        items.map(async (c) => ({
          id: c.id,
          revision: c.revision,
          digest: await digest(c),
          required: true,
        })),
      ),
      qualification: {
        minimumRatio: threshold,
        categories: coverage
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        difficulties: [],
        allowCriticalFailures: false,
      },
    };
    await resolveGauntlet(gauntlet, cards);
    setGauntletText(pretty(gauntlet));
    setGauntletResult(
      "Composition validated. Local qualification does not establish canonical benchmark authority.",
    );
  };
  const exportPlan = () => {
    if (!gauntletText) throw new Error("Create a gauntlet first");
    download(
      {
        schemaVersion: 1,
        id: "custom-test-plan",
        cardsDir: "testing",
        purpose: "discovery",
        suites: ["tests"],
        tests: {
          folder: "test-cards/collections/custom",
          gauntlet: "gauntlets/collections/custom-gauntlet.json",
        },
        execution: {
          runtime: ["node"],
          mode: "headless",
          cache: "reuse",
          trials: 1,
          maxJobs: 100,
        },
        matrix: { maxNewTokens: [budget] },
        output: {
          retainTranscripts: true,
          publishCatalog: true,
          directory: "docs/benchmarks/runs",
        },
      },
      "custom-test-plan.json",
    );
    setStatus(
      "Place cards in test-cards/collections/custom, the exported gauntlet at its plan path, and the plan in plans/. Adjust model cards/runtime profile before execution.",
    );
  };
  const run = async () => {
    if (!current || busy || disabled) return;
    setBusy(true);
    setEvidence(undefined);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const candidate = modelCard.trim()
        ? parseBrowserModelCard(JSON.parse(modelCard), "Test Builder model")
            .candidate
        : BROWSER_AI_BENCHMARK_CANDIDATES.find((c) => c.id === modelId)!;
      const runtime = runtimeText.trim()
        ? (JSON.parse(runtimeText) as ExternalRuntimeConfig)
        : undefined;
      if (runtime) validateExternalRuntime(runtime);
      if (candidate.backend !== "webgpu" && !runtime)
        throw new Error(
          "Select an operator-owned runtime profile for this external model",
        );
      const selection = {
        cards: [
          ...builtin.filter((c) => key(c) !== key(current)),
          ...collection.filter((c) => key(c) !== key(current)),
          current,
        ],
        ids: [key(current)],
        variants: [variant],
      };
      const conditions = {
        selection,
        budget,
        purpose: "diagnostic" as const,
        runtime: runtime ? ("external" as const) : ("browser" as const),
        ...(runtime ? { externalRuntime: runtime } : {}),
      };
      const preview = await previewTestRun(conditions);
      if (preview.knownIncompatibilities.length)
        throw new Error(preview.knownIncompatibilities.join("; "));
      setStatus(
        "Running a diagnostic; imported cards cannot grant canonical qualification.",
      );
      const result = await runTestCollection({
        ...conditions,
        candidates: [candidate],
        machine: "browser-test-builder",
        benchmarkRevision:
          import.meta.env.VITE_BML_REVISION ?? "unavailable-browser-build",
        signal: controller.signal,
        progress: setStatus,
        clientFactory: () => {
          const c = runtime
            ? new ExternalBenchmarkRuntimeClient(runtime)
            : new BenchmarkWorkerClient((phase, detail) =>
                setStatus(detail ?? phase),
              );
          client.current = c;
          return c;
        },
      });
      setEvidence(result);
      setStatus(
        "Diagnostic completed. Inspect completion and failure classifications in the evidence.",
      );
    } catch (e) {
      setStatus(message(e));
    } finally {
      client.current = null;
      abort.current = null;
      setBusy(false);
    }
  };
  let visiblePreview: unknown;
  try {
    visiblePreview = current ? effectivePreview(current, variant) : null;
  } catch (e) {
    visiblePreview = { error: message(e) };
  }
  return (
    <section
      className="ui-panel test-builder"
      aria-labelledby="test-builder-title"
      id="test-builder"
    >
      <header>
        <h2 id="test-builder-title">Test Builder</h2>
        <p>
          Browse, author, validate and run the same declarative cards used by
          the CLI.
        </p>
        <nav>
          <a href="https://github.com/jasonmcalpin/browser-model-lab/blob/main/docs/TESTING.md">
            Test inventory
          </a>{" "}
          ·{" "}
          <a href="https://github.com/jasonmcalpin/browser-model-lab/blob/main/docs/TEST-AUTHORING.md">
            Authoring guide
          </a>
        </nav>
      </header>
      <p role="status" aria-live="polite">
        {status}
      </p>
      <div className="test-builder-layout">
        <aside aria-label="Test inventory">
          <label>
            Search tests
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Name, identity, category, tags"
            />
          </label>
          <label>
            Test folder
            <select
              aria-label="Test folder"
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
            >
              <option value="">All collections and folders</option>
              {[
                ...new Set(
                  cards
                    .map((c) => sourceOf(c).split("/").slice(0, -1).join("/"))
                    .filter(Boolean),
                ),
              ]
                .sort()
                .map((folder) => (
                  <option key={folder}>{folder}</option>
                ))}
            </select>
          </label>
          <label>
            Difficulty
            <select
              aria-label="Difficulty"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="">All levels</option>
              {[1, 2, 3, 4].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Gauntlet membership
            <select
              aria-label="Gauntlet membership"
              value={membership}
              onChange={(e) => setMembership(e.target.value)}
            >
              <option value="">All gauntlets</option>
              {allGauntlets.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Fixture partition
            <select
              aria-label="Fixture partition"
              value={partition}
              onChange={(e) => setPartition(e.target.value)}
            >
              <option value="">All partitions</option>
              {["reference", "development", "held-out", "diagnostic"].map(
                (p) => (
                  <option key={p}>{p}</option>
                ),
              )}
            </select>
          </label>
          <p>
            {visible.length} tests · {collection.length} imported/draft
          </p>
          <ul className="test-builder-list">
            {visible.map((c) => (
              <li key={key(c)}>
                <input
                  type="checkbox"
                  aria-label={`Include ${key(c)}`}
                  checked={selected.includes(key(c))}
                  onChange={(e) =>
                    setSelected((prev) =>
                      e.target.checked
                        ? [...prev, key(c)]
                        : prev.filter((id) => id !== key(c)),
                    )
                  }
                />
                <button
                  className="ui-secondary"
                  type="button"
                  onClick={() => {
                    setText(pretty(c));
                    setManual(undefined);
                  }}
                >
                  {key(c)} — {c.title}
                  <small>
                    {c.categories.join(", ")} · L{c.difficulty} · {c.partition}{" "}
                    · {builtin.includes(c) ? "built-in" : "custom"} ·{" "}
                    {sourceOf(c)}
                  </small>
                </button>
              </li>
            ))}
          </ul>
          <label>
            Import cards or gauntlet
            <input
              type="file"
              accept=".json,application/json"
              multiple
              onChange={(e) => void action(() => importFiles(e.target.files))}
            />
          </label>
          <label>
            Import test folder
            <input
              type="file"
              multiple
              {...{ webkitdirectory: "" }}
              onChange={(e) => void action(() => importFiles(e.target.files))}
            />
          </label>
          <button
            className="ui-secondary"
            onClick={() => download(collection, "test-collection.json")}
            disabled={!collection.length}
          >
            Export custom collection
          </button>
        </aside>
        <div>
          <div className="test-builder-actions">
            <button
              className="ui-secondary"
              onClick={() => {
                setText(pretty({ ...template, id: "my-test" }));
                setManual(undefined);
              }}
            >
              New test
            </button>
            <button
              className="ui-secondary"
              onClick={duplicate}
              disabled={!current}
            >
              Duplicate test
            </button>
            <button disabled={!current} onClick={() => void action(addDraft)}>
              Add to collection
            </button>
            <button disabled={!current} onClick={() => void action(exportCard)}>
              Export card
            </button>
            <button disabled={!current} onClick={() => void action(saveFolder)}>
              Save to selected folder
            </button>
          </div>
          <p>
            Published identities require a new revision when content changes.
            Draft edits remain custom; importing a card never activates it.
          </p>
          {parsed.draft && (
            <fieldset>
              <legend>Test metadata</legend>
              <label>
                Test identity
                <input
                  value={parsed.draft.id}
                  onChange={(e) => update({ id: e.target.value })}
                />
              </label>
              <label>
                Revision
                <input
                  type="number"
                  min="1"
                  value={parsed.draft.revision}
                  onChange={(e) => update({ revision: Number(e.target.value) })}
                />
              </label>
              <label>
                Title
                <input
                  value={parsed.draft.title}
                  onChange={(e) => update({ title: e.target.value })}
                />
              </label>
              <label>
                Description
                <textarea
                  aria-label="Description"
                  value={parsed.draft.description}
                  onChange={(e) => update({ description: e.target.value })}
                />
              </label>
              <label>
                Categories (comma separated)
                <input
                  key={key(parsed.draft)}
                  defaultValue={parsed.draft.categories.join(", ")}
                  onBlur={(e) =>
                    update({
                      categories: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </label>
              <label>
                Difficulty level
                <select
                  aria-label="Difficulty level"
                  value={parsed.draft.difficulty}
                  onChange={(e) =>
                    update({ difficulty: Number(e.target.value) })
                  }
                >
                  {[1, 2, 3, 4].map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </label>
            </fieldset>
          )}
          {parsed.draft && (
            <ConversationEditor
              card={parsed.draft}
              onChange={(card) => setText(pretty(card))}
            />
          )}
          <label>
            Declarative card JSON
            <textarea
              className="test-builder-json"
              aria-describedby="card-json-help"
              spellCheck={false}
              aria-label="Declarative card JSON"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <p id="card-json-help">
            Edit inputs, sources, multi-turn history, expected values, rule
            points/critical failures, finite generator parameters and execution
            requirements here. Only supported primitives are accepted.
          </p>
          <div role="alert">
            {publicationIssue && <p>{publicationIssue}</p>}
            {parsed.issues.length ? (
              <ul>
                {parsed.issues.map((issue, i) => (
                  <li key={i}>{issue}</li>
                ))}
              </ul>
            ) : (
              <p>Schema and card semantics valid.</p>
            )}
          </div>
          <details>
            <summary>Supported schema and scoring configuration</summary>
            <pre>{pretty(schemas.card)}</pre>
          </details>
          <details open>
            <summary>
              Model-visible input preview — excludes expected answers and oracle
              data
            </summary>
            <pre data-testid="model-visible-preview">
              {pretty(visiblePreview)}
            </pre>
          </details>
          <details>
            <summary>Scoring contract and maximum points (author only)</summary>
            <pre>{pretty(current?.scoring)}</pre>
          </details>
          <fieldset>
            <legend>Validate an example answer without a model</legend>
            <label>
              Example answer
              <textarea
                aria-label="Example answer"
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
              />
            </label>
            <button
              className="ui-secondary"
              disabled={!current||current.input.kind==="engineering"}
              onClick={() =>
                void action(() => {
                  if (!current) return;
                  setManual(
                    current.input.kind === "legacy" &&
                      current.input.family === "reasoning"
                      ? scoreReasoning(
                          reasoningFixture(current, variant),
                          answer,
                        )
                      : scoreAnswer(current, answer),
                  );
                })
              }
            >
              Check example answer
            </button>
            <pre data-testid="manual-score">
              {manual ? pretty(manual) : "No answer scored."}
            </pre>
          </fieldset>
          {current?.input.kind==="engineering"&&<p>Engineering projects can be authored and previewed here. Execute the exported plan with the Linux CLI and its verified workspace isolation; browser execution and manual answer-only scoring do not run project acceptance.</p>}
          <fieldset disabled={disabled || busy}>
            <legend>Diagnostic execution</legend>
            <label>
              Model
              <select
                aria-label="Model"
                value={modelId}
                onChange={(e) => setModelId(e.target.value)}
              >
                {BROWSER_AI_BENCHMARK_CANDIDATES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Imported model execution card (optional JSON)
              <textarea
                aria-label="Imported model execution card (optional JSON)"
                value={modelCard}
                onChange={(e) => setModelCard(e.target.value)}
                placeholder="Use an existing ArcanAI/BML model card"
              />
            </label>
            <label>
              Operator-selected external runtime profile (optional JSON)
              <textarea
                aria-label="Operator-selected external runtime profile (optional JSON)"
                value={runtimeText}
                onChange={(e) => setRuntimeText(e.target.value)}
                placeholder="Existing loopback llama.cpp runtime profile"
              />
            </label>
            <label>
              Output allocation
              <input
                type="number"
                min="1"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
              />
            </label>
            <label>
              Generator variant
              <select
                aria-label="Generator variant"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
              >
                {(current?.input.kind==="engineering"?["reference",...(current.input.variants??[]).map(v=>v.id)]:[
                  "reference",
                  "development",
                  "held-out",
                  "alternate",
                  "diagnostic",
                ]).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <button disabled={!current} onClick={() => void run()}>
              Run diagnostic test
            </button>
          </fieldset>
          <button
            className="ui-secondary"
            disabled={!busy}
            onClick={() => {
              abort.current?.abort();
              client.current?.cancel();
            }}
          >
            Cancel diagnostic
          </button>
          <button
            className="ui-secondary"
            disabled={!evidence}
            onClick={() => download(evidence, "test-builder-evidence.json")}
          >
            Export diagnostic evidence
          </button>
          {evidence !== undefined && (
            <details open>
              <summary>Diagnostic evidence and failure classification</summary>
              <pre data-testid="diagnostic-evidence">{pretty(evidence)}</pre>
            </details>
          )}
        </div>
      </div>
      <fieldset>
        <legend>Compose a reusable gauntlet</legend>
        <p>
          {selected.length} explicitly selected test references. Dependencies
          must also be selected.
        </p>
        <label>
          Required category coverage (comma separated)
          <input
            value={coverage}
            onChange={(e) => setCoverage(e.target.value)}
          />
        </label>
        <label>
          Minimum score ratio
          <input
            type="number"
            min="0"
            max="1"
            step="0.05"
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
          />
        </label>
        <button className="ui-secondary" onClick={() => void action(compose)}>
          Compose gauntlet
        </button>
        <label>
          Gauntlet JSON
          <textarea
            className="test-builder-json"
            aria-label="Gauntlet JSON"
            value={gauntletText}
            onChange={(e) => setGauntletText(e.target.value)}
          />
        </label>
        <button
          className="ui-secondary"
          onClick={() =>
            void action(async () => {
              const g: unknown = JSON.parse(gauntletText);
              await resolveGauntlet(g, cards);
              setGauntletResult(
                "Gauntlet references, dependencies, revisions and coverage valid.",
              );
            })
          }
        >
          Validate gauntlet
        </button>
        <button
          className="ui-secondary"
          onClick={() =>
            void action(async () => {
              const g: unknown = JSON.parse(gauntletText);
              await resolveGauntlet(g, cards);
              download(g, "custom-gauntlet.json");
            })
          }
        >
          Export gauntlet
        </button>
        <button
          className="ui-secondary"
          onClick={() => void action(exportPlan)}
        >
          Export evaluation plan
        </button>
        <p role="status">{gauntletResult}</p>
      </fieldset>
    </section>
  );
}
