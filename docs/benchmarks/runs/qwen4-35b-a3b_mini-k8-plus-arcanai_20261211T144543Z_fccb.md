# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T14:45:43.817Z
- Machine: mini-k8-plus
- Commit: 9032bf21da54516dc727bac2a9b303eb653dfccb
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | CONSTRAINED | not run | 6/6 hard; 2 unknown | 90/120 | not run | not run | not run | not run | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes not run; general-game=STRONG(0.75/1); scene-roleplay=WEAK(1/4); instruction-contract=STRONG(1/1); tool-operator=UNMEASURED(0/0); agent-control=UNMEASURED(0/0); evidence-security=STRONG(4/4); efficiency-reliability=UNMEASURED(0/0); failure dimensions: context-isolation×1, state-continuity×1, instruction-negation×1
