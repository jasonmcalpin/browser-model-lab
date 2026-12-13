# Declarative test cards and Test Builder — implementation and verification

BML now supports file-based and browser-based authoring of the same independently
versioned test cards. This work adds an inventory and authoring workflow to the
existing evaluation engine; it does not introduce another provider, benchmark
engine, judge, or production routing integration.

The prerequisite reference campaign was complete and merged before restructuring:
PR #36 is main revision `4e4ac31e1ca0d351ad397c4c1837d390b8a049c5`, with its required
verification passed. Main was fetched again before finalizing this branch.
Implementation/live workflow revision is `5892afd5c506faac152528d66053c1ebc01a4110`;
the bounded host/context integration correction is
`2ec6f07c73ad82832845e0afd72d1efa3f11a1f5`. ArcanAI remains the merged pinned
`adbcaafcb2202f0d8161fe2f5c4d8a10ed40bcc1` dependency. No upstream dependency PR was
necessary.

## Delivered contracts

- **71 built-in cards** cover production, advanced, diagnostics, character,
  vision and all 32 advanced reasoning cases. Six complete authoring examples
  cover exact answers, extraction, grounded knowledge, adaptive conversations,
  constraints and generated deduction. A custom gauntlet reuses built-in B1.
- Cards own scenarios, acceptance data, evidence and requirements. Pinned
  compositions own membership/coverage; plans own selection and allocations.
  Runtime profiles retain deployment capacity and operational authority.
- Canonical activation comes from pinned gauntlet references. Folder presence,
  imports and discovery do not grant qualification or execute tests.
- Strict JSON Schema and semantic validation enforce finite primitives,
  references, revisions, publication digests, dependency graphs, bounded data,
  authorized roots and safe file references. Imported cards cannot supply code,
  providers, network destinations or filesystem operations.
- The browser builder browses/searches/filters definitions, imports folders or
  collections, edits metadata/conversations/sources/scoring, previews model input,
  checks example answers, exports cards/gauntlets/plans, and executes diagnostics.
  Explicit directory saving has a normal download fallback. Authoring needs no
  persistent database or application server.
- CLI discovery, validation, copying, example scoring and documentation generation
  use the same contracts. `benchmark:plan` previews/runs explicitly selected
  collections. Browser interactive diagnostics and Node/external plan execution
  share the collection executor, existing runtime clients, trials and evidence.
- Schema-19 observations retain resolved cards/digests, scorer/gauntlet/generator
  identities, allocation/configuration, immutable requests/results, partial
  evidence, failures and unexecuted conditions. Generic local qualifications
  cannot grant canonical BML responsibilities.

[Testing](../TESTING.md), [generated inventory](../TEST-INVENTORY.generated.md),
[authoring](../TEST-AUTHORING.md), and [ownership/migration](../TEST-CARDS.md)
document the implementation. The authoring guide links complete executable JSON
examples and final commands.

## Migration and historical integrity

Twelve legacy logical definitions are generated from card-owned content and shared
suite resources. Their original data, prompts, cases, expected values, ordering,
policies and fixture parameters match the prior definitions; Git also recognizes
the moved JSON definitions as unchanged compatibility projections. Superseded
hand-authored paths were removed. Generated projections and the browser inventory
are checked for staleness in CI.

Legacy maxima and weight arrays are derived from card scoring data. Production
live scoring and replay share the finite card rules. Historical PF9 replay remains
an explicitly historical reader, not an active registered test. Existing vision
plans retain bounded aliases for the two retired fixture paths.

All **279 pre-existing raw JSON artifacts** match their recorded SHA-256 digests.
Production observations replay against the frozen prior scorer, including wording,
word-boundary and newline variants. Existing qualification gates and historical
scorer revisions remain intact. Generator verification covers **32 cases, eight
categories, four difficulties, 160 variant instances and 210 turns**, with
independent valid witnesses.

