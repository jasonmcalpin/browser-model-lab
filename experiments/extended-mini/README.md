# Extended Mini evaluation

This inventory uses BML's existing plans, runner, scorers, raw artifact publication
and catalog generator. `campaign.json` groups 23 evaluation jobs: 15 extended
conditions, three thinking baseline repairs, three 4B discovery jobs and two targeted
B2/B6 repairs. `remaining-campaign.json` resumes after the first three thinking
repair jobs; it is an operational checkpoint, not another evaluation framework.

Use the existing installed artifacts and llama.cpp in `../experiments/qwen4-mini`.
The existing manual Qwen4 unit and its guards are reused. The operator validates
process arguments against profiles and restores temporary files in `finally`.
Production routing and service configuration are not changed.

First perform the limited live smoke, which calls the existing controlled tool loop:

```sh
node --input-type=module - <<'JS'
import {build} from 'vite';
await build({logLevel:'error',build:{ssr:'experiments/extended-mini/smoke.ts',outDir:'.artifacts',emptyOutDir:false,target:'node22',rollupOptions:{output:{entryFileNames:'extended-smoke.mjs'}}}});
JS
python3 experiments/mini-comparison/operate.py \
  --campaign experiments/extended-mini/smoke.json \
  --evidence-directory docs/benchmarks/verification/NEW-UNIQUE-SMOKE
```

Check the smoke's `status`, native batch/receipt evidence, reasoning observation and
subsequent READY request before expensive evaluation. A live smoke is unscored.
Run the campaign after that verification:

```sh
npx --yes pnpm@10.15.0 install --frozen-lockfile
python3 experiments/mini-comparison/operate.py \
  --campaign experiments/extended-mini/campaign.json \
  --evidence-directory docs/benchmarks/verification/NEW-UNIQUE-RUN
```

Each deployment/context group is sequential; each job selects its actual budget.
Production and diagnostic intrinsic budgets remain unchanged.

After the completed campaign, `archive-launches.py` archives the existing launcher's
loading telemetry without modifying it. The existing `summarize-host.py` and
`index-evidence.py` workflows project immutable evidence; `report.py` renders tables.
The comparison report documents source revisions, scoring corrections, measurement
coverage and shared-host contention. New raw evidence uses exclusive publication;
use unique evidence directories rather than overwriting a previous run.


## Reproduce the retained projections without inference

Run from the repository root. The scoring source is the committed implementation
`bb8d92d0160a56b0c70b98be12d6db68d13a5a29`. Existing derived files are verified,
not overwritten. They reuse their original recorded rescore timestamp.

```sh
python3 - <<'PYTHON'
import json, subprocess
from pathlib import Path
out = Path('docs/benchmarks/verification/extended-mini-2026-12-11')
sources = [entry['artifact'] for entry in json.loads((out/'inference-artifact-hashes.json').read_text())['files']]
subprocess.run(['node', 'scripts/rescore-browser-ai-benchmark.mjs', '--advanced', '--verify', *sources], check=True)
PYTHON
python3 experiments/mini-comparison/index-evidence.py \
  --output-directory docs/benchmarks/verification/extended-mini-2026-12-11 \
  --evaluation-revision batch-evidence-v4 --scorer-revision browser-ai-scorers-v4 \
  --planned-jobs 23 --planned-extended 15
python3 experiments/mini-comparison/summarize-host.py \
  docs/benchmarks/verification/extended-mini-2026-12-11/matrix
python3 experiments/mini-comparison/summarize-host.py \
  docs/benchmarks/verification/extended-mini-2026-12-11/matrix-extended
python3 experiments/extended-mini/report.py
node scripts/export-model-capability-catalog.mjs \
  --additional-cards-dir experiments/extended-mini/qwen3-4b \
  --additional-cards-dir experiments/extended-mini/qwen3-8b \
  --additional-cards-dir experiments/extended-mini/qwen4-hybrid \
  --additional-cards-dir experiments/extended-mini/qwen4-thinking \
  --source-revision bb8d92d0160a56b0c70b98be12d6db68d13a5a29
```

`historical-hashes.json` and `inference-artifact-hashes.json` freeze the original
raw file bytes. `catalog-reproducibility.json` records two identical generator
outputs. Generated indexes, tables and catalog can be reproduced; historical and
original inference artifacts must not be rewritten. The `inference-index-v3.json`
is a separate projection of original scoring, not 23 additional inference jobs.
