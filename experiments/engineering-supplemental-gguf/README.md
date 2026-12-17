# Small-model native GGUF engineering supplement

The user deferred ONNX/WebGPU after two recovered GPU queue faults and requested
that the small candidates use the same external-runtime path as the larger Qwen
models. This supplement uses Node/BML and ArcanAI's OpenAI-compatible llama.cpp
adapter, not the Ollama service and not ONNX. The existing adapter provides exact
server-tokenizer preflight and provider usage without adding an inference engine.
Production Ollama and the other production services remain untouched.

## Selection and frozen conditions

`campaign.json` owns the nine new small GGUF candidates and fixed order. Model
cards, runtime profiles and plans own independently editable model data. All
artifacts were downloaded from pinned revisions and matched published SHA-256
hashes. The operator rehashes the model and runtime binary before loading.

Primary conditions are the same nine-stage embedded-definition scenario, no-skills
versus the unchanged selected architecture/refactoring skills, deterministic
sampling, 8192 output allocation per request, 32768 context and reasoning disabled.
Explicit server reasoning controls and `enable_thinking=false` template kwargs
are both recorded. All original tool grants, eight assistant turns, 24 individual
operations, stage acceptance, failed-state continuity and v3 failure semantics
remain unchanged. Only S1 blocks later stages on failure or unmeasured acceptance.
The subsequent stages retain actual earlier defects and normally continue.

There are 18 new primary trajectories / at most 162 stages. Three already-frozen
external Qwen reference configurations add six trajectories / at most 54 stages
to the comparative report. Those reference artifacts are reused, not rerun or
counted twice. Original ONNX observations remain a separate interrupted/deferred
cohort, with explicit GPU blockers and partial evidence. No CPU/ONNX tests are added.

Each new model also has separately identified 4096-output fallback plans. Only an
explicit context/output reservation or budget-relevant generation memory failure
can select a fallback, with unchanged context/task input and a fresh trajectory.
Quality failures, parser errors, timeouts and GPU queue faults never select a
smaller budget. Unused fallback stages remain null and outside primary coverage.
Small contexts below the scenario's intrinsic 16384 minimum remain unsupported;
reducing output cannot silently relax that contract. No input truncation is allowed.

GGUF and ONNX quantizations/templates are not treated as identical checkpoints in
execution behavior. The report is one correlated project and one fixed-order
trial per condition, without population intervals or causal skill/format claims.
Native generic tool transport does not establish trained tool competence. Actual
model-visible requests and observed outcomes remain authoritative.

## Execution and resource ownership

The operator reuses the frozen original BML job/cleanup helpers and the read-only
kernel cursor reader. Native launch adds explicit thinking template control; no
provider parsing or scoring logic is duplicated. The operator uses only the two
owned supplemental transient units and the existing per-user lock. Models and
requests remain sequential. All production service PIDs/states are checked.

Memory, swap, thermal and host-availability guards match the preceding native
runs. A new kernel GPU timeout/wedge/reset stops the current job and blocks all
remaining new native work. Unknown cleanup, unavailable monitoring or changed
production state also blocks execution. Stop success alone cannot establish
cleanup: unit/PID/cgroup absence is required. No same-condition retries are performed.

The comparative projection is frozen before these new inferences. It joins raw
artifacts and durable prefixes, records per-stage execution/functional evidence,
per-request usage/reservations/timings, quantization/runtime, readiness and sampled
resources. Missing measurements, partial totals, unsupported models and unexecuted
stages remain explicit. Call checks retain cooperative-process provenance;
adversarial return authentication and production qualification are not claimed.

Runtime versions, server argv/properties, model hashes, host memory/swap, process
and cgroup CPU/memory/I/O, GPU-global counters and temperature sensors are retained.
Samples are every two seconds; cgroup/process high-water values are cumulative
lifetime values, and host/GPU/SSD measurements include other activity. Energy and
sandbox peak memory are unavailable. Loading and checksum/cache effects are
separate from stage/request costs. Guidance order, cache reuse, the earlier safety
pause and brief preview/compiler overlap in the Qwen3-8B reference are timing
confounds; do not infer a clean hardware or quantization speed comparison.

```sh
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental-gguf/campaign.json --write --guidelines ../codex-engineering-guidelines
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental-gguf/campaign.json --check
python3 experiments/engineering-supplemental-gguf/operate.py
node experiments/engineering-supplemental-gguf/report.mjs
node experiments/engineering-supplemental-gguf/report.mjs --check
```

The manifest must be committed before inference. Preserve all historical and
interrupted records. Reports are reproducible projections, never replacement
scores under a different acceptance revision. Dedicated test evidence and final
operational/preservation checks accompany the resulting PR.
