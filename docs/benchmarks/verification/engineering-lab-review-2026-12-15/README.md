# WP7 review correction verification

This is separate review evidence. No model inference or new model-quality campaign
was run. Original raw results, scores, all 252 catalog profiles, and the original
reference/diagnostic/release manifests remain byte-identical to PR42 head
`87ccfd1736a39ca9925e59362271831dbc30e647`.

## Corrected acceptance boundary

The runner and submitted JavaScript share a process. Hidden expected values,
comparison and scoring stay in the host, but stdout cannot authenticate the
function's return or exception. Call observations now carry
`engineering-call-observation-v2`: cooperative-module evidence, untrusted process
reports, adversarial return provenance not established. Engineering qualification
is rejected before inference; malformed/interference reports are unmeasured.
Host-owned file/digest checks retain their separate authority.

Real sandbox negative checks reject fabricated extra records, ordinary early
`process.exit`, missing reports after native termination, stdout/serialization
mutation and ambiguous protocol input. Positive checks cover returned values,
application exceptions, missing exports, cancellation and successful subsequent
execution. Strict host parsing also rejects duplicate JSON keys and unknown
fields. Captured functions and process guards are defense in depth, not a JS
security compartment.

A deliberate complete-report forgery using `process.reallyExit` still produces a
syntactically valid report without returning the claimed value. The OS test
**expects unverified provenance**, demonstrating why no authenticated/adversarial
return claim is made. A marker, nonce or additional descriptor in that same
process would not establish it. The supported threat model excludes protocol
manipulation from semantic acceptance, while host containment continues treating
code as hostile.

## Corrected cleanup boundary

Cleanup distinguishes confirmed termination, confirmed absence, failed termination
and unknown state. Stop errors and query results remain separate. Recognized
systemd state, MainPID zero and empty/absent recorded cgroup are required; missing,
unrecognized or unavailable observations do not pass. An unsettled launch cannot
be cleared from an early absence observation.

A private, fsynced pre-launch lease retains unit/cgroup identity and recovery
information. Unknown/failed termination preserves the lease and runner directory,
blocks subsequent engineering tools/execution and propagates partial acceptance
and cleanup evidence. A separate operator-recovery gate prevents concurrent
recoverers from releasing newer execution leases. Recovery fsyncs evidence into
the established run directory before releasing the gate. Crash-left recovery
gates require operator reconciliation, never automatic success/lock deletion.

Deterministic command simulations verify failed stops, unavailable queries,
unknown/duplicate states, populated/uninspectable/changed cgroups, retained leases,
blocked subsequent acquisition, active-owner rejection, recovery and subsequent
acquisition. These are **simulated manager failures**, not claims that production
systemd was disrupted. Real sandbox checks verify kernel confinement,
cancellation, affirmative unit cleanup and subsequent success.

## Executed checks

| Check | Result / evidence |
| --- | --- |
| `pnpm typecheck` | Passed, `typecheck.log` |
| `pnpm test` | 109 Node + 221 Vitest passed; 16 Linux execution tests explicitly skipped, `software-tests.log` |
| `pnpm test:engineering-isolation` | All 26 tests passed on the Mini, `isolation-tests.log` |
| `pnpm build` | Passed; existing chunk-size warning, `build.log` |
| `pnpm tests:check` | 74 cards / 12 compatibility projections unchanged |
| `node scripts/engineering-campaign.mjs --check` | Final review freeze matches source, plans, guidance, policy and inventories |
| `node experiments/statistical-reliability/prepare.mjs --check` | Historical WP5 projections still reproduce |
| `node experiments/engineering-lab/report.mjs --check` | Seven original conditions / 27 observations reproduce unchanged |
| `pnpm benchmark:catalog:check` | Same 252-profile catalog bytes |
| `node scripts/verify-capability-dashboard.mjs <this-folder>/dashboard` | 25 real-browser checks passed, no inference; UI source unchanged after recorded browser proof |
| `node <this-folder>/verify-review.mjs` | Seven-artifact saved-state replay, `review-summary.json` and individual review replay files |

The final replay source is `d28a5381225d9d0064dac7e01ea3810174379370`.
The active `review-current-manifest.json` records implementation `6392f73`.
`review-manifest.json` and `review-final-manifest.json` retain preceding correction
source snapshots separately. All preserve their own source digests. Original model observations retain their
original implementation revisions. The source freeze is a content record, not a
new model observation or independent deployment identity assertion.

Replay v3 matches **63 measured stages**, preserves **11 unmeasured stages** and
has **zero mismatches**. Every call executed by this replay has affirmative
`confirmed-absent` cleanup evidence. File/digest checks and cooperative reports
reproduce; this does not authenticate original returns or prove original cleanup.
No score, original completion label or qualification was edited. The host-side
preservation checks in `verify-review.mjs` compare raw/catalog bytes and original
manifests against Git directly.

`operational-preservation.json` confirms original production PIDs/arguments,
configuration hashes and healthy endpoints, stopped model experiment services,
no engineering transient units and no retained isolation/recovery gates. No
production routing or service settings were changed. No WP8 work was begun.


After replay, only collection identity metadata, the early Node entry gate and
catalog identity tests changed. `replay-source-equivalence.json` verifies that all
engineering acceptance/lifecycle/replay source bytes remain identical to the
replayed commit. The current source passes fresh comprehensive tests/build and
browser verification. `collection-gate-verification.json` uses a known unlaunched
lease fixture to verify rejection before candidate selection and ordinary
validation after its removal; it never loads a model or starts a unit. New
integrity settings participate in existing catalog identity; a regression test
proves they cannot pool with historical reports.
