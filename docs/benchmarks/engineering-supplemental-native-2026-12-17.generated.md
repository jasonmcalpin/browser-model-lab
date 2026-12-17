# Supplemental native GGUF engineering comparison

Primary coverage: 26/26 model/guidance conditions attempted, including 20 small-model conditions across two separately frozen phases and 6 existing external references.

57 complete stages, 17 partial stages, 160 unexecuted stages and 0 without complete stage records. Completed includes measured failures.

| Model / quantization | Guidance | Output | Passed / recorded attempts | Completion | Input tokens | Output tokens |
| --- | --- | --- | --- | --- | --- | --- |
| gguf-qwen3-0.6b / Q8_0 | none | 8192 | 0 / 1 | partial | 1684 | 61 |
| gguf-qwen3-0.6b / Q8_0 | selected-skills | 8192 | 0 / 1 | partial | 4047 | 140 |
| gguf-qwen3-1.7b / Q8_0 | none | 8192 | 0 / 1 | partial | 6115 | 218 |
| gguf-qwen3-1.7b / Q8_0 | selected-skills | 8192 | 0 / 1 | partial | 10825 | 165 |
| gguf-qwen35-0.8b / Q8_0 | none | 8192 | 0 / 1 | partial | 11220 | 522 |
| gguf-qwen35-0.8b / Q8_0 | selected-skills | 8192 | 0 / 1 | partial | 20175 | 223 |
| gguf-qwen35-2b / Q4_K_M | none | 8192 | 0 / 1 | partial | 4399 | 197 |
| gguf-qwen35-2b / Q4_K_M | selected-skills | 8192 | 0 / 1 | partial | 19785 | 161 |
| gguf-gemma3-1b / Q4_K_M | none | 8192 | 0 / 1 | partial | 305 | 17 |
| gguf-gemma3-1b / Q4_K_M | selected-skills | 8192 | 0 / 1 | partial | 1491 | 8192 |
| gguf-llama32-1b / Q4_K_M | none | 8192 | 0 / 1 | partial | 981 | 31 |
| gguf-llama32-1b / Q4_K_M | selected-skills | 8192 | 0 / 1 | partial | 2137 | 13 |
| gguf-granite4-1b / Q4_K_M | none | 8192 | 0 / 1 | partial | 3851 | 167 |
| gguf-granite4-1b / Q4_K_M | selected-skills | 8192 | 0 / 1 | partial | 8475 | 194 |
| gguf-lfm3-1.7b / Q4_K_M | none | 8192 | 0 / 1 | partial | 7845 | 584 |
| gguf-lfm3-1.7b / Q4_K_M | selected-skills | 8192 | 1 / 9 | completed-with-failed-cases | 273634 | 29892 |
| gguf-bonsai-1.7b / Q1_0 | none | 8192 | 0 / 1 | partial | 1983 | 264 |
| gguf-bonsai-1.7b / Q1_0 | selected-skills | 8192 | 0 / 1 | partial | 4229 | 323 |
| gguf-gemma4-e2b-it / Q4_0 | none | 8192 | 0 / 1 | partial | 615 | 20 |
| gguf-gemma4-e2b-it / Q4_0 | selected-skills | 8192 | 0 / 1 | partial | 1801 | 20 |
| qwen3-4b / Q4_K_M | none | 8192 | 0 / 1 | partial | 3691 | 116 |
| qwen3-4b / Q4_K_M | selected-skills | 8192 | 1 / 9 | completed-with-failed-cases | 112774 | 3240 |
| qwen3-8b / Q4_K_M | none | 8192 | 1 / 9 | partial | 113704 | 5422 |
| qwen3-8b / Q4_K_M | selected-skills | 8192 | 3 / 9 | completed-with-failed-cases | 154007 | 4375 |
| qwen4-35b-a3b / UD-IQ4_XS | none | 8192 | 7 / 9 | completed-with-failed-cases | 100518 | 6831 |
| qwen4-35b-a3b / UD-IQ4_XS | selected-skills | 8192 | 7 / 9 | completed-with-failed-cases | 196663 | 13402 |

Primary requests reserve 8192 output tokens within 32768 context; reasoning is disabled. Conditional 4096-output trajectories remain separately identified and excluded from primary coverage. Inputs are never truncated. Actual usage and unavailable totals remain distinct.

Only S1 is a blocking prerequisite. A blocked trajectory does not demonstrate eight later failures. Functional/architectural checks, visible verification and terminal completion remain separate evidence. Unexpected evaluator/load/resource failures stay unmeasured under corrected v3.

The existing external references are the same new v3 observations also shown in the interrupted ONNX supplement; count them once. Earlier historical campaigns are not pooled or rescored. The ONNX work is deferred and excluded from this GGUF comparison.

One fixed-order trial per condition and one correlated project do not justify population intervals or causal guidance claims. Different quantizations, native templates, cache/pause history and runtime profiles remain confounds. Resource samples are shared/lifetime observations, not exact stage-exclusive peaks.

[Machine-readable conditions and flat stages](engineering-supplemental-native-2026-12-17.generated.json) · [SVG](engineering-supplemental-native-2026-12-17.generated.svg)


Gemma4 E2B instruction is a late inventory-completeness addendum with its own pre-inference freeze; it is not the inaccessible roleplay checkpoint. The original nine-small-model report and its acceptance values are retained unchanged.

A request completed flag records an accepted harness return. A provider generation rejected by the exact-accounting guard may still supply measured output and usage; those measurements are retained.

A provider/preflight input-count disagreement establishes an adapter measurement limitation, not proven input truncation or budget exhaustion. Both counts and the original failure are retained; it does not trigger a smaller output budget.