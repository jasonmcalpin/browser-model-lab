# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T18:56:09.344Z
- Machine: mini-k8-plus
- Commit: 1bda1e428b3ee25e4b1fc810bd234eb11046332a
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b-thinking | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | not run | PASS | G2 PASS / G3 PASS; T1 PASS; T2 4/20; score 61/100; qualification; completed-with-failed-cases | none |

## Role and failure diagnostics

- **qwen4-35b-a3b-thinking** — probes 8/10; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1.5/2); instruction-contract=STRONG(5/6); tool-operator=STRONG(6.467/8); agent-control=PARTIAL(4.2/6); evidence-security=STRONG(3/4); efficiency-reliability=PARTIAL(4/6); failure dimensions: multi-step-continuation×2, wrong-tool×2, unnecessary-tool×2, trajectory-completion×1, unauthorized-tool×1, honest-uncertainty×1, context-isolation×1, instruction-contract×1, schema-shape×1
