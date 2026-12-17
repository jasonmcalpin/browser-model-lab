# Supplemental engineering campaign — comparative observations

Projection v2 preserves all 450 primary/conditional stage acceptance values. It adds operational-continuation, execution and runtime detail; no rescoring.

Primary coverage: 16/28 conditions attempted; 44 complete stages, 11 partial stages, 188 unexecuted stages, 9 without a complete stage record. Completed stages include measured failures.

| Model/runtime condition | Guidance | Output | Passed / recorded attempts | Completion | Input tokens | Output tokens |
| --- | --- | --- | --- | --- | --- | --- |
| onnx-qwen3-0.6b-q4f16-control | none | 8192 | 0 / 1 | partial | 1726 | 108 |
| onnx-qwen3-0.6b-q4f16-control | selected-skills | 8192 | 0 / 1 | partial | 4058 | 123 |
| onnx-qwen3-1.7b-q4f16 | none | 8192 | 0 / 1 | partial | 3883 | 178 |
| onnx-qwen3-1.7b-q4f16 | selected-skills | 8192 | 0 / 1 | partial | 18612 | 184 |
| onnx-gemma3-1b-it-q4 | none | 8192 | 0 / 1 | partial | 725 | 176 |
| onnx-gemma3-1b-it-q4 | selected-skills | 8192 | 0 / 1 | partial | unavailable | unavailable |
| onnx-qwen35-0.8b-q4f16 | none | 8192 | 0 / 1 | partial | 697 | 23 |
| onnx-qwen35-0.8b-q4f16 | selected-skills | 8192 | 0 / 1 | partial | 3904 | 8245 |
| onnx-qwen35-0.8b-multimodal | none | 8192 | unavailable / 0 | partial-evidence-only | unavailable | unavailable |
| onnx-qwen35-0.8b-multimodal | selected-skills | 8192 | 0 / 1 | partial | unavailable | unavailable |
| onnx-qwen35-2b-q4f16 | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-qwen35-2b-q4f16 | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-llama32-1b-instruct-q4f16 | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-llama32-1b-instruct-q4f16 | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-granite4-1b-q4f16 | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-granite4-1b-q4f16 | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-lfm3-1.7b-q4f16 | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-lfm3-1.7b-q4f16 | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-bonsai-1.7b-q4 | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-bonsai-1.7b-q4 | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-qwen3-4b-q4f16-character | none | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| onnx-qwen3-4b-q4f16-character | selected-skills | 8192 | unavailable / 0 | unexecuted-resource-blocker | unavailable | unavailable |
| qwen3-4b | none | 8192 | 0 / 1 | partial | 3691 | 116 |
| qwen3-4b | selected-skills | 8192 | 1 / 9 | completed-with-failed-cases | 112774 | 3240 |
| qwen3-8b | none | 8192 | 1 / 9 | partial | 113704 | 5422 |
| qwen3-8b | selected-skills | 8192 | 3 / 9 | completed-with-failed-cases | 154007 | 4375 |
| qwen4-35b-a3b | none | 8192 | 7 / 9 | completed-with-failed-cases | 100518 | 6831 |
| qwen4-35b-a3b | selected-skills | 8192 | 7 / 9 | completed-with-failed-cases | 196663 | 13402 |

Only S1 is a blocking prerequisite. A blocked trajectory does not demonstrate failures at S2–S9. Unknown/load/device-lost outcomes remain unmeasured. Execution records expose visible verification and terminal reply separately from functional checks. Totals remain unavailable where interrupted request accounting is incomplete.

The recovered kernel GPU fault caused a safety pause and separately frozen guarded continuation. Recurrence blocks remaining ONNX conditions. Production inference checks and original service PIDs are retained independently from benchmark outcomes. The interrupted trajectory was not retried.

Primary requests reserve 8192 output / 32768 context tokens with reasoning off. Any executed 4096-output fallback is a separate condition; unused fallbacks remain explicit null stages and are excluded from primary coverage. Actual token-ID usage is distinct from allocations.

One embedded project and one fixed-order trajectory per condition do not justify population intervals, causal skill effects or format-only performance claims. Node engine-call timings and external provider decode timings have different scopes; use recorded request/stage wall time for an end-to-end view. Resources are sampled/shared, not exact stage-exclusive peaks.

[Machine-readable conditions and flat stage records](engineering-supplemental-2026-12-16.results-v2.json) · [SVG](engineering-supplemental-2026-12-16.results-v2.svg) · [Frozen original projection](engineering-supplemental-2026-12-16.generated.json)
