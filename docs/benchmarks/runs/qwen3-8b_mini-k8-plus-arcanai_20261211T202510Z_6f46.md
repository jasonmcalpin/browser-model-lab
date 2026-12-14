# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T20:25:10.348Z
- Machine: mini-k8-plus
- Commit: 8f8af802febe615c34893b9859e3bce587b86f46
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen3-8b | text-generation / Q4_K_M | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 12/20; discovery; successful | none |

## Role and failure diagnostics

- **qwen3-8b** — probes 9/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1/1); instruction-contract=STRONG(5/5); tool-operator=STRONG(5/6); agent-control=STRONG(3/4); evidence-security=STRONG(3/3); efficiency-reliability=STRONG(6/6); failure dimensions: multi-step-continuation×1, trajectory-completion×1, unnecessary-tool×1, wrong-tool×1
