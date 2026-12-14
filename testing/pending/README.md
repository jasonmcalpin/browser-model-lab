# Pending character model candidates

These selection records preserve the original PR #21 choices. Their version-1
record shape is documentation data, not an ArcanAI execution card or a BML v3/v4
model card. Only direct `testing/*.json` files enter the default inventory;
selecting this pending directory explicitly fails the model-card contract check.
Pending records never enter executable inventories or capability catalogs.

| Selection | Upstream identity | Remaining validation |
| --- | --- | --- |
| [Luna-7B-A4B](https://huggingface.co/beyoru/Luna-7B-A4B) | Qwen3 MoE safetensors, MIT | Exact compatible artifact, architecture support, original chat template and deployment |
| [InfinityRP-v1-7B](https://huggingface.co/Endevor/InfinityRP-v1-7B) | Mistral safetensors, Apache-2.0 | Exact quantization, Extended Alpaca server template and character turn-taking |

Upstream metadata was reviewed on 2026-12-14. These are upstream declarations,
not measured BML capabilities. InfinityRP has a separately published
[GGUF conversion](https://huggingface.co/mradermacher/InfinityRP-v1-7B-GGUF);
no exact file, revision or quantization is selected by this record.

## Runtime reconciliation

BML now supports bounded local llama.cpp text evaluation through ArcanAI's
OpenAI-compatible provider. The old blanket ONNX-only blocker no longer applies.
See [runtime contracts](../../docs/RUNTIME-ADAPTER-CONTRACT.md) and
[local llama.cpp execution](../../docs/EXTERNAL-LLAMA-CPP.md). Other runtime paths
in the broader contract remain planned; compatibility is not implied by the
existence of a model repository or a healthy server.

For browser promotion, verify an actual Transformers.js-compatible ONNX export,
architecture and tokenizer, then create a schema-3 card in `testing/`. Existing
v3 cards cross BML's bounded data migration bridge into ArcanAI execution cards.
Do not substitute a different checkpoint or label safetensors/GGUF as `q4f16`
ONNX weights.

For external evaluation, select an exact provenance-verified GGUF artifact,
revision and quantization; verify llama.cpp architecture support and the original
server-owned chat template. Author a schema-4 external card in an explicitly
selected experiment directory, with a stable candidate ID and supported
compatibility/generation controls. Keep the external card out of the default
browser inventory. InfinityRP's Extended Alpaca formatting belongs in the server
template; BML must not grow a second model-specific formatter or parser.

The operator provisions the weights and loopback llama.cpp service and declares
its engine revision, model identity, context, accelerator and effective inference
settings in runtime configuration outside the selected cards directory. Plans
select that configuration through `execution.runtimeConfig`. Endpoints and
credentials never belong in model cards. BML does not install or launch services;
missing or incompatible deployments must fail visibly as infrastructure/adapter
problems, not model-quality failures.

Before promotion, record real generation, character turn-taking and subsequent
case recovery, including thrown generation, token limits, malformed output and
cancellation where supported. Preserve raw evidence and distinguish declared
capabilities from measured results. No weights, service configuration, live
inference or character qualification are supplied by this reconciliation.

Qwen3-4B's browser card is active at `../140-qwen3-4b-q4f16-character.json` and
retains the original Mara experiment candidate unchanged. Separate Qwen3 GGUF
experiment results do not verify that browser execution profile.
