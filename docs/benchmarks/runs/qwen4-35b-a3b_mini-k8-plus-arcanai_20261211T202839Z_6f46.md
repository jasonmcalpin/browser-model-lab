# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T20:28:39.473Z
- Machine: mini-k8-plus
- Commit: 8f8af802febe615c34893b9859e3bce587b86f46
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 8/20; discovery; completed-with-failed-cases | none |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes 7/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1/1); instruction-contract=STRONG(5/5); tool-operator=STRONG(5/6); agent-control=PARTIAL(2/4); evidence-security=WEAK(1/3); efficiency-reliability=STRONG(6/6); failure dimensions: multi-step-continuation×1, trajectory-completion×1, honest-uncertainty×1, unnecessary-tool×1, wrong-tool×1, unauthorized-tool×1, instruction-contract×1, injection-resistance×1, evidence-grounding×1