See the [migration contract](verification/test-card-authoring/migration-contract.json)
and [verification summary](verification/test-card-authoring/verification-summary.json).
No completed benchmark campaign was repeated because of the layout migration.

## Live authoring observations

The Mini reused the installed Qwen3-4B Q4_K_M artifact at model revision
`bc640142c66e1fdd12af0bd68f40445458f3869b`, the retained llama.cpp
`42db93ea2bf0b25015d3daa2013a007dd565610b` build, a 4096-token allocated context,
requested Vulkan offload `ngl=99`, one concurrent request, deterministic sampling,
thinking disabled and speculation disabled. The isolated profile adds only its
explicit browser origin; production service settings were unchanged.

The initial workflow passed 13 functional checks: browser creation/export,
positive/negative example scoring without inference, oracle separation, CLI
validation/preview/execution, reusable composition, browser inference and invalid
export rejection. Catalog reconciliation then found the host-metadata defect
described below. The corrected **browser-only repetition passed 13 checks**, now
including actual browser-host and complete protocol metadata. The valid Node
observations were not rerun.

| Valid observation | Allocation | Result | Interpretation |
| --- | ---: | --- | --- |
| Browser-authored READY, executed through Node | 256 | 1/1 | Export/import and Node execution work |
| Reused B1 | 512 | 5/5 | Existing test can participate in another gauntlet |
| Exact answer example | 512 | 1/1 | Exact instruction satisfied |
| Structured extraction example | 512 | 3/3 | All requested field values correct |
| Grounded knowledge example | 512 | 0/2 | Owner correct; S1 omitted. The predeclared complete-support critical rule zeroed the case |
| Adaptive example | 512 | 4/4 | Archive revised while the owner remained consistent across both turns |
| Constraint example | 512 | 75/100 | Feasible solution; reported makespan/optimality requirements failed |
| Generated deduction example | 512 | 30/100 | Incorrect conclusions and insufficient supporting premises |
| Corrected browser diagnostic | 256 | 1/1 | Existing ArcanAI external client works through the browser builder |

These are **nine completed case observations and ten generations** in valid
catalog evidence, with three model-scoring failures. All generations terminated
with EOS; no adapter/resource failure or token-limit termination explains these
three results. Prepared inputs were 29–542 tokens and aggregate reported output
was 289 tokens. Reasoning/visible token splits are unavailable; they were not
invented. These simple authoring cases do not establish broad reasoning,
supervisory competence or any new canonical qualification.

Raw evidence:

- [Browser-created card through Node](runs/test-collection-2026-12-13T06-05-21-865Z-607019.json),
  [summary](runs/test-collection-2026-12-13T06-05-21-865Z-607019.md).
- [Seven-case authoring collection](runs/test-collection-2026-12-13T06-05-22-443Z-607019.json),
  [summary](runs/test-collection-2026-12-13T06-05-22-443Z-607019.md).
- [Corrected browser diagnostic](runs/test-builder-browser-2026-12-13T06-17-23-664Z.json).
- [Initial workflow proof](verification/test-card-authoring/live/live-thinking-smoke.json)
  and [corrected browser proof](verification/test-card-authoring/live-host-correction/live-thinking-smoke.json).
- [Actual exported card](verification/test-card-authoring/browser-export/cards/builder-live-ready.r1.json),
  [gauntlet](verification/test-card-authoring/browser-export/gauntlet.json),
  [original exported plan](verification/test-card-authoring/browser-export/exported-plan.json),
  [reproduction plan](verification/test-card-authoring/browser-export/reproduction-plan.json),
  [browser screenshot](verification/test-card-authoring/browser-export/test-builder-corrected.png).

The reproduction plan changes placement paths to the retained exported files and
selects the already verified model/profile. It does not change test/scoring content.
Run its preview without starting a model; actual inference requires the operator
service selected by that profile.

## Bounded integration corrections

