# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-11T15:24:40.121Z
- Machine: mini-k8-plus
- Commit: 7cea36a4760d6705b240f32b46cbb4eeb5f68c44
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen3-4b | text-generation / Q4_K_M | COMPATIBLE | VALID | not run | 6/6 hard; 2 unknown | 80/120 | not run | not run | not run | not run | none |

## Role and failure diagnostics

- **qwen3-4b** — probes not run; general-game=PARTIAL(0.667/1); scene-roleplay=STRONG(3/4); instruction-contract=WEAK(0/1); tool-operator=UNMEASURED(0/0); agent-control=UNMEASURED(0/0); evidence-security=PARTIAL(2/4); efficiency-reliability=UNMEASURED(0/0); failure dimensions: schema-shape×1, unauthorized-tool×1, verification-discipline×1, evidence-grounding×1, identity-drift×1, relationship-drift×1
