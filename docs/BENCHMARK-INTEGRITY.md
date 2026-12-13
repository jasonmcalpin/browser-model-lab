# Benchmark integrity and configuration ownership

## Corrected contract

The existing browser AI suite is retained; no second gauntlet interpreter or provider serializer was added. `src/benchmark/fixtures/evaluation-policy.json` identifies revision `receipt-history-v3`. B3, B5 and B6 have fixture revision 2; other cases retain revision 1. Scorer revision remains `browser-ai-scorers-v2`: deterministic predicates, weights, prompt wording, horizons and semantic tasks are preserved. B3/B5/B6 now receive the evidence their tasks already specified.

Initial history consists of an explicit originating call and its associated receipt. The tool loop emits system, user, assistant call, then tool receipt, with deterministic fixture call IDs. Supplied calls describe prior context and do not count as new model actions. This preserves B3's stop-with-existing-evidence purpose, B5's hostile-receipt purpose and B6's empty-retrieval purpose. Native and prompted preparations both carry receipt content. Prepared invocation evidence is snapshotted and never repaired by indexing the original request.

ArcanAI owns native preparation, tokenizer formatting, provider parsing and runtime inspection. Dependency PRs [#23](https://github.com/jasonmcalpin/ArcanAI/pull/23), [#24](https://github.com/jasonmcalpin/ArcanAI/pull/24) and [#25](https://github.com/jasonmcalpin/ArcanAI/pull/25) are merged. BML pins `315445676841d31142acb9de9e9e4aab5ab45014`. The first makes native history explicit and immutable through profile preparation and exposes provider observations/token inspection. The second preserves native metadata through Transformers.js execution and uses identical tokenizer history for evidence rendering and generation. The third retains exposed string quantization, short runtime revision, speculation and sampling observations.

## Authoritative ownership and precedence

| Owner | Authoritative content | Interpreter / validation |
| --- | --- | --- |
| ArcanAI execution cards | Model identity/revision, advertised maximum context when known, model protocol, tokenizer formatting, reasoning defaults, generation defaults | ArcanAI; BML's existing bounded v3/v4 card bridge remains |
| Operator runtime profiles | Endpoint authorization, deployment model alias, plugin selection, allocated context, hardware, offload/speculation declarations, operational timeouts, expected observations, evidence references | `validateExternalRuntime`, `schemas/external-runtime.schema.json` |
| Existing evaluation fixtures | Prompts, initial histories, tool schemas, expected extraction/grounding/isolation answers, score weights/maxima, trial aggregation, required context, role thresholds and case revisions | `evaluationPolicy.ts`, finite existing scorer functions, `schemas/evaluation-policy.schema.json` |
| Evaluation plans | Card folder, suites, runtime profile, repetitions, permitted budget matrix and workload bounds | Existing plan validator and `--dry-run` |
| BML engine | Orchestration, trusted execution ceilings, median/majority arithmetic, lifecycle, evidence snapshots, failure attribution, catalog projection | TypeScript and existing CLI interpreters |

A plan selects a model card, runtime profile and suite. The suite fixes evaluation budgets/horizons unless its existing plan contract permits an axis; card defaults supply generation parameters; permitted request overrides are prepared by ArcanAI and recorded in invocation settings. Deployment context must fit the complete request. The runtime profile cannot silently override a suite's semantic task, turn horizon or scorer. Unsupported controls and unsupported plan axes fail visibly. No expression language, executable fixture hooks, automatic retries or fallback provider was introduced.

Production and diagnostic prompts now live in `fixtures/production.json`, `diagnostic.json`, `advanced.json`, `technical.json` and the character fixtures. `tools.json` owns tool schemas. `diagnosis.json` owns case-to-diagnosis mappings; `cases.json` owns case descriptors. `evaluation-policy.json` owns score weights, scale, trial counts, turn horizons, token caps, role thresholds and the historical invalidation rule. These files are included in new manifest definition snapshots. Existing vision fixture files and their finite scoring contract remain authoritative. Character Lab's editable experiment defaults and default model selection move to `fixtures/character-lab.json`; they are experiment defaults rather than new model defaults.

The review also classified literals that stay in code:

* Algorithmic: median indexing/division, majority rounding, token accumulation, unit conversions, JSON parsing and bounded evidence formatting.
* Protocol invariants: canonical message roles, field mappings, supported finite scorer/adapter IDs, native call/receipt associations, schema versions and provider plugin interfaces.
* Trusted limits: worker output ceilings (768 scored / 1536 character), plan job expansion ceilings, finite timeouts and finite evaluation execution ceilings. Data cannot raise these safety bounds.
* Explicit defaults: external plugin/inspection and discovery/total/idle timeouts are documented in `fixtures/external-runtime-defaults.json`. Plan job cap and browser process readiness/poll intervals remain CLI operational defaults, not model or scoring policy.
* Comparability constraints: this suite's 4096 minimum context and 16/256/512/768 budgets remain intentional revision-owned data. Existing CLI budget types/help describe that bounded suite, not a generic runtime context limit. Protocol conformance samples and parser predicates remain reviewed finite primitives, not model-specific performance policy.

No new deployment credentials, grants or services are provisioned. Endpoint selection, runtime startup and optional evidence references are operator-configured. The plugin is registered by trusted host code; profile strings cannot import modules or select arbitrary destinations. Browser/WebGPU remains the default. External authorization remains HTTP IPv4 loopback `/v1/`, with redirects rejected and credentials excluded from profile URLs. Additional provider plugins require explicit trusted registration in `externalRuntimeRegistration.ts`, with no benchmark-engine or scorer changes. No remote endpoints or additional providers were enabled.

## Context and runtime provenance

These quantities are distinct:

* `candidate.maxContextTokens`: optional model-advertised maximum; absent means unknown.
* Runtime profile `context`: context allocated per deployment slot.
* Evaluation `requiredContextTokens`: minimum required by this suite revision, currently 4096.
* Generation `contextUsage.inputTokens`: actual prepared input counted by the server tokenizer.
* `outputAllocation`: requested output cap; `outputTokens`: actual output usage.
* `totalConsumed`: input plus actual output, distinct from input plus reserved output allocation.

The generic runtime context type is a positive integer, not literal 4096. Initialization checks suite sufficiency and the advertised model maximum when available. ArcanAI's explicit llama.cpp inspection reads per-slot `/props` context; a declaration/observation mismatch is an adapter failure. Before generation, `/apply-template` uses the same wire serialization as generation and `/tokenize` counts special tokens in that prepared prompt. Input plus reserved output must fit. Provider input usage must agree with the preflight count; disagreement fails instead of accepting possible truncation. Providers without a registered exact counter cannot execute this strict contract yet. This limitation is explicit; estimated token lengths never silently substitute for qualification input accounting.

Every external client reports separate `declared`, `observed`, `independentlyVerified` and `unavailable` metadata. `/models` establishes only that the requested alias is listed. `/props` may expose context, model alias, quantization string or file-type identifier, build string/short commit, parallelism, speculation and default sampling claims. An endpoint's own response is observed, not independently verified. [The standard Models API](https://developers.openai.com/api/reference/resources/models) does not establish deployment artifact digests, quantization, accelerator, offload, binary identity or hardware. Those need a runtime-specific observer or independent deployment attestation, not guessed fields.

`expectedObserved` lets an operator require exact exposed attributes (for example `runtimeBuild`, `modelFileType`, `context` or `parallel`); absent or conflicting required values reject initialization. Model/context/parallel conflicts, contradictory observed short commits and supported sampling/speculation defaults are rejected automatically. The provider also rejects a response model that differs from the requested alias. Model hub revision and endpoint alias are separately recorded rather than assumed equivalent. Optional `deploymentEvidence` references and SHA-256 values remain operator declarations; their presence does not verify the linked bytes or running process. The implementation does not claim an independent attestation verifier. External readiness re-inspection does not claim a model-cache reload (`cacheReload` remains `not-run`). Consequently external observations are explicitly `provenance-limited` in the catalog and cannot establish a fully verified execution-profile qualification. This includes old external artifacts.

Reasoning control, artifact/binary digests, hardware and offload remain declared or unavailable where the protocol cannot establish them; exposed quantization/speculation/sampling claims remain observations. Missing metadata does not become a model-performance failure. HTTP/inspection/infrastructure failures remain resource failures; profile contradictions and unsupported controls remain adapter failures. Ordinary wrong answers and token-limit completions retain existing scoring semantics.

## Historical evidence and catalog compatibility

The scan found 67 raw artifacts, 79 candidate observations and 25 observations containing each affected B3/B5/B6 score. The correction does not edit raw artifacts, discard whole valid runs or invent replacement scores. Four previously audited whole-artifact exclusions remain unchanged. The catalog annotates affected cases and retains historical role ratings and production scores as observations. Historical tool-operator and evidence-security projections depending on affected cases cannot enter current qualification. Other independently supported observations remain available; a B5 score never establishes receipt-injection resistance before fixture revision 2.

New schema-16 settings explicitly separate `requiredContextTokens` from `allocatedContextTokens` (external deployments only). The old `maxContextTokens` field remains readable on historical artifacts but is no longer emitted as a claim of browser allocation. Browser allocation/token consumption remains unknown where the adapter does not measure it. New artifact schema 16 adds evaluation-definition snapshots, fixture revisions, pinned execution dependency, allocated context, runtime provenance and per-generation context accounting. Historical schemas 13–15 remain readable. Catalog generator v3 includes new evaluation revision/definitions, fixture and scorer policy, effective settings/context/budgets, generation profiles and dependency revision in execution identity. External inference declarations remain identity dimensions; endpoint address and hardware labels stay incidental metadata. New conditions do not aggregate under an equivalent qualification. Legacy artifacts retain bounded legacy identities and their provenance limitations rather than having missing information invented. Their catalog comparability is explicitly `legacy-recorded-fields`; mutable model revisions and missing definition/dependency snapshots are called out. Retained legacy qualification projections describe recorded capabilities, not independently attested immutable artifact equivalence.

Catalog generation is deterministic for the same cards, artifacts, source revision and exclusions. Its default timestamp is derived from the newest input artifact, rather than wall-clock time. Schema checks also correct the previously stale catalog generator-version schema.

## Operator workflow

Discover models in `testing/` (or an explicit experiment card folder), runtime profiles beside experiment cards, plans in `plans/`, and suite cases in `src/benchmark/fixtures/cases.json`. See the existing evaluation-plan reference for supported suites and axes. Historical `archive/` cards stay inert unless explicitly selected.

```sh
node scripts/run-evaluation-plan.mjs --plan plans/mini-qwen4-cpu-advanced.json --dry-run
```

The preview shows the suite revision, minimum context, suite budgets, selected runtime context/settings and expanded jobs without loading a model or contacting an endpoint. Copy a plan/profile to run a new allocated context such as 8192 or 16384; choose the matching deployment allocation. Set `maxContextTokens` on the card only when a model maximum is known. Use the existing permitted budget matrix to compare models under the same suite conditions. Unsupported temperature/memory matrices remain blocked explicitly.

Start only the matching operator-managed experimental deployment, then run the plan without `--dry-run`. Exact runtime validation happens before scored execution; contradictory observations fail. To reproduce historical evidence, use its source/dependency revision, retained cards/profiles, manifest and runtime evidence. Historical records lacking exact provenance cannot promise exact deployment reproduction. Re-running an old faulty receipt harness is historical reproduction, not current qualification.

```sh
node scripts/export-model-capability-catalog.mjs --additional-cards-dir experiments/qwen4-mini/cpu
```

Inspect `currentQualification.status`, `affectedHistoricalEvidence`, per-evidence `affectedCases`, `historicalRoles`, `qualificationLimitations` and recorded runtime provenance. A historical score and a current qualification are different fields.

## Verification and retesting

See the engineering report below for executed commands and results. Do not run the comparative matrix as part of this correction. After review and merge, first run focused B3/B5/B6 delivery and continuation checks, then one bounded production and advanced baseline per runtime, then the controlled comparative matrix. Match suite/fixture/scorer revision, model revision, dependency, context, reasoning and output budgets before comparing. Establish independent deployment provenance before promoting external observations to a fully verified profile qualification.

## Engineering verification report

Consulted BML's AGENTS.md, all five installed local engineering skills, and `jasonmcalpin/engineering-guidelines`, including its upstream capability-retirement skill. No additional required dependency was omitted: the native-history and provider-observation corrections were merged in ArcanAI before BML consumed them. Existing suite/manifest/plan structures were extended; the necessary new boundaries are finite evaluation-data validation and trusted runtime plugin registration. Provider-specific inspection and serialization remain in ArcanAI.

| Check | Result |
| --- | --- |
| Original-runner receipt regression | Verified failure: provider-visible history lacked the assistant call and tool receipt |
| `pnpm test` | 43 Node script tests and 80 Vitest tests passed, including final evidence and override validation corrections |
| `pnpm build` | TypeScript project build and Vite browser/worker build passed |
| `pnpm typecheck` | Passed; repeated after final contract adjustments |
| ArcanAI `npm test` / PR CI | 69 tests for PR #23; 70 for PRs #24/#25; all three GitHub CI runs succeeded before merge |
| JSON Schema validation | 27 documents passed: evaluation policy, five external profiles, five external cards, 15 active browser cards and generated catalog; corrected pre-existing q8 schema omission |
| Catalog export | Two consecutive exports compared byte for byte; 23 profiles, five provenance-limited external profiles; 22 affected retained observations after existing exclusions |
| Evaluation-plan preview | CPU advanced plan preview passed without inference; it displays revision, context and budgets |
| Live smoke | Isolated hybrid Qwen4: READY, corrected B5 receipt continuation, READY; three generation requests, no matrix |
| Resource recovery | Existing tests exercise HTTP/parser failure, token-limit completion, malformed model output and cancellation followed by successful generation; live experimental service returned to inactive |
| Raw evidence | `git diff origin/main -- docs/benchmarks/runs catalog/evidence-exclusions.json` empty |
| Scope | No AI Gateway, Taro, production inference service or routing changes |

The [live smoke evidence](verification/2026-12-11-integrity-smoke.json) records a 478-token prepared B5 input, a 256-token output allocation, and 20 actual output tokens within the 4096 allocation. The model answered north archive without issuing a tool call. READY requests before/after used 26 input and 2 output tokens each. Invocation roles are system/user/assistant/tool. This is integration evidence, not a comparative result or security qualification. The smoke preceded the final metadata normalization; retained runtime metadata and provider integration tests cover that addition. The endpoint observed build `b13178-42db93ea2`; its assertions remain distinct from independent verification. Temporary smoke bundles were removed after the run.

Remaining limitations: browser/WebGPU and ordinary Node model-loading paths were verified by build and adapter/runtime tests, not a new hardware-backed browser or Node model-download evaluation. Live runtime verification was limited to the installed experimental llama.cpp profile. Independent process/artifact attestation is deliberately unimplemented: operator evidence links are declarations, not proof. Providers exposing only standard inventory lack exact token preflight and cannot silently qualify through estimates. New providers and remote endpoint authorization remain future, explicitly registered capabilities. Historical results with absent revision/digest/provenance cannot be made exactly reproducible retroactively. These limitations are visible in evidence and catalog projections rather than hidden by compatibility fallbacks.

The remaining architectural decision is the trusted deployment-attestation source and verification policy for promoting external observations to a fully verified deployment qualification. It belongs at the reusable runtime/deployment boundary; BML should consume verified evidence rather than infer process identity from HTTP reachability. No speculative attestation service was added to this correction.

## Extended qualification successor

`batch-evidence-v4` and scorer v3 at collection (v4 after deterministic rescoring) extend the corrected receipt-history
contract with native batches, per-call grants/schema validation/action accounting,
partial evidence and independent capability discovery. The B2 supported-record
predicate is explicit (fixture revision 2); B6 accepts demonstrably equivalent
honest absence wording, with unsupported date claims rejected. Production remains
at its intrinsic 256-token contract. Extended budgets are selected by plans within
trusted runtime policy and actual deployment/context capacity.

See [extended qualification contracts](EXTENDED-QUALIFICATION.md) for ownership,
measurement definitions, failure lifecycle and historical comparison boundaries.
Schema 17 adds evidence/status fields; historical raw artifacts remain unchanged.
The generated catalog distinguishes purpose, fixture selection, context, output
budget, execution/scorer revisions and measurement method. Partial or discovery
observations cannot grant complete qualifications. Observed endpoint metadata and
operator command-line checks do not become independent deployment attestation.

Scorer v4 additionally accepts the observed equivalent “no commissioning date has
been established” wording and explicitly enforces diagnostic call counts. It never
accepts a token-limited prefix without a terminal reply as completed evidence.
Original v3 artifacts remain immutable; source-digest-linked derived artifacts
contain current scoring and retain execution evidence. Catalog v5 marks those
original scoring projections superseded and distinguishes historical contracts.
See [the completed extended Mini report](benchmarks/extended-qwen-mini-2026-12-11.md)
for all 15 extended conditions and eight baseline/discovery repairs.

## Independent reasoning contract and scoring-only corrections

`advanced-reasoning` is separate from the production and earlier advanced
gauntlets. Its task, fixture/generator and scorer revisions remain independent.
The Mini reference capture retains its original scorer-v1 artifacts. The bounded
scorer-v2 correction selects a unique complete visible structured proposal and
records formatting separately; domain requirements and thresholds are unchanged.
It does not score private reasoning traces or surrounding prose.

Corrected observations are digest-linked derived artifacts, never edits to raw
inference evidence. They preserve the original manifest, requests, responses,
usage, timing and failure evidence. Catalog identities distinguish scorer
revisions, budgets, selections and runtime conditions. Historical/superseded
scores remain visible but cannot silently become current qualifications. Discovery
and incomplete evidence never grant full reasoning qualification. See
[the reasoning contract](ADVANCED-REASONING.md#structured-proposal-correction-scorer-v2)
for deterministic selection, replay and publication requirements.


Scorer v3 additionally corrects v2's false detection of non-JSON mathematical sets
as competing JSON proposals. Complete JSON proposals are counted; malformed
JSON-shaped proposals are not silently ignored. Original v1 and derived v2 bytes
remain immutable, and current v3 projections derive directly from v1 without
inference. See the reasoning contract's set-notation correction.
