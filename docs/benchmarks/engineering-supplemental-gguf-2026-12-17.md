# Supplemental engineering study: native small-model equivalents

This campaign tests nine small GGUF equivalents of BML's browser candidates and
compares them with three larger external references on the same nine-stage
embedded-definition project. Each primary model condition has an unguided and a
selected-skills trajectory. These are single, fixed-order trials on one correlated
project, not a general model ranking or production qualification.

The execution path is Node/BML → ArcanAI's OpenAI-compatible adapter →
llama.cpp/Vulkan on the Mini. It uses the existing external benchmark path; no
additional ONNX tests or CPU/ONNX fallback belong to this campaign. The Mac is
unavailable because remote access is not configured.

The [source design](../../experiments/engineering-supplemental-gguf/README.md)
and [manifest](../../experiments/engineering-supplemental-gguf/manifest.json)
were published before inference: implementation
[fe8bba5](https://github.com/jasonmcalpin/browser-model-lab/commit/fe8bba57ba2ad687fcff83e47547165b3ad0adda),
freeze [59d9485](https://github.com/jasonmcalpin/browser-model-lab/commit/59d948543036c9251e0a02abf61c14b442691d00).
The larger reference observations retain their own earlier freezes and are counted
once, although also shown in the [deferred ONNX supplement](engineering-supplemental-2026-12-16.md).

Primary requests allocate 8,192 output tokens and 32,768 context tokens. Reasoning
is disabled. Inputs are never truncated. The sampling settings, tool grants,
execution limits, stage requirements, acceptance checks and corrected v3 failure
semantics are unchanged. The selected architecture-review and refactoring skills
are the original pinned system-placed guidance. Conditional 4,096-output
trajectories have separate identifiers and fresh workspaces; incorrect answers,
parser failures, timeouts and GPU queue faults do not trigger a budget fallback.

Only S1 blocks its remaining trajectory. A stage passes only when its functional
and architectural checks, visible verification and terminal completion satisfy the
established contract. Ordinary later failures retain actual flawed project state
and continue. Null measurements and unexecuted stages are never counted as measured
model failures. Adapter, tool, harness and resource failures remain separate from
model evidence.

The [generated comparison](engineering-supplemental-gguf-2026-12-17.generated.md),
[condition/request and flat-stage JSON](engineering-supplemental-gguf-2026-12-17.generated.json)
and [SVG chart](engineering-supplemental-gguf-2026-12-17.generated.svg) provide the
website-update inputs. Raw collection artifacts and durable journals are the
acceptance authority. The operator ledger, rather than a successful CLI exit,
records whether each trajectory ran and whether owned services were cleaned up.

Actual input/output token usage is reported separately from allocated budgets.
Timing includes distinct launch/readiness, provider generation, request and stage
measurements where available. Two-second resource samples include host memory,
process trees, cgroups, temperatures, GPU counters and disk activity. Host and GPU
measurements include production activity; process/cgroup high-water values can
span both guidance trajectories. Energy and sandbox-exclusive memory peaks are
unavailable. These samples do not establish exact stage-exclusive resource costs.

Quantization, model-native chat/tool templates, execution order, warm caches and
pauses remain confounds. The larger Qwen3-8B guided reference also briefly overlapped
a preview compiler; the [overlap record](verification/engineering-supplemental-gguf-2026-12-17/preview-overlap.json)
retains that performance limitation. It supplies no evidence of a score change.
These trials cannot establish causal effects of skills, format or quantization.

Two observed GPU queue faults in the earlier Node/ONNX phase caused that work to be
deferred at the user's direction. Saved kernel/provider evidence supports a later
investigation; it does not isolate a driver, export or runtime defect. Native GGUF
results do not repair, replace or imply success for those ONNX conditions.

Production services are outside experimental ownership. The native operator
verifies artifact hashes, service arguments, available memory, temperatures,
kernel fault events and production service identities. A new native GPU fault
stops further experiments. Experimental units require affirmative process/cgroup
cleanup before another group can launch. Final measurements and operational
status are in the generated report and verification ledger.

The [combined native comparison](engineering-supplemental-native-2026-12-17.md)
adds a separately frozen Gemma4 instruction-family alternative. This first native
projection and all of its condition records remain unchanged.
