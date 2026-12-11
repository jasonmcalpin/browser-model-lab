# Qwen3 operator control correction

Review of the initial eight Qwen3 artifacts found that the operator launcher
omitted `--load-mode`, `--lazy-mode` and `--cors-origins` while their runtime
profiles declared explicit values. The pinned runtime defaults to auto load,
auto lazy reads and CORS `*`. Auto loading selected mmap; Qwen3 has no Qwen4
per-layer table, so no measured quality change is attributed to lazy mode.
Context 4096, one slot/request, greedy sampling, offload and output budgets were
correct. Nevertheless, the effective controls did not exactly match their
recorded declarations. This is an operator/adapter provenance failure, not a
model-quality or scorer failure.

`initial-qwen3-profile-mismatch.json` retains original argv, endpoint observations
and exact affected artifact references. All eight raw artifacts and their
summaries remain unchanged. The established exclusions document marks these
observations as replaced for qualification; no score is edited.

The bounded correction adds the three explicit flags, declares the actual
8085 loopback CORS origin in v2 Qwen3 profiles, and verifies actual `/proc/PID/cmdline`
values against declared execution controls before scored requests. The helper
now accepts an evidence directory and a configuration subset so the eight jobs
can be rerun without repeating valid Qwen4 jobs or overwriting operator evidence.

This does not change BML/ArcanAI executable code, fixtures, scorer semantics,
trial policies, token ceilings or `receipt-history-v3`. New source/configuration
identities distinguish replacement evidence. After the thinking jobs finish,
run the existing plans through:

```sh
python3 experiments/mini-comparison/operate.py \
  --evidence-directory docs/benchmarks/verification/mini-comparison-2026-12-11/rerun-qwen3 \
  --configurations qwen3-4b qwen3-8b
```

Acceptance is eight successful replacement jobs, matched actual argv controls,
retained originals/exclusions, and stopped experimental services with production
settings preserved. Final verification and the consolidated report record the
executed results rather than treating this procedure as completion evidence.
