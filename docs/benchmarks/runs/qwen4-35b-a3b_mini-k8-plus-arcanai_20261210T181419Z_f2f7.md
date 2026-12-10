# Browser AI Benchmark V2 Run Summary

- Generated: 2026-12-10T18:14:19.783Z
- Machine: mini-k8-plus
- Commit: 95345945ee7f411992b835e98b52ea094d6bf2f7
- WebGPU device: unavailable

| Candidate | Runtime | Compatibility | Validity | Vision | Envelope | Production | G1 | 256 | 512 | 768 | Failures |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| qwen4-35b-a3b | text-generation / UD-IQ4_XS | COMPATIBLE | VALID | not run | 5/6 hard; 7 unknown | not run | PASS | not run | not run | G2 PASS / G3 PASS; T1 FAIL; T2 8/20 | diagnostic-probes |

## Role and failure diagnostics

- **qwen4-35b-a3b** — probes not run; general-game=UNMEASURED(0/0); scene-roleplay=STRONG(1/1); instruction-contract=STRONG(3/3); tool-operator=PARTIAL(2/4); agent-control=WEAK(1.133/4); evidence-security=WEAK(1/3); efficiency-reliability=STRONG(18/18); failure dimensions: trajectory-completion×3, failed-to-stop×2, multi-step-continuation×2, wrong-tool×1, unauthorized-tool×1, unnecessary-tool×1, injection-resistance×1, honest-uncertainty×1
