# Model comparison and capability dashboard

Open BML and choose **Model comparison**, or visit `/?view=dashboard`.
The view explores the authoritative `catalog/model-runtime-catalog.json` snapshot;
it does not load a model, probe a provider, execute tools or launch a benchmark.
The existing **Evaluate & build tests** view remains available independently.

## Find and inspect evidence

1. Search for a model, test identity, revision or artifact. Filter by capability or
   recorded responsibility, evaluation family and difficulty.
2. Expand **Runtime, hardware and resource conditions** to select engine, host,
   accelerator, machine, declared hardware, output allocation, context allocation,
   input target or thinking mode. Unknown values remain selectable.
3. Expand **Purpose, qualification and historical evidence** to select qualification,
   discovery or diagnostic evidence, scorer currency, superseded/stale records,
   profile status and completion state. Historical records are visible by default.
4. Select up to four task observations. The comparison retains the original scores
   and measurement names and explains incompatible conditions. Selections remain
   visible in the comparison when filters change; remove them individually or clear
   the comparison.
5. Choose **Inspect evidence**. Focus moves to details with measurement records,
   failures, partial results, exact configuration and provenance. Original raw run
   links open the repository. Local users can open the displayed artifact paths in
   their checkout without network access.

There is no aggregate intelligence ranking or routing recommendation. Capability
categories come from recorded reasoning fixtures or resolved test snapshots.
Responsibility ratings are the recorded catalog role evidence, not inferred
mappings from unrelated task success. A model with no matching observations is
unmeasured under those conditions. Missing observations do not become zero scores.

The stored catalog can be downloaded in its existing format. **Import capability
catalog** accepts schema-valid JSON up to 32 MiB; imported snapshots are explicitly
unverified and cannot activate models, tools or provider endpoints. Failed imports
leave the prior snapshot visible with an error. **Reload repository catalog**
restores the bundled snapshot. No database or persistent server is needed for the
built static application beyond ordinary static file hosting.

## Interpret comparison conditions

Model revision, runtime version, quantization, execution host, machine, reasoning
mode, task/fixture identity, difficulty, input target, allocated context, output
budget, scorer/evaluation revisions, purpose, sampling, execution policy, warm-up,
trial counts and measurement revision affect interpretation. Known differences
are disclosed; incomplete identity never establishes equivalence. Different model
or runtime conditions can be explored deliberately, but observed latency under
incompatible conditions is not a controlled performance comparison.

- **Recorded score / partial credit** is retained from the source projection. It is
  not rescored by the dashboard. A recorded zero is distinct from unavailable data.
- **Catalog profile status** applies to the execution profile. It must be read
  alongside scorer currency, configuration state, qualification scope and purpose.
  In particular, a historical contract marked `current` within its own recorded
  profile is not upgraded to the active scorer.
- **Discovery / diagnostics** can demonstrate narrow outcomes without granting
  overall responsibility qualification. External observations remain limited by
  deployment provenance even when the scored model response succeeded.
- **Superseded scoring / stale configuration / exclusions** remain inspectable.
  Excluded infrastructure observations do not enter qualifications and are not
  silently presented as model failures.
- **Declared / observed / independently verified / unavailable provenance** retain
  separate source snapshots. Runtime metadata is not deployment attestation.
- **Unmeasured / unsupported / partial / failed** are different states. Partial
  evaluations retain completed observations without implying complete coverage.

## Measurement meaning

The dashboard displays per-task records from the catalog, without pooling across
machines or selecting the best attempt. A displayed range is the minimum and
maximum of the explicitly matched records, with their count; it is not a new
qualification statistic or a confidence interval. Trial policies remain owned by
the evaluated contracts. Statistical reliability expansion is a later package.

Pure generation time/throughput, request-inclusive latency/throughput, token-count
preflight, first reasoning/visible/tool events, prepared input tokens and reported
reasoning/visible output usage remain separate where available. Legacy case model
and end-to-end times retain their original names. An old TTFT field is not relabeled
as first visible or first reasoning timing. Missing token splits stay unavailable.
Prepared input, nominal input target, runtime context and reserved output are
separate quantities. Inspection readiness is not independent model loading time.

Measured cache storage is not process RAM. Declared machine RAM is capacity, not
consumption. The current catalog has no linked process-memory, thermal or SSD
telemetry: those fields display **Unavailable**. Existing operational diagnostics
remain in their reports; WP2 does not invent attribution or add another collection
pipeline. Other limitations include sparse trials, absent measurement revisions,
legacy missing fixture identity, external observed-only provenance, and raw links
requiring repository access when not using local files.

## Authoritative data and reproduction

Catalog generator v9 adds presentation-only observation fields: artifact digest,
original suite/completion/failures, recorded production scale, performance records,
finite generation/case measurement projections, warm-up conditions and resolved
collection metadata. Execution profile IDs, existing qualifications, exclusions and
historical raw artifacts are preserved. The schema remains version 1 with additive
optional fields; older v1 catalogs display missing measurements as unavailable.
The dashboard validates the authoritative schema, rejects duplicate profile IDs,
and only creates raw links within this repository's run-artifact directory.

Reproduce the shipped snapshot using the same model-card selection:

```sh
pnpm benchmark:catalog:materialize -- --additional-cards-dir experiments/mini-comparison/qwen3-4b --source-revision <generator-source-revision>
pnpm benchmark:catalog:check
```

The additional directory preserves the previously published experimental Qwen3-4B
declaration; it does not activate that model in `testing`. Use the stored catalog's
`sourceRevision` when reproducing its metadata. The check command does not write
artifacts and fails on stale derived output. Ordinary materialization and runner
commands retain their existing selections and semantics.

Dashboard verification covers deterministic filters/comparison interpretation,
legacy/missing evidence, invalid imports, catalog projection invariance and
reproduction, browser desktop/mobile/keyboard workflows and no-inference browsing.
See the [implementation verification report](worklog/2026-12-13-capability-dashboard.md)
for executed results. No model benchmark
campaign is rerun solely to expose existing evidence.

Imported snapshots also have UI-only limits on nesting, values, profiles, evidence,
observations and measurement records (see `capability-dashboard/limits.json`). These
limits protect the viewer; they do not change evaluation budgets, runtime capacity,
scorers or the authoritative catalog schema. Oversized snapshots fail visibly and
can be reduced using ordinary catalog source selection.
