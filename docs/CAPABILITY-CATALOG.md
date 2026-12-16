> Current integrity, configuration and provenance contract: [benchmark integrity correction](BENCHMARK-INTEGRITY.md). Historical examples retain their original evaluation conditions.

# Unified model capability catalog contract

## Purpose

Publish one generated, versioned `model-capability-catalog.json` for consumers such as Pantheon. It aggregates all tested model/runtime/hardware combinations and may include declared but untested model specifications, clearly separated from evidence.

The catalog is a **derived artifact**, not a manually edited source of truth. Source data remains in model cards, benchmark run artifacts, and optional runtime discovery records. No large model inventories belong in implementation source files.

## Conceptual schema

- `schemaVersion`, `generatedAt`, `generatorVersion`, source revision and evidence provenance.
- `models`: stable model identity, upstream revision, family, artifact/quantization identifiers, declared capabilities, and provenance.
- `deployments`: runtime type, wire protocol, compatible adapter version, supported features, effective settings and machine/environment identifiers; exclude private endpoint URLs and secrets from distributable exports.
- `benchmarkRuns`: immutable evidence references, suite/scorer versions, measured metrics with units, observed failures, resource usage, and result status.
- `capabilityAssessments`: task/role qualifications linked to the exact supporting run IDs, sample sizes, confidence/uncertainty and qualification method.

A model with no run evidence can have declared metadata but cannot be labeled benchmark-qualified. Preserve multiple runs rather than replacing them with a single universal rating. Unknown is distinct from unsupported and failed.

## Consumer boundary

BML reports observations and reproducible derived qualifications. Pantheon decides model routing, reliability thresholds, and task decomposition. Aether receives a selected execution profile and relevant capability requirements; it does not need to scan all model cards or own the catalog.

Export generation should be deterministic for identical source inputs (apart from explicitly recorded generation metadata), schema-validated, and backward-compatible through explicit schema versioning. Missing evidence must be surfaced rather than invented.

## Hosted model evidence

Hosted API model runs require an explicit API model identifier, execution surface (raw API versus agent harness), token usage, latency, rate-limit/failure evidence, and pricing provenance when cost can be estimated. Do not present ChatGPT app behavior as equivalent to a raw API model benchmark. Hosted model card proposals may exist before an adapter, but must be marked non-runnable and excluded from active browser inventory.

## Token usage, pricing, and task-cost evidence

The optional version-1 [pricing and task-cost interchange contracts](COST-EVIDENCE.md)
now have public schemas. They do not populate or rewrite historical cost evidence.

Every benchmark result should record input, output, cached-input, reasoning, and other billable token categories when exposed, together with provider-reported totals, request count, elapsed time, runtime/model/deployment identity, and collection method. Missing categories are unknown, not zero. Locally measured token counts are estimates unless validated against the runtime tokenizer; do not compare estimated and provider-billed tokens as if identical.

Record pricing separately from measurements: pricing source, currency, effective date/version, input/output/cache rates, minimum charges if applicable, and whether a request was covered by a subscription or prepaid quota. Never infer marginal API cost from a ChatGPT subscription. Derived cost includes an explicit formula and pricing snapshot; local inference should report hardware, energy and resource measurements separately rather than pretend it has API token charges.

Expose observed cost-per-successful-task and distributions across repeated attempts, not only average cost per request. Include failed-attempt and retry costs in end-to-end task cost. Aether receives the selected execution profile and relevant cost evidence; Pantheon applies budgets and routing policy. Benchmark evidence is not a guaranteed quote for an arbitrary future task.

## Standardized coding workload

Maintain versioned, immutable benchmark fixtures independent of runtime adapters. Start with two related profiles: (1) single-turn coding challenge with identical source, instructions, output contract and deterministic tests; (2) bounded agentic coding challenge with controlled tools, filesystem fixture, execution limits and end-to-end acceptance tests. Record task ID/version, input digest, scoring version, tool permissions, context budget, attempt count and all token/cost metrics. Do not combine the two profiles into one ranking.

A representative TypeScript challenge should include a real bug and a small feature extension with contract-preserving tests. Challenge fixtures and expected outputs must live in data/fixture files, not executable model-card lists. Preserve identical semantics across runtimes, while recording differences in available tooling and context. Run multiple trials when making reliability claims.

## Implemented materialized catalog

BML now materializes `catalog/model-runtime-catalog.json` directly from:

- active model cards under `testing/*.json`;
- immutable benchmark artifacts under `docs/benchmarks/runs/*.json`.

Run:

```sh
pnpm benchmark:catalog:materialize
```

Successful browser and Node benchmark CLI runs also refresh the catalog automatically after writing their raw artifact and Markdown summary.

### Execution profile identity

The durable catalog unit is one effective model execution profile:

```text
model + upstream revision
+ engine + engine version
+ host/execution surface
+ accelerator/backend
+ dtype/quantization
+ compatibility/protocol profile
```

Machine identity is **not** part of execution-profile identity. The same profile may accumulate observations from multiple machines. Performance measurements remain grouped by machine so latency, readiness, and resource data are never averaged across dissimilar hardware.

Current Transformers.js artifacts materialize as separate browser and Node profiles. Future runtime adapters may introduce other engine and host values without changing the conceptual contract.

### Incremental evidence and qualification

Raw benchmark artifacts are immutable evidence and are never replaced by the catalog.

Repeated runs of the same execution profile accumulate under one catalog profile. Current production statistics use the median/minimum/maximum of observations from the current scorer revision rather than retaining the luckiest run.

