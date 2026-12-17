# PR #44 final-head CI correction

The failing head was `1ac542da1715fcb5b5eb7c80eb6001f6ba1d705d`, verify run
[50000814268](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/50000814268).
The catalog check failed before CI reached evidence projection, types, tests or
build. The cost-evidence workflow passed.

Diagnosis preceded regeneration. The campaign plans deliberately used
`output.publishCatalog: false`, while the global catalog checker consumes every
raw JSON artifact. The committed catalog covered 309 artifacts / 252 profiles.
The final head added 35 artifacts, yielding 344 artifacts / 287 profiles. Building
from the original 309 reproduced the original serialized catalog exactly. With
all inputs, every old profile remained identical. `catalog-diagnosis.json` records
that comparison and the added artifact hashes.

The catalog was regenerated with the unchanged exporter and exactly CI's card
selection: `testing` plus `experiments/mini-comparison/qwen3-4b`. The existing null
catalog source revision remains null. No declarations from experimental folders
were silently added. The finalization command is documented in `catalog/README.md`.

Running the previously skipped checks exposed a second, independent failure:
the default historical engineering freeze pins an older package/SDK and ten other
source files. All 371 frozen inputs match its recorded source commit `3ad043f`;
the current head intentionally differs in 11 files. Updating the old manifest or
ignoring those differences would misrepresent the experiment. A separate,
read-only historical verifier now checks source hashes, inventories and publication
identities against that immutable commit. The original strict execution checker
is unchanged. CI verifies all four supplemental freezes against the current tree,
reproduces the historical and supplemental reports, and checks projected outcomes
against raw evidence. Five regression tests cover source drift, bad hashes,
missing/mutable revisions, both inventories, path containment and cleanup.

No acceptance criterion, recorded score, failure classification, scorer revision,
SDK pin, model card, raw artifact, campaign manifest or historical report was
changed. No model campaign, ONNX inference or production-service mutation was run.
The catalog is replaceable derived state; the previous materialization remains in
Git history. Preservation and projection checks accompany the final verification.

`sdk-reproducibility.json` records a clean pnpm 10.15.0 frozen-lockfile install with
a separate empty store and successful public SDK imports without model loading.
BML's full commit pin and lockfile remain unchanged. ArcanAI PR #37's proposed
normal merge includes `3996618` as a parent and has the identical source tree.
Thus that merge retains the exact source used by the frozen campaigns. Squash or
rebase was not simulated; preserve the pinned object through a durable ref if
choosing a history-rewriting merge strategy. Neither PR was merged.

Verification stdout/stderr logs are stored as lossless `.log.gz` files.
`log-compression.json` records original-byte hashes and sizes.
