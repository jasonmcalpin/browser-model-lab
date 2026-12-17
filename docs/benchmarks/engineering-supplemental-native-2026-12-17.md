# Supplemental engineering study: native GGUF comparison

This comparison includes nine small GGUF equivalents, one separately selected
Gemma4 instruction-family alternative and three existing external references on the same nine-stage
embedded-definition project. Each primary model condition has an unguided and a
selected-skills trajectory. These are single, fixed-order trials on one correlated
project, not a general model ranking or production qualification.

All 26 primary model/guidance conditions were attempted. Of 234 planned primary
stages, 57 completed, 17 remained partial and 160 were unexecuted. There were 20
passing stages and 37 measured failures; partial and unexecuted stages remain
unmeasured. None of the 20 conditional 4096-output trajectories was triggered.
The flat export retains 414 stage slots across primary and conditional conditions,
with per-request measurements for 409 native requests.

The execution path is Node/BML → ArcanAI's OpenAI-compatible adapter →
llama.cpp/Vulkan on the Mini. It uses the existing external benchmark path; no
additional ONNX tests or CPU/ONNX fallback belong to this campaign. The Mac is
unavailable because remote access is not configured.

The [first native source design](../../experiments/engineering-supplemental-gguf/README.md)
and [manifest](../../experiments/engineering-supplemental-gguf/manifest.json)
were published before inference: implementation
[fe8bba5](https://github.com/jasonmcalpin/browser-model-lab/commit/fe8bba57ba2ad687fcff83e47547165b3ad0adda),
freeze [59d9485](https://github.com/jasonmcalpin/browser-model-lab/commit/59d948543036c9251e0a02abf61c14b442691d00).
The [Gemma4-family addendum](../../experiments/engineering-supplemental-gemma4/README.md)
has a separate source commit [7dbb5cb](https://github.com/jasonmcalpin/browser-model-lab/commit/7dbb5cbaa17308d8fffdab0fed992efb9a0d5539)
and pre-inference freeze [a021e1f](https://github.com/jasonmcalpin/browser-model-lab/commit/a021e1f8d72ced06973b1b5cac948f03f23ccdd2). Its exact instruction
checkpoint differs from the inaccessible browser roleplay candidate. It was
selected to fill an availability gap after earlier trials had produced outcomes.
The comparison does not imply that all candidates were selected at the first freeze.

The existing external reference observations retain their own earlier freezes and are counted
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

The [generated comparison](engineering-supplemental-native-2026-12-17.generated.md),
[condition/request and flat-stage JSON](engineering-supplemental-native-2026-12-17.generated.json)
and [SVG chart](engineering-supplemental-native-2026-12-17.generated.svg) provide the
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

The Qwen4 reference illustrates separate failure dimensions. Both guidance
conditions passed S1–S7. At S8, the unguided run failed the architectural
`format-retired` requirement despite verification and a terminal reply. The guided
run passed its measured checks and verified its work, but exhausted eight assistant
turns without a terminal reply. Both failed S8 under the unchanged acceptance
contract. A single stage total would hide this distinction.

For the Qwen4 reference pair, the test trajectory took 17.7 minutes without skills
and 54.7 minutes with the selected skills. The respective provider-reported input
counts were 100,518 and 196,663 tokens, with 6,831 and 13,402 output tokens over 48
and 51 requests. Both trajectories passed seven stages. Input counts include any
reported cached input. These are observed costs in one fixed-order pair on the
recorded CPU/GPU split profile; they do not establish a general effect of guidance
on quality or speed.

At S9 the unguided reference retained the retired-format defect and failed two
receipt requirements. The guided reference failed the definition-only-change
requirement and again exhausted its turns without a terminal reply. The failed
requirements and execution limits are retained separately in the stage JSON.

Gemma3-1B and the Gemma4 instruction-family alternative stopped on provider/preflight
input-count disagreements. For Gemma4, the provider reported 615 versus 614
prepared tokens without skills, and 1801 versus 1800 with skills. The strict guard
rejected both responses. These observations establish an adapter accounting
limitation; they do not prove truncation, context exhaustion or task failure. No
4096-output fallback was triggered by this output-independent mismatch.

All native experiment groups finished without a newly recorded GPU fault, and all
owned unit cleanup checks were confirmed. The final production service PIDs match
the initial baseline, the gateway remains ready with 56 registered tools, and an
unscored production generation succeeded. Workspace recovery returned an empty
list. The final preservation audit verified all 725 original historical files
unchanged. Detailed postflight evidence is in
[verification](verification/engineering-supplemental-gemma4-2026-12-17/).
