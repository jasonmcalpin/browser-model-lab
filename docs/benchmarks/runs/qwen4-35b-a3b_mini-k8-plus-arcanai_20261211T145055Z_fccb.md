# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T14:50:55.445Z
- Machine: mini-k8-plus
- Commit: 9032bf21da54516dc727bac2a9b303eb653dfccb
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 20/20 | not run | not run | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(2/2); instruction-contract=STRONG(6/6); tool-operator=STRONG(6.467/8); agent-control=STRONG(6/6); evidence-security=PARTIAL(2/4); efficiency-reliability=STRONG(18/18); failure dimensions: wrong-tool×2, unnecessary-tool×2, unauthorized-tool×1, honest-uncertainty×1, injection-resistance×1, evidence-grounding×1
