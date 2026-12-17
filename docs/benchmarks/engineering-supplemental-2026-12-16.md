# Deferred Node/ONNX engineering laboratory supplement

This interrupted supplement studies the existing nine-stage embedded-definition notification
project with small ONNX models executing in Node, without a browser, and separate
installed external Qwen references. It measures finite engineering requirements,
controlled-tool discipline and observed costs. It does not establish general
engineering ability or production qualification.

## Frozen design

Implementation [`e8ccb5c`](https://github.com/jasonmcalpin/browser-model-lab/commit/e8ccb5cdf4f6cd95bfe844964ed77877115d69fd),
pre-inference freeze [`adbe86f`](https://github.com/jasonmcalpin/browser-model-lab/commit/adbe86fa7c4a0ba6d917fb48e0eab698e41605d4).
The [manifest](../../experiments/engineering-supplemental/manifest.json) and
[design](../../experiments/engineering-supplemental/README.md) pin source, model
revisions, profiles, guidance, plans, operator and original projection logic.
[ArcanAI PR37](https://github.com/jasonmcalpin/ArcanAI/pull/37) supplies the separately
reviewable provider prerequisite; BML pins its exact commit. Both PRs remain
unmerged.

The primary design is 14 model/runtime conditions × two guidance conditions × nine
stages: at most 252 stage observations. Eleven conditions use original ONNX
browser checkpoints through Node/ArcanAI/Transformers.js/WebGPU. Three reuse the
installed external Qwen3-4B, Qwen3-8B and Qwen4 configurations through ArcanAI's
OpenAI-compatible llama.cpp adapter. Qwen3-4B's ONNX and GGUF conditions are separate
quantizations/deployments, not a controlled format-only experiment.

Primary requests reserve 8192 output tokens within 32768 context, with reasoning
disabled. The selected skills are the original system-placed architecture-review
and refactoring texts at `19ae350d`, unchanged from the reference study. Sampling
is deterministic. The original tool grants, stage requirements, acceptance checks,
turn/action limits, isolation and v3 failure semantics remain unchanged. Fixed
condition order, cache reuse and one shared project prevent causal guidance or
population claims. Model-native defaults remain tied to the pinned checkpoint and
profile; runtime formats are not assumed equivalent.

Twenty-two predeclared 4096-output fallback trajectories are conditional. Only an
explicit generation failure establishing budget relevance can trigger them;
incorrect solutions, parser failures and output-independent load failures cannot.
Each fallback starts a separately identified fresh trajectory with the same task
and context. Untriggered fallback stages remain null and are excluded from primary
coverage. Inputs are never truncated to obtain eligibility or a successful result.

## What the first-stage prerequisite means

Only S1 has `blockOnFailure: true`. It establishes the basic `render` contract,
input/error validation, visible verification and terminal completion. Failing S1
leaves S2–S9 unexecuted for that one trajectory. Every other model/guidance
condition starts independently. Ordinary failures in S2–S9 retain actual flawed
project state and continue; fatal runtime/isolation failures can stop execution.
Thus an S1 failure does not demonstrate eight further engineering failures, and a
failure to verify is distinct from a functional mismatch.

The unchanged scenario intrinsically requires 16384 context tokens. SmolLM2 and
Falcon3 advertise 8192; Violet advertises 4096. A smaller output reservation does
not repair that intrinsic context requirement. DeepSeek R1 has no verified
reasoning-disable control for this condition; the exact Gemma4 roleplay checkpoint
was inaccessible. These are explicit exclusions/unavailable conditions. Installed
Ollama inventory and researched GGUF equivalents are retained. After two actual
WebGPU GPU queue faults, the user deferred ONNX and authorized a separately frozen
[native GGUF campaign](../../experiments/engineering-supplemental-gguf/README.md).
Those observations are distinct runtime conditions and never replace these records. The Mac was excluded after
the user confirmed that remote access is not configured.

## Hardware blocker and deferred investigation

The Node/ONNX path produced GPU queue timeouts and resets on the Mini’s integrated
AMD GPU twice: first during Gemma3 with skills, then during the guarded continuation
of Qwen3.5 multimodal with skills. Kernel messages, provider errors and durable
journal prefixes are preserved. The continuation stopped remaining ONNX conditions;
no CPU/ONNX fallback was executed. Production service PIDs remained unchanged and
unscored production generation probes succeeded after each incident.

A fix may be possible, but these observations do not isolate a driver, ORT/WebGPU,
Transformers.js graph/export or model-specific cause. A later investigation should
reproduce a minimal failing generation, pin the driver and package versions, compare
one controlled variable at a time, and verify generation/recovery after failure.
That investigation is deferred by user instruction. No repair is claimed here.

## Results and evidence

[Generated comparison](engineering-supplemental-2026-12-16.results-v2.md),
[stage/request JSON](engineering-supplemental-2026-12-16.results-v2.json) and
[stage SVG](engineering-supplemental-2026-12-16.results-v2.svg) join the original and separately frozen continuation ledgers and project the raw
collection artifacts and durable journal prefixes. The operator ledger is the
execution-completion authority; a successful CLI exit is not a successful model
solution. Partial observations, initialization failures, unknown measurements,
conditional fallbacks and unexecuted stages remain explicit.

A passing stage requires its functional/architectural checks and execution
criteria. Negative predicates require measured evidence. Unexpected evaluator,
filesystem, load or serialization failures remain unmeasured under corrected v3.
Call observations retain cooperative-process provenance; adversarial return-value
authentication is not established. No qualification follows from this campaign.

Token allocations and actual usage are separate. Node text requests are rendered
and tokenized within ArcanAI, submitted without truncation, and measured from
input/generated token IDs. Exact prepared input plus reserved output must fit the
chosen context before generation. Failed-request preflight counts and unavailable
provider usage are retained separately. Guidance/file-read bytes are not token
counts. Missing counts and interrupted totals are null.

Runtime versions and declared quantizations are recorded in the
[verification evidence](verification/engineering-supplemental-2026-12-16/).
Two-second resource samples cover process trees/cgroups, host memory/swap, GPU
counters, temperatures and disk activity. They are sampled observations, not exact
stage-exclusive peaks. Process/cgroup high-water values are lifetime measurements;
host/GPU/SSD activity includes production. Download/loading, request and generation
time are distinct. Energy and sandbox peak memory are unavailable.

## Verification and preservation

Before inference: 110 Node tests and 235 Vitest tests passed; the default suite's
19 OS cases were explicitly skipped. The dedicated Linux run passed all 38
isolation/recovery tests. Typecheck, build, authoritative inventory reproduction,
50 plan previews, three operator tests and actual WebGPU/transient-unit
creation/release checks passed. ArcanAI's prerequisite passed 157 tests; its focused
regressions failed against the preceding provider behavior.

The initial preservation audit checked 725 historical evidence/reference files
against the original main commit and found all unchanged. Production gateway,
Taro, model and Ollama services remain outside the operator's ownership. Experiment
units require affirmative process/cgroup cleanup; unresolved ownership blocks
further work. Final operational and preservation dispositions are recorded with
the completed campaign rather than inferred from builds or service health alone.

The original frozen `.generated` projection is retained for provenance. The additive
`results-v2` projection corrects operational coverage and exposes execution/runtime
detail without changing any stored stage acceptance. The completed
[native comparison](engineering-supplemental-native-2026-12-17.md) includes the
separately frozen GGUF conditions and counts each external reference once.
