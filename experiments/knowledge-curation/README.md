# Mini knowledge-curation campaign

`campaign.json` selects four existing installed configurations, sequentially:
Qwen3-4B and Qwen3-8B Q4_K_M with Vulkan and thinking disabled, then Qwen4
UD-IQ4_XS at fixed eight-layer offload with thinking disabled/enabled. All use
8192 allocated context and 2048 reserved output, deterministic sampling, one
concurrent request, no speculation and existing per-card trial policy.

The four plans select the same 16-case gauntlet (12 reference, 4 distinct held-out),
64 planned case observations before internal trials. Two adaptive tests have three
turns each. This is a declared reference discovery campaign, frozen before scores;
it is not a full budget sweep or qualification. Thinking can exhaust this budget;
that is a measured allocation limitation, not automatic proof of reasoning inability.
No model is reinstalled. Existing runtime profiles and start/stop guards are reused.

Validate/preview without loading a model, then run through the established operator:

```sh
pnpm benchmark:tests -- validate --folder test-cards/collections/knowledge-curation
pnpm benchmark:plan -- --plan plans/knowledge-curation-mini-qwen3-8b.json --dry-run
systemd-run --user --unit=bml-knowledge-curation --collect \
  --working-directory="$PWD" /usr/bin/python3 experiments/mini-comparison/operate.py \
  --campaign experiments/knowledge-curation/campaign.json \
  --evidence-directory docs/benchmarks/verification/knowledge-curation-mini-2026-12-14
```

Check available RAM/disk/swap/thermals and inactive experimental services before
starting. The operator owns `bml-mini-eval` and uses existing `qwen4-mini` conventions;
never launch a second campaign concurrently. Memory limits, low-availability guard,
95 C stop, runtime-profile argument verification, readiness checks, bounded request
timeouts and cancellation remain active. Production services/settings/routing are
untouched. Temporary launcher/profile files are restored byte for byte, and
experimental runtimes are stopped. Inspect `operations.json` for each actual outcome;
a zero operator exit alone does not establish completed/valid cases.

Raw schema-19 JSON, summaries and fsynced JSONL invocation journals use the existing
`docs/benchmarks/runs` workflow. Exact prepared input, generations, reasoning/visible
telemetry and partial evidence remain in those artifacts. The catalog generator
projects them without granting discovery qualification. Global host counters cannot
be attributed exclusively to inference. Retain operational logs and summarized host
samples alongside verification evidence; no production routing change is authorized.

`reference-manifest.json` pins the cards, gauntlet, profiles/plans and original source
baseline before scores. `validation/answers.json` is scorer-only authority, never
sent to a model. Reference/held-out partitions are card metadata; the existing
conversation executor records variant `fixed`. They are not generated variants and
have no invented seed. All comparisons use the same fixed scenario identities.

After execution, replay and reproduce report projections without inference:

```sh
node experiments/knowledge-curation/verify-evidence.mjs
python3 experiments/knowledge-curation/report.py
```
