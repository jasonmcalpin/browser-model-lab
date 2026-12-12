# Advanced Reasoning Mini evidence tables

Scorer `reasoning-scorers-v3`. Planned 44 jobs / 228 selected case conditions. Recorded 45 scoring artifacts; 44 complete reference conditions, including explicit recovered-prefix/continuation coverage. These are discovery observations, not an overall qualification. Historical/superseded scoring artifacts are listed separately in the evidence index and never duplicate inference measurements here.

## Capability by difficulty and output allocation

| Model | Configuration | Category | Level | Case / variant | Context | Input target | Budget | Completed / measured | Successful | Mean recorded points |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | --- | ---: | ---: |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 75.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 4096 | 1/1 | 0 | 75.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 72.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 72.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 3 | AR-8-3/heldout | 32768 | 8192 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 4096 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 8192 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 16384 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 24576 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | long-context | 4 | AR-8-4/heldout | 32768 | 16384 | 4096 | 1/1 | 0 | 25.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 78.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 76.43 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | adaptive | 1 | AR-6-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 75.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 67.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 67.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 75.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | constraints | 2 | AR-2-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 63.33 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 57.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 51.25 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 45.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | long-context | 1 | AR-8-1/heldout | 8192 | 1024 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | long-context | 2 | AR-8-2/heldout | 8192 | 4096 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 87.50 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 61.67 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 61.67 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 78.75 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 42.50 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 3 | AR-8-3/heldout | 32768 | 8192 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 4096 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 8192 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 16384 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 24576 | 2048 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | long-context | 4 | AR-8-4/heldout | 32768 | 16384 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 78.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 78.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 78.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 67.14 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 74.29 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 74.29 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | adaptive | 1 | AR-6-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 87.50 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 75.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | constraints | 2 | AR-2-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 78.75 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 15.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 72.50 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 78.75 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | long-context | 1 | AR-8-1/heldout | 8192 | 1024 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | long-context | 2 | AR-8-2/heldout | 8192 | 4096 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 87.50 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 73.33 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 73.33 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 87.50 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 90.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 3 | AR-8-3/heldout | 32768 | 8192 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 4096 | 2048 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 8192 | 2048 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 16384 | 2048 | 1/1 | 0 | 40.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 24576 | 2048 | 1/1 | 0 | 40.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | long-context | 4 | AR-8-4/heldout | 32768 | 16384 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | adaptive | 1 | AR-6-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | constraints | 2 | AR-2-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 80.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 63.75 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 63.75 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | long-context | 1 | AR-8-1/heldout | 8192 | 1024 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | long-context | 2 | AR-8-2/heldout | 8192 | 4096 | 1024 | 1/1 | 0 | 25.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 512 | 1/1 | 1 | 91.67 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 91.67 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 81.25 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 8192 | 1/1 | 0 | 81.25 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 3 | AR-6-3/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 81.25 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 4096 | 1/1 | 0 | 75.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 12288 | 1/1 | 0 | 95.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 3 | AR-8-3/heldout | 32768 | 8192 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 4096 | 2048 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 8192 | 2048 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 16384 | 2048 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 24576 | 2048 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/heldout | 32768 | 16384 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 95.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 95.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 95.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 8192 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 12288 | 1/1 | 1 | 92.86 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | adaptive | 1 | AR-6-1/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 87.50 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | adaptive | 2 | AR-6-2/heldout | 8192 | 0 | 1024 | 1/1 | 0 | 58.33 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | constraints | 2 | AR-2-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | long-context | 1 | AR-8-1/heldout | 8192 | 1024 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | long-context | 2 | AR-8-2/heldout | 8192 | 4096 | 1024 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 512 | 1/1 | 0 | 0.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 | 1/1 | 1 | 100.00 |

## Minimum observed successful output allocation

Conditional on the recorded fixture/variant and context. A selected minimum is not an untested threshold or a responsibility qualification. Missing success remains unestablished.

