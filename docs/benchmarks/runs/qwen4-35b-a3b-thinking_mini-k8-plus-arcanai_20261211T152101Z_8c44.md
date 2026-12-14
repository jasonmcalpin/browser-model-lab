# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T15:21:01.006Z
- Machine: mini-k8-plus
- Commit: 7cea36a4760d6705b240f32b46cbb4eeb5f68c44
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b-thinking | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | not run | not run | failed | budget-768 |

## Role and failure diagnostics

- **qwen4-35b-a3b-thinking** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1/1); instruction-contract=STRONG(3/4); tool-operator=STRONG(3/4); agent-control=STRONG(2/2); evidence-security=STRONG(1/1); efficiency-reliability=PARTIAL(9/18); failure dimensions: instruction-contract×1, schema-shape×1, unnecessary-tool×1, wrong-tool×1
