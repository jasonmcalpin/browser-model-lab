# Supplemental engineering laboratory campaign

Corrected v3 cooperative-call acceptance and affirmative Linux isolation. Primary requests reserve 8,192 output tokens within 32,768 context where supported, with reasoning disabled. Conditional 4,096-output conditions remain separate. No input truncation or historical rescoring.

| Model / runtime | Guidance | Output budget | Passed / attempted stages | Unmeasured stages | Input tokens | Output tokens |
| --- | --- | --- | --- | --- | --- | --- |
| onnx-qwen3-0.6b-q4f16-control | none | 8192 | 0 / 1 | 8 | 1726 | 108 |
| onnx-qwen3-0.6b-q4f16-control | selected-skills | 8192 | 0 / 1 | 9 | 4058 | 123 |
| onnx-qwen3-1.7b-q4f16 | none | 8192 | 0 / 1 | 8 | 3883 | 178 |
| onnx-qwen3-1.7b-q4f16 | selected-skills | 8192 | 0 / 1 | 8 | 18612 | 184 |
| onnx-gemma3-1b-it-q4 | none | 8192 | 0 / 1 | 8 | 725 | 176 |
| onnx-gemma3-1b-it-q4 | selected-skills | 8192 | 0 / 1 | 9 | unavailable | unavailable |
| onnx-qwen35-0.8b-q4f16 | none | 8192 | 0 / 1 | 8 | 697 | 23 |
| onnx-qwen35-0.8b-q4f16 | selected-skills | 8192 | 0 / 1 | 8 | 3904 | 8245 |
| onnx-qwen35-0.8b-multimodal | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-qwen35-0.8b-multimodal | selected-skills | 8192 | 0 / 1 | 9 | unavailable | unavailable |
| onnx-qwen35-2b-q4f16 | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-qwen35-2b-q4f16 | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-llama32-1b-instruct-q4f16 | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-llama32-1b-instruct-q4f16 | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-granite4-1b-q4f16 | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-granite4-1b-q4f16 | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-lfm3-1.7b-q4f16 | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-lfm3-1.7b-q4f16 | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-bonsai-1.7b-q4 | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-bonsai-1.7b-q4 | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-qwen3-4b-q4f16-character | none | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| onnx-qwen3-4b-q4f16-character | selected-skills | 8192 | unavailable / 0 | 9 | unavailable | unavailable |
| qwen3-4b | none | 8192 | 0 / 1 | 8 | 3691 | 116 |
| qwen3-4b | selected-skills | 8192 | 1 / 9 | 0 | 112774 | 3240 |
| qwen3-8b | none | 8192 | 1 / 9 | 8 | 113704 | 5422 |
| qwen3-8b | selected-skills | 8192 | 3 / 9 | 0 | 154007 | 4375 |
| qwen4-35b-a3b | none | 8192 | 7 / 9 | 0 | 100518 | 6831 |
| qwen4-35b-a3b | selected-skills | 8192 | 7 / 9 | 0 | 196663 | 13402 |

Completed stages may contain measured failures; partial, unmeasured and unexecuted outcomes remain distinct. Complete-request usage is retained separately from unavailable totals. Per-request allocations are ceilings, not consumption. Download/loading time and shared system/GPU measurements are not model-exclusive costs.

## Excluded or unavailable

- **onnx-deepseek-r1-distill-qwen-1.5b-q4f16**: Reasoning-distilled checkpoint has no verified reasoning-disable control; hiding reasoning is not disabling it.
- **onnx-smollm2-1.7b-instruct-q4f16**: Observed native context 8192 is below unchanged scenario minimum 16384. A 4096 output condition cannot repair this intrinsic context requirement.
- **onnx-falcon3-1b-instruct-q4f16**: Observed native context 8192 is below unchanged scenario minimum 16384. A 4096 output condition cannot repair this intrinsic context requirement.
- **onnx-gemma4-e2b-roleplay-q4f16**: Exact ONNX checkpoint metadata unavailable: HTTP Error 401: Unauthorized
- **onnx-violet-1b4-chat-q8**: Observed native context 4096 is below unchanged scenario minimum 16384. A 4096 output condition cannot repair this intrinsic context requirement.
- **deepseek-coder-1.3b-ollama**: Installed Ollama template exposes no tool protocol; BML has no registered exact prepared-input counter for this deployment. No Node-compatible baseline demonstrated.
- **deepseek-coder-6.7b-ollama**: Installed Ollama template exposes no tool protocol; BML has no registered exact prepared-input counter for this deployment. No Node-compatible baseline demonstrated.
- **deepseek-r1-7b-ollama**: Installed reasoning-distilled checkpoint has no verified reasoning-disable control.
- **deepseek-r1-1.5b-ollama**: Installed reasoning-distilled checkpoint has no verified reasoning-disable control.
- **mac**: User confirmed no remote access is configured; not inventoried or executed.
- **luna-7b-a4b-roleplay**: Pending prospect, outside active testing/*.json inventory; potential mradermacher/Luna-7B-A4B-i1-GGUF requires separate exact-checkpoint deployment review.
- **infinityrp-v1-7b**: Pending prospect, outside active testing/*.json inventory; potential mradermacher/InfinityRP-v1-7B-GGUF requires separate exact-checkpoint deployment review.

## Evidence limits

One embedded project, correlated stages, one fixed-order trial per condition. No population intervals, causal skill effects or cross-quantization equivalence claims.

Unexecuted fallback stages mean the predeclared trigger was not established; they are excluded from primary coverage. Initialization failures are runtime compatibility observations, not nine demonstrated model-quality failures. A missing measurement is null. File/digest checks are host observations; call checks retain the cooperative-process integrity limitation.

Machine-readable stage/request data: [JSON](engineering-supplemental-2026-12-16.generated.json). Primary-stage overview: [SVG](engineering-supplemental-2026-12-16.generated.svg).