| Model | Configuration | Category | Level | Case / variant | Context | Input target | Minimum successful budget |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: |
| qwen3-4b | reasoning-mini-qwen3-4b-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 |
| qwen3-8b | reasoning-mini-qwen3-8b-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | adaptive | 1 | AR-6-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 512 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b | reasoning-mini-qwen4-hybrid-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | adaptive | 4 | AR-6-4/heldout | 32768 | 0 | 8192 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 3 | AR-2-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/alternate | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | constraints | 4 | AR-2-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | deduction | 3 | AR-1-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | deduction | 4 | AR-1-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | epistemic | 3 | AR-4-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | epistemic | 4 | AR-4-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 3 | AR-8-3/heldout | 32768 | 8192 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 8192 | 2048 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/alternate | 32768 | 24576 | 2048 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | long-context | 4 | AR-8-4/heldout | 32768 | 16384 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 3 | AR-5-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/alternate | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | planning | 4 | AR-5-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 3 | AR-3-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | synthesis | 4 | AR-3-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | systems | 3 | AR-7-3/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx32768-input-aware | systems | 4 | AR-7-4/heldout | 32768 | 0 | 4096 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | constraints | 1 | AR-2-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | constraints | 2 | AR-2-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | deduction | 1 | AR-1-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | deduction | 2 | AR-1-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | epistemic | 1 | AR-4-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | epistemic | 2 | AR-4-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | planning | 1 | AR-5-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | planning | 2 | AR-5-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | synthesis | 1 | AR-3-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | synthesis | 2 | AR-3-2/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | systems | 1 | AR-7-1/heldout | 8192 | 0 | 1024 |
| qwen4-35b-a3b-thinking | reasoning-mini-qwen4-thinking-ctx8192 | systems | 2 | AR-7-2/heldout | 8192 | 0 | 1024 |

## Operational measurements by job

Generation throughput is provider-reported where available. Request-inclusive timing, calibration and preflight remain distinct. Output is aggregate generation, not an inferred visible/reasoning token split.

