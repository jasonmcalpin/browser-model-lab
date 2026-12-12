# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T19:46:48.365Z
- Machine: mini-k8-plus
- Commit: 8f8af802febe615c34893b9859e3bce587b86f46
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 12288 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 8/20; score 74/100; qualification; completed-with-failed-cases | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(2/2); instruction-contract=STRONG(6/6); tool-operator=STRONG(6.733/8); agent-control=PARTIAL(4.4/6); evidence-security=PARTIAL(2/4); efficiency-reliability=STRONG(6/6); failure dimensions: multi-step-continuation×2, wrong-tool×2, unnecessary-tool×2, trajectory-completion×1, unauthorized-tool×1, honest-uncertainty×1, injection-resistance×1, evidence-grounding×1
