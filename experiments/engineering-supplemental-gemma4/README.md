# Gemma4 instruction-family inventory addendum

This is a late inventory-completeness addendum to the separately frozen native
GGUF supplement. The exact browser roleplay candidate
`skillsafe-ai/gemma-4-E2B-it-roleplay-ONNX` and its guessed GGUF counterpart remain
inaccessible. A public instruction-family alternative was found after the first
native freeze. It is a different fine-tune/checkpoint identity and does not replace
or demonstrate compatibility of the inaccessible roleplay candidate.

The selected artifact is `ggml-org/gemma-4-E2B-it-GGUF`, revision
`2a8538c2e2d4687953a86c422c7c623cfd022880`, file
`gemma-4-E2B-it-Q4_0.gguf`, published SHA-256
`8e30dff3ac4c8434c49a7036fa15564bdbb6044e42bf04550bf1a096ad7e6a52`.
It is below 8B total parameters; the E2B effective designation is not its total
parameter count. Native context metadata is 131072. Source evidence:
https://huggingface.co/ggml-org/gemma-4-E2B-it-GGUF/tree/2a8538c2e2d4687953a86c422c7c623cfd022880

Selection was based on availability, architecture support and context eligibility,
without any inference from this candidate. Existing trials had already produced
outcomes when this inventory gap was discovered. This is not a claim that all
conditions were selected in the first campaign freeze. The addendum has its own
source commit and committed manifest before inference. Earlier freezes, raw
observations and projections are preserved.

There are two primary trajectories and two conditional fallback trajectories, each
with the unchanged nine-stage embedded-definition scenario. Primary requests use
8192 output and 32768 context, reasoning disabled, unchanged selected system skills,
greedy sampling, tool/action/turn limits, acceptance and corrected v3 failure
semantics. Conditional 4096 output is separately identified and starts fresh only
when recorded budget relevance establishes the frozen trigger. There is no input
truncation. Only S1 blocks its own later stages.

`operate.py` checks this addendum's freeze, then reuses the frozen native operator
with its own data/output directory. The inherited kernel/resource/production
checks, exact launch-argument verification, artifact hashes, unit ownership,
sequential execution, isolation gate and affirmative cleanup contracts apply.
It also checks the preceding native freeze. No new inference engine is added.
No ONNX or CPU/ONNX tests are permitted. Model download/verification occurs after
preceding inference and cleanup, before this model is frozen and loaded.

`comparison.json` owns the report membership: nine preceding small GGUF candidates,
this family alternative and three existing external reference groups, with explicit per-group
operation paths. There are 26 primary conditions / at most 234 primary stages,
plus 20 conditional fallback conditions. Each existing external reference observation is
counted once. `report.mjs` is an explicitly versioned reporting successor to the
immutable first native projection; it adds the data-owned operation path and
membership, preserving the same raw acceptance/scorer projection. It does not
modify inference, historical artifacts, earlier reports or scoring revisions.

The combined outputs are
`docs/benchmarks/engineering-supplemental-native-2026-12-17.generated.{json,md,svg}`.
Actual usage, allocated budgets, elapsed times, resource samples, runtime profiles,
quantization, partial/null measurements and unexecuted stages remain explicit.
One fixed-order trial on a correlated project, differing quantization/templates,
warm caches, pauses, shared-host activity and the recorded earlier compiler overlap
prevent population or causal guidance claims. Resource samples and lifetime peaks
are not exact stage-exclusive costs. Energy/sandbox-exclusive peaks are unavailable.

```sh
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental-gemma4/campaign.json --write --guidelines ../codex-engineering-guidelines
node scripts/engineering-campaign.mjs --campaign experiments/engineering-supplemental-gemma4/campaign.json --check
python3 experiments/engineering-supplemental-gemma4/operate.py
node experiments/engineering-supplemental-gemma4/report.mjs
node experiments/engineering-supplemental-gemma4/report.mjs --check
```
