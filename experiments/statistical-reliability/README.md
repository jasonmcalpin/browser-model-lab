# WP5 Mini statistical reference campaign

Authoritative definitions: population-definition.json, frozen population.json,
campaign-definition.json, study.json and generated ordinary BML plans. Run
`node scripts/fixture-population.mjs --definition experiments/statistical-reliability/population-definition.json --manifest experiments/statistical-reliability/population.json --check`
to reproduce the eight cards and sampling frame without a model. The initial
OS-uniform sample indexes were recorded before execution; do not redraw after
scores. `prepare.mjs` deterministically materializes plans and the study from
campaign-definition.json and the frozen population. It never runs inference.

The campaign asks three limited questions: how full-pass rates vary across a
finite generated scheduling frame; whether one selected fixture repeats
consistently; and how paired conditions differ by model, output mode, reasoning
mode and one additional reasoning budget. It is not a complete gauntlet rerun.

There are five conditions, eight primary fixtures each (four Level 2 and four
Level 3), plus two additional executions of the first sampled Level 2 fixture
in each of the first four conditions. This is **13 jobs, 48 case observations
and 48 generations** with existing one-trial deterministic cards. The 2048-token
thinking condition has no extra repeats. All use 8192 allocated context and
existing installed artifacts/profiles; Qwen4 uses fixed eight-layer Vulkan offload.

Run each `campaign-<condition>.json` once through the existing
`experiments/mini-comparison/operate.py --campaign <path> --evidence-directory <unique-scope>`.
The ordinary plan orchestrator owns execution/repetitions and durable evidence.
The operator owns guarded service starts/stops, profile verification and restoration.
Do not run heavy conditions concurrently. Native schema feature permission uses
the prior approved SDK conformance record for this model/engine; this campaign's
thinking-mode shape compliance is an observation to establish, not prior attestation.

The finite frames contain 16 and 57 unique task-duration/dependency/resource
structures, deduplicated from 128 declared seeds each. Reused generator topology,
limited constraints and sample sizes of four restrict every inference. Interval
coverage is conditional on the sampling design and fixed per-fixture outcomes.
Repeated executions are separate consistency evidence and never increase n.

Use `pnpm benchmark:reliability -- --study experiments/statistical-reliability/study.json`
for the same projection published in the existing capability catalog. Raw answers,
semantic scores, SDK structural assessments, token-limit events and failures remain
separate. Study data never changes qualifications, provider protocols or authority.
See [statistical contracts and reproduction](../../docs/STATISTICAL-RELIABILITY.md).
