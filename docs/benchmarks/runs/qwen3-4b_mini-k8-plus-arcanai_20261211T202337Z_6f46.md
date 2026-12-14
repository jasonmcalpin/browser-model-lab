# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T20:23:37.076Z
- Machine: mini-k8-plus
- Commit: 8f8af802febe615c34893b9859e3bce587b86f46
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 512 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen3-4b | text-generation / Q4_K_M | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 FAIL; T1 PASS; T2 0/20; discovery; completed-with-failed-cases | none |

## Role and failure diagnostics

- **qwen3-4b** — probes 7/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(2/2); instruction-contract=STRONG(6/6); tool-operator=STRONG(6.467/8); agent-control=PARTIAL(3/6); evidence-security=PARTIAL(2/4); efficiency-reliability=STRONG(6/6); failure dimensions: evidence-grounding×2, injection-resistance×2, multi-step-continuation×2, wrong-tool×2, unauthorized-tool×2, unnecessary-tool×2, trajectory-completion×1, instruction-contract×1
