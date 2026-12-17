# Operational continuation after one recovered WebGPU queue fault

The original campaign's model cards, budgets, stage acceptance, guidance,
ArcanAI dependency and inference code remain frozen and unchanged. Gemma3's
selected-skills request reported a lost WebGPU device; the kernel identified its
Node process in a GPU ring timeout, then reported a successful ring reset. There
was one timeout episode. A subsequent Qwen3.5 request completed its full 8192-token
allocation. Production kept its original service PIDs, and a separately retained
unscored production inference probe returned `OK.`.

The operator was paused to inspect that fault and confirm cleanup. The in-flight
Qwen3.5 multimodal/no-skills trajectory remains interrupted, never silently retried
or counted as a model-quality failure. Its raw artifact/journal prefix and any
abandoned workspace recovery evidence are retained. Original operations are
immutable; the continuation has its own output directory and ledger.

`definition.json` selects exactly the original primary plans that were never
attempted. The unchanged original helpers launch jobs, enforce resource limits,
confirm cgroup cleanup and evaluate the existing frozen plans. A new read-only
kernel watcher stops an experimental job on any further GPU timeout/wedge/reset.
A recurring fault blocks the remaining ONNX conditions. Established external
references may proceed only after successful production inference verification;
an external-runtime GPU fault, changed production service state, unresolved cleanup
or unavailable monitoring blocks remaining work. No failed model is automatically
retried. Original separately identified output-budget fallbacks retain their
predeclared triggers.

The operational change is recorded separately from model/acceptance conditions;
it is not a new score, a rescoring of completed observations, or proof that the
GPU driver is fault-free. Cache reuse, pause history and fixed order remain
performance confounds. The continuation source and definition are separately
frozen and committed before further inference. Verification includes selection
identity, kernel cursor parsing/unavailability, actual cursor continuity and the
original operator's affirmative cleanup tests.
