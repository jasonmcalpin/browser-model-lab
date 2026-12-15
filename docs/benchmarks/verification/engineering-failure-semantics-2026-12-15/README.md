# WP7 acceptance failure-semantics audit

This is a software/evidence audit, not a model campaign. No inference, new model
qualification, rescoring publication or production service change was performed.
Authoring guidance: engineering-guidelines
`785536ac8eca3bc79b1a0a6e002fdeb89e9ef6f6`, including the failure-semantics skill.
Original experimental guidance remains pinned to `19ae350d`; its content and all
test cards, expected values, runtime conditions and evaluation budgets are unchanged.

## Cause-to-outcome findings

| Path | Defect / corrected outcome |
| --- | --- |
| Unexpected evaluator exceptions | The catch default returned false. All such exceptions now produce `passed: null`, classified as evaluator, infrastructure or unknown failure with original diagnostics. |
| Missing baseline / malformed predicate | Missing baseline, unknown primitive and missing text could produce ordinary negatives. They are now explicit evaluator failures, unmeasured. |
| Filesystem observation | Only a completed snapshot establishes file absence/content mismatch. An I/O exception is not confirmed absence. Typed workspace invariant facts retain their own rule/path/scope; they do not fail an unrelated, unmeasured predicate. |
| Native project load/serialization | A loader/serializer report does not establish a functional answer. These reports remain unmeasured. Host-observed required entry-file absence independently establishes a contract violation. |
| Application call/contract | Cooperative returned-value mismatch or missing callable export still contradicts the declared requirement. Only a reported call-phase exception can satisfy an expected application exception. Adversarial report authorship remains unverified. |
| Probe preparation/disposal | Original and secondary cleanup errors are retained. Cleanup cannot replace the primary error or turn a measured pass into a negative. Completed checks survive fatal interruption. |
| Cancellation | Completed checks, the original evaluator cause and the cancellation reason are retained separately; no missing observation becomes zero. |
| Stage/final capture and workspace disposal | Later faults cannot overwrite the original execution failure. Unavailable snapshots are null, cleanup failure is explicit, and the trajectory remains partial/unmeasured. |
| Visible verification diagnostics | Bounded original diagnostics remain in private tool evidence, separate from public model receipts and oracle data. |
| Collection aggregation | Unexecuted variants explicitly have `passed: null`. Incomplete required coverage has null ratios and insufficient coverage, never a fabricated zero or a negative model qualification. |

Diagnostic records preserve name/message, code, original declared classification,
reported retryability, stack, cause/aggregate members and authorized evidence.
Normalization is separate from the original category. Bounds/truncation are
explicit; unavailable detail is not an empty successful result. No global error
framework, retries, fallback provider or new controlled tool was introduced.

## Focused regression and integration verification

`regressions-before.log` records three failures against the preceding behavior:
evaluator I/O became false, missing baseline became false, and cleanup discarded
completed/original evidence. Tests were added before the correction.

Current coverage exercises evaluator I/O, arbitrary and non-Error rejection,
malformed/unsupported checks, missing baselines, genuine snapshot mismatches,
required-file absence, unrelated linked nodes, load/serialization uncertainty,
reported application exceptions, compound failures, cancellation, private versus
model-visible diagnostics, unavailable required ratios, initialization variants,
and subsequent valid execution. Negative results still require measured evidence.

Executed final checks:

- `pnpm test`: final release **109 Node and 233 Vitest tests passed**, 19 OS-dependent tests explicitly skipped by default. `release-software-tests.log`; initial 232-test audit evidence remains in `software-tests.log`.
- `pnpm test:engineering-isolation`: **38 passed** on the Mini, including consumer-level compound failure, private-diagnostic and subsequent execution checks. `isolation-tests.log`.
- `pnpm typecheck`, `pnpm build`: passed on the release source, `release-typecheck.log` / `release-build.log`. Existing chunk-size warning retained.
- `pnpm tests:check`: 74 cards / 12 compatibility projections unchanged.
- `node scripts/engineering-campaign.mjs --check`: active failure-semantics source freeze matches.
- Existing historical WP5 preparation, capability catalog and engineering report checks reproduce unchanged data.

Prior browser/isolation proofs remain historical evidence. Current dashboard source
and catalog bytes are unchanged; this task adds no new dashboard capability claim.
No browser model download or hosted/local inference was required.

## Historical impact and targeted replay

`historical-error-audit.json` scans all seven original artifacts, retaining source
paths and original error reports. It flags 22 loader-negative observations in two
Qwen3-8B trajectories. Three have independently observed required entry-file
absence in saved snapshots. Nineteen are functional checks behind an unavailable
loader result, not nineteen demonstrated incorrect functional answers.

`verify-audit.mjs` selects only the two affected reference trajectories and a
Qwen4 reference trajectory as a genuine-mismatch control. It invokes the existing
saved-state replay engine on the actual recorded snapshots and definitions.
**27 stages replayed; 26 retain identical boolean observations.** The remaining
Qwen3-8B S9 stage has **19 false-to-null verification differences**. There are no
changed measured boolean outcomes. Required-entry absence and the Qwen4 functional
mismatch control remain demonstrated negatives.

These are verification dispositions under `engineering-call-observation-v3`
(`failureSemantics: measured-predicates-only`) and replay v4, not replacement model
scores. Existing settings-based identity prevents future v3 observations pooling
with previous conditions. No broad capability or statistical claim follows.
The original formatter absence remains a genuine structural defect; the audit
does not claim the project was correct or retroactively award success.

`verification-summary.json` records source commit, selections, differences and
preservation checks. Source implementation is `36573d7`; the active source freeze
is committed as `c77d173`. Prior manifests remain immutable. Raw artifacts, original
scores, generated benchmark summaries and the entire 252-profile catalog remain
byte-identical to PR42 head `c98a182`. Current freshness checks still pass.

Reproduction (repository root):

```sh
node docs/benchmarks/verification/engineering-failure-semantics-2026-12-15/verify-audit.mjs
```

Replay never loads a model. It does execute recorded project code inside the
existing Linux isolation boundary. Fresh timing/UUID records need not match old
verification files; the deterministic acceptance comparisons and preserved-source
checks are the reproducibility claims. This cannot authenticate historical process
reports or retrospectively verify original cleanup.

Production state and cleanup are checked separately in `operational-preservation.json`.
Both PRs remain unmerged. WP8 was not begun.


## Final collection completion audit

`aggregate-regression-before.log` reproduces cancellation between cases being
labeled completed-with-failed-cases despite outcomes `[true, null]`. The consumer
now records partial completion, preserves both observations and requires measured
ratios for complete qualification coverage. This affects metadata for incomplete
runs; no historical score or artifact was edited.

The final active freeze is `failure-semantics-release-manifest.json`. The prior
`failure-semantics-manifest.json` retains the acceptance audit source. Engineering
acceptance, diagnostics, workspace, isolation and replay modules are unchanged
after the saved-state/38-test verification; `release-source-equivalence.json`
checks their byte equivalence. Fresh comprehensive release tests cover the
changed collection boundary. Replaying the same projects or repeating the model
campaign is unnecessary for this final consumer-only correction.