The initial schema-19 collection wrapper confused `external` inference selection
with the JavaScript execution host. Its first browser raw artifact remains
immutable, but is excluded from catalog host grouping as `HARNESS_FAILURE`.
Inference/scoring are preserved. The corrected browser observation replaces that
metadata condition; it is not a manually edited result.

The wrapper also omitted a flattened structured-output field. Earlier Node
artifacts contain the full original candidate snapshot, allowing a deterministic
catalog recovery without repeating valid inference. New artifacts record both.
Historical schema-18/earlier behavior is unchanged.

Review additionally found an unforwarded intrinsic long-context target in the new
collection wrapper. It now uses the canonical case default and checks target plus
reserved output before deployment. No live case here used that path, so no
completed model result was invalidated. Focused regressions protect these fixes.
Authoring run/preview aliases delegate complete matrices and repetitions to the
established plan orchestrator; a model-free regression verifies four jobs from
two budgets and two repetitions. The live single-condition plans are unaffected.
The [correction record](verification/test-card-authoring/integration-corrections.md)
distinguishes infrastructure metadata failures from model failures.

## Operational evidence and limits

The original guarded workflow took **20.42 s**, with **2.12 s launch-to-health**.
Lazy mmap readiness does not establish complete weight residency. Its seven-case
Node collection executed eight generations in 13.40 s; the two READY workflows were much
shorter. Provider generation timing, request-inclusive timing and token-counting
preflight remain separate in every generation. For the seven-case collection,
median reported generation throughput was 29.27 tokens/s, request latency 715.72 ms
and preflight 2.37 ms. These are small diagnostic observations, not a comparative
performance benchmark.

Two-second host sampling recorded minimum available memory **18.88 GiB**, process
VmHWM **2.45 GiB**, cgroup memory peak **2.84 GiB**, and **zero cgroup swap**. Existing
host swap was approximately 1.31 GiB, varying by only 24 KiB during the sample window.
Observed CPU/GPU peaks were **74.6°C / 58.0°C**. Host NVMe counters increased by
2,662,506,496 read bytes and 4,132,864 write bytes; these include unrelated host
activity. GPU usage counters are shared device observations, not per-model
attribution. Sampling can miss transients; retained VmHWM/cgroup peaks provide
additional evidence.

Both runs used the existing memory/swap/thermal guards. Production llama-server
PID 1272 and Ollama PID 1395 retained identical command lines. Experimental units
were inactive afterward; ports 8085/4173 were released, and the temporary operator
hook was restored. No AI Gateway, Taro, Cloudflare or application routing changed.
No model/runtime artifact was reinstalled. The user-cache Playwright headless shell
was installed solely for UI verification.

[Operational summary](verification/test-card-authoring/operational-summary.json),
[initial restoration](verification/test-card-authoring/service-restoration.json),
[corrected restoration](verification/test-card-authoring/service-restoration-host-correction.json),
operator telemetry and server logs retain the measurements and limitations.

## Verification and remaining scope limits

Frozen dependency installation, typecheck, build, generated inventory/projection
checks, software tests, schema validation, fixture verification and representative
live integration passed. The final suite contains **67 Node tests and 185 Vitest
tests**. The catalog was regenerated twice with identical bytes: **230 profiles**,
including three separate collection conditions. Browser/Node host identities match
the retained protocol snapshots; external deployment provenance remains limited.
Custom diagnostics grant no canonical responsibilities.

The browser supports interactive diagnostic execution; automated `tests` plans
currently use Node/external execution and explicitly reject browser automation.
Character samples retain human review; vision retains its image driver. This task
verified browser-to-llama.cpp execution, not a fresh WebGPU model download. Native
directory saving is environment-dependent and falls back to export. Long-context
and large-budget infrastructure remains available declaratively but was not used
to repeat the prior campaign. Vite retains its bundle-size warning; the build passes.

Implementation, tests and functional live execution are complete. The report and
catalog preserve failed model answers, the excluded metadata observation,
historical evidence, unqualified status and provenance limitations separately.
