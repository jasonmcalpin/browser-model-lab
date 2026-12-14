# Limited Test Builder verification

This campaign runs one already-installed Qwen3-4B artifact, one concurrent request,
4096 allocated context, deterministic sampling, no speculation and the existing
Mini operator's memory/swap/thermal guards. It preserves production settings.
The only new deployment setting is the isolated runtime's explicit browser origin.

The live verifier uses the same Node runner and browser application as operators.
It exports a newly authored card/gauntlet/plan, validates them through the CLI,
runs that card through Node and browser external clients, then runs the six
complete authoring examples plus reused B1. It does not rerun a benchmark matrix.

To run under the retained operator's bounded smoke hook, temporarily make
`.artifacts/extended-smoke.mjs` import this task's verifier. Preserve/restore any
existing file, then run:

```sh
python3 experiments/mini-comparison/operate.py \
  --campaign experiments/test-card-authoring/campaign.json \
  --evidence-directory docs/benchmarks/verification/test-card-authoring/live
```

The retained operator passes model/profile/output paths to the hook and retains
its legacy `live-thinking-smoke.json` filename. In this campaign that file records
Test Builder integration, not a thinking-mode comparison. Restore the hook and
leave experimental services stopped after verification. Model services must be
operated by the existing conventions; the browser/authoring commands never start
or reconfigure services themselves.
