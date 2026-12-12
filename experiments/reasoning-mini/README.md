# Mini Advanced Reasoning reference campaign

The gauntlet is part of BML's existing Node runner, plan executor, evidence lifecycle
and catalog workflow. It adds no provider or scoring service. Installed model cards
from `experiments/extended-mini` remain explicit experimental inventory.

Discover and validate without loading models:

```sh
npx --yes pnpm@10.15.0 install --frozen-lockfile
node scripts/run-evaluation-plan.mjs --list
node scripts/run-evaluation-plan.mjs --validate-fixtures
node scripts/run-evaluation-plan.mjs \
  --plan plans/reasoning-mini-qwen3-8b-higher-budgets.json --dry-run
```

The reference campaign was declared before model scores in `reference-manifest.json`
and `campaign.json`: 44 jobs / 228 selected case conditions before internal trials.
All four configurations first run all categories at Levels 1/2 with common 1024
output, plus four selected intermediate cases at 512. They then run all Levels 3/4
at 4096. 8B and both Qwen4 modes also run coupled constraints, knowledge derivation,
planning and adaptation at 8192/12288. Alternate feasible complex schedules/plans
complement the infeasible reference variant. The same complex long-context fixture
runs at approximately 4K/8K/16K/24K input with 2048 output on each configuration.
This fixes the reference selection before outcomes; it is not a full Cartesian sweep.

The main campaign uses held-out partitions. `smoke.json` is a separate diagnostic
partition for limited integration before the reference run. Its results must never
be counted as reference qualification. Full qualification additionally requires
all declared cases, levels and required variants at one comparable condition;
this discovery campaign does not confer it.

Execute sequentially with the existing Mini service operator and resource guards:

```sh
python3 experiments/mini-comparison/operate.py \
  --campaign experiments/reasoning-mini/smoke.json \
  --evidence-directory docs/benchmarks/verification/NEW-UNIQUE-SMOKE
# Inspect diagnostic artifacts: runtime errors, exact input accounting, adaptive
# histories, reasoning/answer separation and subsequent generation availability.
python3 experiments/mini-comparison/operate.py \
  --campaign experiments/reasoning-mini/campaign.json \
  --evidence-directory docs/benchmarks/verification/NEW-UNIQUE-REFERENCE
```

Profiles keep fixed deployment/offload/sampling/speculation settings. Before any
32K group started, live diagnostic prompt timing justified the recorded input-aware
operational amendment: reserve prepared input at a conservative 30 tokens/s,
output at 4 tokens/s, and 120 seconds fixed overhead, with a bounded 20-minute
idle limit and the unchanged one-hour trusted request ceiling. The revised profiles
have distinct `-input-aware` configuration identities. The original profile
revision remains in repository history; the case/variant/budget selection is fixed. Cancellation and host/unit
resource guards remain active. The operator records memory, process/cgroup/GPU,
paging, SSD and thermal observations during loading and evaluation, verifies actual
arguments/context, restores temporary files and stops experimental services.
Global GPU and SSD counters include production/desktop work. No production routing
or service settings are changed. Do not run concurrent heavy campaigns.

Artifact JSON and Markdown summaries use `docs/benchmarks/runs`. Each reasoning run
also has an append-only JSONL journal with fsynced invocation/response prefixes;
SIGINT/SIGTERM requests cancellation so a final partial artifact can publish. A
crash-surviving journal is retained diagnostic evidence, not a complete qualification.
Do not erase it or interpret absent cases/trials as zero. Its initial source/profile
digest and runtime-ready record preserve provenance even before final publication.

Replay scoring without inference:

```sh
node scripts/rescore-browser-ai-benchmark.mjs --reasoning --verify ARTIFACT.json
```

The replay validates generator identity and materialization parameters, visible
answer scoring, trial aggregation and qualification. Reasoning trace length is
never a scoring input. Available provider timings/tokens are retained; missing
reasoning/visible token splits remain unavailable. Long-context calibration records
actual prepared-token counts and adds only deterministic irrelevant records; it
never removes required evidence, changes output reservations or shortens history.
