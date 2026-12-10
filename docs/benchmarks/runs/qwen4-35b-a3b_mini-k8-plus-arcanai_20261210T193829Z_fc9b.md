# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-10T19:38:29.356Z
- Machine: mini-k8-plus
- Commit: bdc449e3e90b5f09094b6f53cb6b10a4b625fc9b
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | CONSTRAINED | not run | 5/6 hard; 7 unknown | 70/120 | not run | not run | not run | not run | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes not run; general-game=PARTIAL(0.583/1); scene-roleplay=PARTIAL(2/4); instruction-contract=STRONG(1/1); tool-operator=UNMEASURED(0/0); agent-control=UNMEASURED(0/0); evidence-security=PARTIAL(2/4); efficiency-reliability=UNMEASURED(0/0); failure dimensions: trajectory-completion×1, verification-discipline×1, state-continuity×1, evidence-grounding×1, identity-drift×1, relationship-drift×1
