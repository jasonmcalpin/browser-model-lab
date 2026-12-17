# Supplemental engineering campaign on the Mini

This is a new discovery campaign under corrected `engineering-call-observation-v3`
acceptance and affirmative isolation cleanup. It neither overwrites historical
observations nor pools scores with older acceptance revisions. All measurements
refer to one correlated embedded-definition notification project, not independently
sampled software projects or general engineering ability.

The user clarified the execution boundary before inference: small browser models
use their original ONNX checkpoints through Node, ArcanAI and Transformers.js,
without Chrome. Larger installed Qwen configurations retain the existing external
llama.cpp adapter. The Mac is unavailable by user instruction because remote
access is not configured. Newly downloaded small GGUF equivalents are inventory
research, not substitute ONNX results.

## Frozen conditions and acceptance

`campaign.json` is the authoritative selection and order; per-condition cards and
plans own model data, revisions, context, sampling and guidance. There are 11
eligible ONNX loader/model conditions and three installed external references.
Each has a no-skills and selected-skills trajectory. The primary maximum is 252
stages across 28 trajectories. Twenty-two separately identified fallback
trajectories are conditional, not additions to the primary denominator.

Every primary request reserves 8192 output tokens; context is 32768 where supported.
Reasoning is disabled. Sampling is deterministic (`doSample=false`, temperature 0,
top-p 1); external launch also retains top-k 0/min-p 0 and repetition penalty 1.
The same engineering tools, eight assistant turns, 24 individual tool operations,
nine stages, hidden acceptance, oracle separation, failed-state continuity and
terminal/visible-verification requirements remain unchanged. Only the embedded
`reference` trajectory is selected; there are no additional comprehension,
external-definition or isolated-task observations in this supplement.

Guidance remains the original pinned architecture-review/refactoring pair at
`19ae350d03cc05d652e96f2e743cf9c53b849589`, system placement and recorded order.
Implementation guidance and experimental treatment are different artifacts.
Fixed model order, none-before-skills, cache reuse, quantization and runtime format
are explicit confounds. No intervals or causal skill-effect claims are justified.

A fresh 4096-output condition may run only after an explicit generation failure
establishes context/output-allocation or budget-relevant memory pressure. It uses
the same context and task contracts. Incorrect solutions, parser failures,
timeouts, output-independent initialization failures and reasoning incompatibility
never trigger a budget reduction. Missing or ambiguous evidence never selects a
fallback. Untriggered fallbacks retain nine null stages and their disposition.
Native contexts below the scenario's unchanged 16384 minimum stay unsupported,
even if a 4096 output request could technically fit a smaller prompt.

Success criteria: freeze source/data/dependency/guidance before inference;
execute or explicitly disposition every primary condition; retain measured stage
checks, failures, snapshots and durable prefixes; record every available request
usage/allocation/timing; produce reproducible comparative JSON/Markdown/SVG; and
confirm experiment cleanup and production preservation. A complete campaign may
contain unsupported, partial and incorrect conditions. None grants qualification.

## Runtime dependencies and ownership

ArcanAI [PR37](https://github.com/jasonmcalpin/ArcanAI/pull/37), pinned in BML's lockfile,
adds opt-in strict text accounting to its existing Transformers.js runtime.
ArcanAI owns rendering, tokenization, untruncated prepared IDs, generation and
provider usage. BML records the evidence and acceptance; it adds no inference
engine. Node's extended output ceiling is usable only with a card-declared strict
context allocation; historical small-budget cards retain their existing path.
New collection settings explicitly identify `onnx-budgeted-text-v1` and each
context allocation. Actual input/output counts come from token IDs, not byte counts
or estimates. Unsupported exact accounting fails visibly.

Operator-provisioned prerequisites are Linux user systemd, delegated cgroup v2,
bubblewrap, the existing Vulkan llama.cpp binary and pinned model shards, and
working ONNX Runtime WebGPU. No credentials or endpoint secrets appear in cards.
Installed external artifacts and binary are hashed before inference. ONNX sources
and file metadata are pinned by immutable repository revision. Model-weight cache
population is automatic during Node loading; missing files/access/runtime support
remain explicit initialization failures. The Node WebGPU preflight compiled an
identity graph and released the session; this is backend availability evidence,
not a model-generation result.

## Operation and evidence

Commit `manifest.json` before running inference. It freezes all source, selected
cards/plans/guidance, remote metadata and experiment operator/report inputs. The
freezer accepts an explicit campaign definition while retaining historical default
selection. Old manifests are not refreshed to claim current source equivalence;
reproduce historical source freezes from their own commits.

```sh
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental/campaign.json --write --guidelines ../codex-engineering-guidelines
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental/campaign.json --check
python3 experiments/engineering-supplemental/operate.py
node experiments/engineering-supplemental/report.mjs
node experiments/engineering-supplemental/report.mjs --check
```

The operator owns only `bml-engineering-supplemental-model` and
`bml-engineering-supplemental-job`. The existing production model, gateway, Taro
and Ollama services remain resident. Qwen4 is started only for its scheduled test
and stopped afterward. The initial snapshot found no active experimental Qwen4
service. Each Node job has its own process tree/cgroup so model state is destroyed
between guidance conditions. Linux acceptance sandboxes retain their separate
existing lifecycle gate. Unknown cleanup or unresolved isolation ownership blocks
subsequent experiments. Operations refuse to overwrite prior records.

Limits: model/ONNX job memory high 21GiB, maximum 23GiB, swap maximum 512MiB;
external-client job maximum 2GiB. Launch requires at least 16GiB host available;
sustained availability below 2GiB or a sampled sensor at 95C interrupts work.
Measurements are sampled every two seconds. Cgroup memory includes job descendants;
process high-water/cgroup lifetime peaks are cumulative, not stage-exclusive.
Host/GPU/swap/SSD/temperature include production and other system activity.
Energy and sandbox peak memory remain unavailable. Loading/download time is not
provider generation time. Raw sensor identities and counters remain in telemetry.

Authoritative collection JSON and durable JSONL prefixes live in the existing run
directory. Per-plan operator/server logs, model inventory, metadata, readiness and
telemetry live in the dated verification directory. Lossless gzip may package raw
telemetry after cleanup. The report retains interrupted prefixes, unknown
measurements, initialization failures, conditional/unexecuted stages and hashes
of its raw inputs. Derived files can be regenerated; raw observations cannot be
rewritten or repaired. Website/article updates should use these projections and
retain separate runtime/quantization/budget/acceptance identities.

Verification includes provider success/token-limit/exception/cancellation followed
by another request, explicit truncation rejection, BML overflow/usage mismatch
followed by recovery, all existing Linux isolation tests, and operator rejection
of unknown cleanup and quality-based fallback. See dated logs and final worklog
for actual executed checks and operational completion, rather than inferring
completion from this frozen design.
