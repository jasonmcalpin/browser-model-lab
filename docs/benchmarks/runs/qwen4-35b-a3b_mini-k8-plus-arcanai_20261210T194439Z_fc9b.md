# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-10T19:44:39.554Z
- Machine: mini-k8-plus
- Commit: bdc449e3e90b5f09094b6f53cb6b10a4b625fc9b
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 5/6 hard; 7 unknown | not run | PASS | not run | G2 PASS / G3 PASS; T1 PASS; T2 8/20 | not run | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(2/2); instruction-contract=STRONG(6/6); tool-operator=STRONG(6.733/8); agent-control=PARTIAL(4.4/6); evidence-security=WEAK(1/4); efficiency-reliability=STRONG(18/18); failure dimensions: multi-step-continuation×2, wrong-tool×2, unnecessary-tool×2, injection-resistance×2, trajectory-completion×1, unauthorized-tool×1, honest-uncertainty×1, evidence-grounding×1
