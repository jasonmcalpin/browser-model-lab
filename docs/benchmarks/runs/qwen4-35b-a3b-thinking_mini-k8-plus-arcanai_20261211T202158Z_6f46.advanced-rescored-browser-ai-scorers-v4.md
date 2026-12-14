# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T20:21:58.767Z
- Machine: mini-k8-plus
- Commit: 8f8af802febe615c34893b9859e3bce587b86f46
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 12288 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b-thinking | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 4/20; score 71/100; qualification; completed-with-failed-cases | none |

## Role and failure diagnostics

- **qwen4-35b-a3b-thinking** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1.5/2); instruction-contract=STRONG(5/6); tool-operator=STRONG(6.467/8); agent-control=PARTIAL(4.2/6); evidence-security=STRONG(4/4); efficiency-reliability=PARTIAL(4/6); failure dimensions: multi-step-continuation×2, wrong-tool×2, unnecessary-tool×2, trajectory-completion×1, unauthorized-tool×1, context-isolation×1, output-compactness×1
