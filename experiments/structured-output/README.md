# Targeted structured-output comparison

The reference selection fixes six PR39 cases on Qwen4 nonthinking before scores:
extraction (positive control), conflict/authority/proposal (formatting cases),
and extension/approval adaptation (substantive controls). Two conditions use
prompted JSON and native schema, 2048 output, 8192 context, one existing direct
trial, deterministic sampling, fixed eight-layer Vulkan offload and no speculation.
This is 12 case observations and 16 generations, not the full curation campaign.
The preview's conservative 24-generation ceiling allows the existing maximum
three-trial policy; the selected Qwen4 card actually uses one trial.

ArcanAI PR30 merged as `1f8023b2d701567dedc5a878de241c9b890f6ce8`, after
[final-head CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49204981347).
[Post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49205947127)
passed. BML pins that merged revision. The SDK owns serialization, schema
validation and assessments. BML passes the declarative request and scores the
original visible output through unchanged test cards and semantic scorers.

Schemas are public output shapes only. They contain no enum/const/default,
forced correct value, source-ID allowlist or oracle-derived truth constraint.
Named properties K1/K2/C1/C2/A2 already appear in model-visible contracts. Both
correct and deliberately wrong semantic examples remain schema-valid:

```sh
node --test scripts/structured-output-schemas.test.mjs
node scripts/run-test-card-evaluation.mjs --plan plans/structured-output-mini-native-schema.json --dry-run
node scripts/run-test-card-evaluation.mjs --plan plans/structured-output-mini-prompted-json.json --dry-run
```

Run the two `campaign-*.json` files separately and sequentially through
`experiments/mini-comparison/operate.py --campaign <file> --evidence-directory <unique-directory>`.
Each invocation restarts the existing guarded experimental service, verifies
profile controls and restores original files in its finally path. Production
services are preserved. Do not execute these profiles against unrelated endpoints.
Raw evidence and the final report record actual completion separately from the
frozen selection. Final BML and roadmap PRs remain open for review; WP5 is not started.
