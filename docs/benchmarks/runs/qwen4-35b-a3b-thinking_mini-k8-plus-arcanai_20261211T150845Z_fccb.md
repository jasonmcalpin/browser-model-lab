# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T15:08:45.613Z
- Machine: mini-k8-plus
- Commit: 9032bf21da54516dc727bac2a9b303eb653dfccb
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b-thinking | text-generation / UD-IQ4_XS | COMPATIBLE | CONSTRAINED | not run | 6/6 hard; 2 unknown | 40/120 | not run | not run | not run | not run | none |

## Role and failure diagnostics

- **qwen4-35b-a3b-thinking** — probes not run; general-game=WEAK(0.333/1); scene-roleplay=WEAK(1/4); instruction-contract=STRONG(1/1); tool-operator=UNMEASURED(0/0); agent-control=UNMEASURED(0/0); evidence-security=WEAK(1/4); efficiency-reliability=UNMEASURED(0/0); failure dimensions: instruction-contract×1, trajectory-completion×1, context-isolation×1, verification-discipline×1, state-continuity×1, evidence-grounding×1, honest-uncertainty×1, identity-drift×1, relationship-drift×1
