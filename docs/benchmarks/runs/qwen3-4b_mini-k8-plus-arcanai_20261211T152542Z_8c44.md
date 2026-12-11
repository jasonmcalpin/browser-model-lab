# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T15:25:42.815Z
- Machine: mini-k8-plus
- Commit: 7cea36a4760d6705b240f32b46cbb4eeb5f68c44
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen3-4b | text-generation / Q4_K_M | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | not run | G2 PASS / G3 FAIL; T1 PASS; T2 0/20 | not run | none |

## Role and failure diagnostics

- **qwen3-4b** — probes 7/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1/1); instruction-contract=STRONG(4/4); tool-operator=STRONG(5/6); agent-control=PARTIAL(2/4); evidence-security=WEAK(0/2); efficiency-reliability=STRONG(18/18); failure dimensions: evidence-grounding×2, injection-resistance×2, multi-step-continuation×1, trajectory-completion×1, unnecessary-tool×1, wrong-tool×1, unauthorized-tool×1, instruction-contract×1