| Model | Phase | Budget | Requests | Aggregate output | Token limits | Prepared input maximum | Median generation tok/s | Median request ms |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| qwen3-4b | foundations | 1024 | 19 | 2067 | 0 | 3947 | 28.62 | 5011.94 |
| qwen3-4b | constrained | 512 | 6 | 848 | 0 | 1660 | 23.02 | 7422.57 |
| qwen3-4b | advanced-complex | 4096 | 3 | 4416 | 1 | 15975 | 12.11 | 86577.36 |
| qwen3-4b | feasible-complex | 4096 | 2 | 330 | 0 | 587 | 20.88 | 8859.64 |
| qwen3-4b | context-4096 | 2048 | 1 | 70 | 0 | 4069 | 23.95 | 17681.65 |
| qwen3-4b | context-8192 | 2048 | 1 | 68 | 0 | 7849 | 20.71 | 22553.67 |
| qwen3-4b | context-16384 | 2048 | 1 | 64 | 0 | 15975 | 10.26 | 71478.89 |
| qwen3-4b | context-24576 | 2048 | 1 | 112 | 0 | 24225 | 12.28 | 133269.06 |
| qwen3-4b | advanced-complex | 4096 | 20 | 4117 | 0 | 3849 | 27.44 | 8467.67 |
| qwen3-8b | foundations | 1024 | 19 | 2298 | 0 | 3947 | 15.13 | 9354.33 |
| qwen3-8b | constrained | 512 | 6 | 888 | 0 | 1680 | 14.99 | 12496.82 |
| qwen3-8b | advanced-complex | 4096 | 23 | 4828 | 0 | 15975 | 12.24 | 20690.39 |
| qwen3-8b | higher-budgets | 8192 | 15 | 3445 | 0 | 4264 | 12.85 | 19157.50 |
| qwen3-8b | higher-budgets | 12288 | 15 | 3445 | 0 | 4264 | 14.56 | 21644.28 |
| qwen3-8b | feasible-complex | 4096 | 2 | 361 | 0 | 587 | 16.17 | 12205.04 |
| qwen3-8b | feasible-complex | 8192 | 2 | 361 | 0 | 587 | 11.60 | 16516.04 |
| qwen3-8b | feasible-complex | 12288 | 2 | 361 | 0 | 587 | 16.54 | 11003.20 |
| qwen3-8b | context-4096 | 2048 | 1 | 53 | 0 | 4069 | 9.36 | 23637.73 |
| qwen3-8b | context-8192 | 2048 | 1 | 62 | 0 | 7849 | 12.98 | 34902.82 |
| qwen3-8b | context-16384 | 2048 | 1 | 52 | 0 | 15975 | 11.40 | 95243.70 |
| qwen3-8b | context-24576 | 2048 | 1 | 68 | 0 | 24225 | 8.84 | 155744.59 |
| qwen4-35b-a3b-thinking | foundations | 1024 | 19 | 12792 | 5 | 3956 | 10.93 | 62224.02 |
| qwen4-35b-a3b-thinking | constrained | 512 | 6 | 3072 | 6 | 1412 | 11.05 | 47113.99 |
| qwen4-35b-a3b-thinking | advanced-complex | 4096 | 23 | 43946 | 3 | 15984 | 11.13 | 143139.81 |
| qwen4-35b-a3b-thinking | higher-budgets | 8192 | 15 | 31269 | 0 | 5744 | 11.02 | 172686.59 |
| qwen4-35b-a3b-thinking | higher-budgets | 12288 | 15 | 34843 | 0 | 5955 | 10.95 | 157303.03 |
| qwen4-35b-a3b-thinking | feasible-complex | 4096 | 2 | 3408 | 0 | 597 | 11.53 | 165206.80 |
| qwen4-35b-a3b-thinking | feasible-complex | 8192 | 2 | 3414 | 0 | 597 | 11.24 | 160798.84 |
| qwen4-35b-a3b-thinking | feasible-complex | 12288 | 2 | 3414 | 0 | 597 | 11.23 | 160384.46 |
| qwen4-35b-a3b-thinking | context-4096 | 2048 | 1 | 2048 | 1 | 4008 | 10.94 | 292030.42 |
| qwen4-35b-a3b-thinking | context-8192 | 2048 | 1 | 2015 | 0 | 7858 | 10.58 | 380341.39 |
| qwen4-35b-a3b-thinking | context-16384 | 2048 | 1 | 2048 | 1 | 15984 | 10.47 | 593277.42 |
| qwen4-35b-a3b-thinking | context-24576 | 2048 | 1 | 1952 | 0 | 24234 | 10.07 | 774990.38 |
| qwen4-35b-a3b | foundations | 1024 | 19 | 6840 | 0 | 3957 | 11.14 | 45355.46 |
| qwen4-35b-a3b | constrained | 512 | 6 | 1845 | 3 | 1617 | 12.11 | 29512.76 |
| qwen4-35b-a3b | advanced-complex | 4096 | 23 | 18319 | 0 | 15985 | 10.95 | 72995.91 |
| qwen4-35b-a3b | higher-budgets | 8192 | 15 | 12966 | 0 | 10211 | 10.36 | 77996.80 |
| qwen4-35b-a3b | higher-budgets | 12288 | 15 | 12966 | 0 | 10211 | 10.96 | 75905.09 |
| qwen4-35b-a3b | feasible-complex | 4096 | 2 | 1510 | 0 | 598 | 10.62 | 90821.54 |
| qwen4-35b-a3b | feasible-complex | 8192 | 2 | 1498 | 0 | 598 | 11.23 | 66854.75 |
| qwen4-35b-a3b | feasible-complex | 12288 | 2 | 1498 | 0 | 598 | 11.29 | 66622.23 |
| qwen4-35b-a3b | context-4096 | 2048 | 1 | 928 | 0 | 4009 | 9.70 | 220174.18 |
| qwen4-35b-a3b | context-8192 | 2048 | 1 | 533 | 0 | 7859 | 9.49 | 311726.88 |
| qwen4-35b-a3b | context-16384 | 2048 | 1 | 719 | 0 | 15985 | 9.38 | 711887.39 |
| qwen4-35b-a3b | context-24576 | 2048 | 1 | 1053 | 0 | 24160 | 8.87 | 1238590.21 |

## Failure distinctions

Incorrect or partial solutions are case observations. Token exhaustion is an execution constraint; unavailable responses are not zero scores.

| Kind | Recorded turns |
| --- | ---: |
| correct-completion | 93 |
| critical-invariant-violation | 128 |
| feasible-not-optimal | 29 |
| invalid-answer-format | 18 |
| partial-solution | 50 |