When a newer scorer revision appears for a profile, only observations from that scorer revision contribute to `currentQualification`. Older evidence remains referenced under `supersededEvidence`; it is not deleted or mixed into the current score.

This allows benchmark evolution without rerunning the entire model inventory. Only profiles or capability dimensions requiring fresh evidence need to be rerun.

Role capability entries preserve observed ratings, sample counts, and rating distributions. The catalog does not invent a new universal capability score beyond the deterministic qualifications already present in benchmark evidence.

The current model card is the authority for the executable protocol/configuration exposed to consumers. Raw artifacts preserve the protocol actually observed during each run. If the current card's effective protocol no longer matches the available evidence for that profile, `currentQualification.status` becomes `stale-config` and the stale artifact references are reported under `staleConfigurationEvidence`. The old benchmark remains historical evidence but must not be treated as qualification of the new runtime configuration.

### Consumer boundary

The materialized catalog is the compact current view intended for downstream systems. Consumers do not need to parse BML's raw benchmark artifacts or model cards.

BML owns evidence and qualification. Pantheon may use the catalog for routing and selection policy. Aether can consume a selected execution profile plus its relevant runtime requirements/evidence when its runtime registry is implemented.

The generated file is derived state and must not be hand-edited. Its schema is `schemas/model-runtime-catalog.schema.json`.

## Delivery

Add a catalog export command after the schema and runtime adapter contract are validated. Keep generated catalog artifacts separate from authoritative model cards and raw benchmark evidence. This is a planned interface, not an implemented exporter.

## Invalid integration evidence

Catalog generator v2 reads optional schema-v1 `catalog/evidence-exclusions.json` annotations. Each exclusion names an exact raw artifact, an infrastructure/adapter/harness failure classification, and a concrete reason. Matched exclusions appear in `excludedEvidence` and do not contribute to qualifications. Raw files stay unchanged. Corrected integration runs provide replacement evidence under the existing scorers. Exclusions must not be used to hide model-quality failures.


### Extended qualification identity (catalog v5)

New `batch-evidence-v4` profiles also distinguish evaluation/scorer revisions,
purpose, selected fixtures/tests, output allocation, runtime allocated context,
reasoning/offload settings, dependency, action policy and measurement revision.
Schema-17 multi-budget evidence materializes one budget view per profile; role
projections must be recorded for that budget, otherwise they remain unqualified.
Discovery and partial observations never grant complete qualification. External
metadata remains provenance-limited, including when locally inspected successfully.

Advanced rescoring uses `pnpm benchmark:browser-ai:rescore -- --advanced <original>`.
It preserves originals and publishes digest-linked derived artifacts; `--verify`
replays them without inference. Catalog generation verifies the parent digest and
original manifest before marking its scoring superseded. Historical qualification
is labeled with its recorded contract and is not upgraded to the active scorer.
Actual case points and retained evidence remain inspectable in both observations.
Repeated `--additional-cards-dir` selects existing declarative experimental cards
without changing the active `testing` inventory. The extended Mini report and
campaign README record exact materialization/reproduction commands and source SHA.


### Independent reasoning evidence (catalog v6)

Schema-18 `advanced-reasoning` observations use their own active scorer, generator,
fixture/variant/partition and capability/difficulty dimensions. The legacy
`activeScorerRevision` remains supported; `activeScorerRevisions` records the active
contract per gauntlet. New evidence exposes case outcomes, prepared input counts,
output usage and observed qualification coverage without inventing old production
or advanced scores. Multi-budget artifacts remain separated by budget. Discovery,
partial evidence and external provenance limitations retain their qualification
restrictions. `currentQualification.gauntlets` labels observed coverage alongside
deployment status; it does not grant autonomous authority.

## Reasoning operational identity

Catalog generator v7 includes runtime `capacity`, `timeouts` and declared hardware in schema 18 reasoning profiles'
execution identity and exposes those conditions in the generated projection.
Changing an input-processing floor or idle deadline cannot silently combine two
reasoning conditions even when an operator reuses a configuration ID. Schema 17
and earlier identities retain their original construction. Hardware declarations
remain declarations, not independent deployment attestation. This is a catalog
projection correction; it changes no fixtures, scorer results or raw artifacts.


A reasoning observation without a completed generation reports `outputTokens: null`,
not a measured zero. When completed generations precede a failure, their retained
output usage remains available alongside the partial completion status.

## Declarative test collections

Generator v8 projects schema-19 collection evidence under `testCollection` /
`testCollections`. Resolved card digests, scorer revisions, selected gauntlet,
variant, budget, completion, partial credit and failures remain independently
identifiable. Collection diagnostics and local qualifications do not grant
canonical roles. Execution host is separate from the selected external inference
runtime. A missing flattened protocol field can be recovered from the immutable
candidate snapshot when present; unavailable metadata is not invented. Per-candidate runtime provenance is retained with its declared, observed, independently verified and unavailable distinctions. The
prepublication host-metadata exclusion is documented in the authoring verification
report. Historical raw observations are unchanged.


## Comparison dashboard (generator v9)

The read-only [dashboard](CAPABILITY-DASHBOARD.md) consumes this same materialized
catalog. Additive observation fields retain recorded timing/token measurements,
artifact digests, completion/failures and resolved test metadata. Case aggregates
and generation measurements keep distinct names; qualifiers and profile identities
are unchanged. Missing operational telemetry remains unavailable.
