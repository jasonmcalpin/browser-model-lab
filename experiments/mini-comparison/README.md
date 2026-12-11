# Mini controlled comparison (2026-12-11)

This experiment uses the existing production and advanced gauntlets under
`receipt-history-v3`. Acceptance is 20 recorded jobs (five configurations,
production 256 and advanced 256/512/768), retained failures, unchanged historical
raw artifacts, reproducible catalog materialization, and restored services.
No score, fixture, trial policy or execution ceiling is changed.

Qwen3-4B and Qwen3-8B cards select the existing pinned Q4_K_M artifacts. Both
run in an isolated loopback transient user service using the installed Qwen4
experimental llama.cpp build. The production local-fast service cannot meet
4096-context/single-slot/disabled-thinking conditions without reconfiguration,
so it stays available with its original settings. The isolated 4B run measures
that controlled deployment; production latency under concurrent live load is
not qualified. Qwen3 uses full Vulkan offload; Qwen4 uses the existing CPU and
fixed eight-layer profiles. This is a declared runtime difference.

`integrity.ts` is an unscored live integration check over existing B3/B5/B6
fixtures, runner and external adapter. Its fetch observation captures actual
wire requests without changing them. It verifies call/receipt IDs, ordering,
fixture contents, exact context accounting and invocation snapshots after a
subsequent generation. Model answers remain evidence, not integrity assertions.
Mock-provider integration tests separately cover native tool continuations,
terminal replies, provenance contradictions and recoverable failures.

`operate.py` owns temporary services and executes existing evaluation plans
sequentially. It records host samples every two seconds, checks 16 GiB startup
headroom and stops below 2 GiB for three samples. Transient service limits mirror
Qwen4's 21/23 GiB and 512 MiB swap limits. Qwen4 uses `qwen4ctl` and its existing
launch guard. Thinking requires temporarily selecting the declared thinking
profile and changing the launch reasoning flag; the workflow restores the
launcher, hybrid profile and selected-profile bytes in `finally`. It does not
change BML executable code or permanent production settings. Interrupted Python
execution must be allowed to run cleanup; after a host crash, stop both
`qwen4-mini` and `bml-mini-eval` user units and restore these saved source files
before resuming. Raw artifacts must never be overwritten.

Run from BML root after pinned dependency installation:

```sh
node --input-type=module - <<'JS'
import {build} from 'vite';
await build({configFile:'vite.config.ts',logLevel:'error',build:{
  ssr:'experiments/mini-comparison/integrity.ts',outDir:'.artifacts/integrity',
  target:'node22',rollupOptions:{output:{entryFileNames:'check.mjs'}}}});
JS
../experiments/qwen4-mini/qwen4ctl start hybrid
node .artifacts/integrity/check.mjs experiments/qwen4-mini/hybrid/qwen4.json experiments/qwen4-mini/runtime-hybrid.json <new-evidence-path.json>
python3 experiments/mini-comparison/operate.py
```

Operational evidence is under
`docs/benchmarks/verification/mini-comparison-2026-12-11/`. Scored artifacts and
summaries remain in `docs/benchmarks/runs/`; established plan summaries remain
in `docs/benchmarks/plans/`. Reproduction needs new evidence paths because
retained evidence is immutable. OS/model caches are reused, runtime default
warm-up and prompt caching are enabled; no cache eviction or speculation is used.
Startup/readiness is warm-cache launch-to-health, not cold disk loading.

The thinking card has a distinct candidate ID so the established catalog can
retain both current nonthinking and thinking protocol declarations. It still
uses the same Qwen4 artifact and endpoint model alias. `catalog-cards/` links the
four distinct declarations without duplicating their data. Materialize twice
with identical arguments and compare bytes:

```sh
node scripts/export-model-capability-catalog.mjs --additional-cards-dir experiments/mini-comparison/catalog-cards
```

`reproduce-reasoning-gap.mjs` captures the pinned ArcanAI provider's omission of
reasoning deltas and split usage at its owning boundary. It performs no model
inference. This measurement limit does not change baseline visible-answer
scoring; no dependency or scorer correction is applied.
