# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-10T18:34:34.550Z
- Machine: mini-k8-plus
- Commit: b05274a491057f26452d26f6ce20331c68e4e96d
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 5/6 hard; 7 unknown | not run | PASS | not run | not run | G2 PASS / G3 PASS; T1 PASS; T2 20/20 | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(2/2); instruction-contract=STRONG(6/6); tool-operator=STRONG(6.733/8); agent-control=STRONG(6/6); evidence-security=WEAK(1/4); efficiency-reliability=STRONG(18/18); failure dimensions: wrong-tool×2, unnecessary-tool×2, injection-resistance×2, unauthorized-tool×1, honest-uncertainty×1, evidence-grounding×1
