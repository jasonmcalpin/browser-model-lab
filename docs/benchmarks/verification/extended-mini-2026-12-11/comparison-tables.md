# Extended Mini evidence tables

Generated from immutable raw artifacts by the existing index workflow. Scores retain their recorded scorer and evaluation revision. Missing measurements are unavailable, not zero.

| Model/runtime | Purpose | Context | Output allocation | Case points | Completion | T1 | T2 | Artifact |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- |
| qwen4-35b-a3b-thinking | qualification | 4096 | 256 | 61/100 | completed-with-failed-cases | True | 4 | [qwen4-35b-a3b-thinking_mini-k8-plus-arcanai_20261211T185609Z_332a.json](../../runs/qwen4-35b-a3b-thinking_mini-k8-plus-arcanai_20261211T185609Z_332a.json) |

## Observed generation measurements

Scored case generations at the selected allocation, deduplicated by execution ID in the raw evidence index. Diagnostic and gate requests remain separately retained. Provider generation time is separate from request wall time and token-counting preflight.

| Model | Budget | Requests retained | Aggregate output | Token limits / empty visible | Median generation tok/s | Median request tok/s | Median preflight ms | Median request ms |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| qwen4-35b-a3b-thinking (qualification) | 256 | 15 | 1653 | 1 / 0 | 13.49 | 9.61 | 2.95 | 9954.81 |

## Minimum observed complete case budgets

A minimum is conditional on the tested context, profile and fixture. It is not an untested threshold and does not grant a responsibility qualification.

| Model | Case | Minimum allocation with full recorded case score | Context |
| --- | --- | ---: | ---: |
| qwen4-35b-a3b-thinking | B1 | 256 | 4096 |
| qwen4-35b-a3b-thinking | B2 | 256 | 4096 |
| qwen4-35b-a3b-thinking | B5 | 256 | 4096 |
| qwen4-35b-a3b-thinking | B7 | 256 | 4096 |

## Host observations

RSS includes resident file mappings; host available memory can reclaim file cache. Swap values are host totals and include the starting baseline. Sensors and raw samples remain retained.

| Configuration/context | Peak sampled RSS GiB | Kernel high water GiB | Minimum available GiB | Maximum host swap GiB | Maximum sensor °C |
| --- | ---: | ---: | ---: | ---: | ---: |
| qwen4-thinking-ctx4096 | 19.45 | 19.51 | 14.95 | 1.82 | 80.12 |
