# WP7 verification evidence

Run commands from the BML repository root. Raw model results live in the established
`docs/benchmarks/runs` collection artifacts and append-only journals, not here.

| Contract | Executed verification | Interpretation |
| --- | --- | --- |
| Compatibility | `pnpm typecheck`, `pnpm test`, `pnpm build` | Existing browser/Node/external contracts plus new deterministic definitions/ports; not a fresh browser model download |
| Definitions | `pnpm tests:check` | 74 cards; twelve existing compatibility projections retain their data semantics |
| Linux execution | `pnpm test:engineering-isolation` | 17 passing tests on the Mini; default CI skips 14 OS-dependent tests |
| Oracle boundary | Definitions/reference/isolation tests | Hidden check data absent from requests; no host/oracle mounts; load errors do not satisfy expected-call errors |
| Positive authority | Independent reference tests | Both starting baselines and all nine ideal states satisfy approved checks, without a model acting as oracle |
| State/recovery | Real workspace/reference/replay tests | Actual successive state, failed prerequisites, cancellation/subsequent execution, and durable dead-owner recovery |
| Browser catalog | `node scripts/verify-capability-dashboard.mjs <output>` | Real browser, exact catalog bytes, no inference workers/endpoints, filter/provenance/security/recovery checks |
| Authoring | `node docs/benchmarks/verification/engineering-lab-mini-2026-12-15/verify-authoring.mjs` | Browser export is CLI-valid; no inference; project acceptance cannot be replaced with manual answer scoring |
| Campaign freeze | `pnpm benchmark:engineering:freeze --check` | Source, policy, plans, fixtures, guidance and selected runtime/model declarations match pre-inference manifest |
| Replay | `pnpm benchmark:engineering:replay --artifact <recorded raw file>` | Rechecks recorded stage states with recorded checks, no inference or ideal-state replacement |
| Projections | Catalog export/check; `node experiments/engineering-lab/report.mjs --check` | Existing authoritative evidence, deterministic derived documents/catalog |

The initial browser proof's Git HEAD precedes the implementation commit; it records
the actually built catalog digest. Final-source browser verification is recorded
separately after the live campaign. Build chunk-size warnings are acknowledged;
they are not runtime failures. No remote paid providers, unrelated historical
benchmark reruns, or application routing changes were required.


## Final release evidence

- `software-tests-release.log`: 108 Node and 214 Vitest tests passed; 14 OS tests explicitly skipped in the default command.
- `isolation-tests-postfix.log`: all 17 dedicated tests passed, including actual kernel isolation and exact-state checkpoint continuation.
- `typecheck-release.log`, `build-release.log`: pass; existing bundle-size warnings retained.
- `dashboard-release/`: 25 real-browser dashboard checks; `authoring-verification.json`: 15 additional browser/CLI authoring and engineering inspection checks, no inference.
- `acceptance-replay-summary.json`: seven immutable artifacts, 63 measured stages matched, 11 unmeasured stages preserved, zero mismatches. Detailed replay files retain each check.
- `continuation-contract-verification.json`: 15 independent checks of exact source state, starting requests, guidance, controls and acceptance continuity.
- `freeze-membership-release-verification.json`: unauthorized inventory additions rejected; selected files restored. Earlier diagnostic freeze proof remains separate.
- `historical-preservation.json`: all 245 old profiles unchanged, no historical raw modification/deletion; seven new profiles.
- `host-before.json`, `host-after-reference.json`, `host-after.json`: original service/configuration observations and experimental service cleanup. `host-io-summary.json` records host-wide SSD/swap counter differences with attribution limits.

The three manifests preserve original reference, subsequent diagnostic and final
release source identities separately. Browser helpers and these verification
outputs are outside the frozen evaluation input map. Final release plans select
the release manifest; original requests/plans remain in raw evidence.

The generic failure projection and lifecycle corrections were made after the
reference campaign. Historical producer labels remain intact. Replay v2 compares
only bool-measured original checks and verifies workspace digest continuity;
null/unexecuted checks remain unavailable. Fresh verification timing/UUIDs need
not match original invocation timing. No model inference occurs during replay.


`historical-study-reproduction.json` records the final CI-discovered WP5
preparation correction: historical dependency identity is campaign-definition
owned rather than derived from the current package installation. Original study
bytes remain identical to main, missing pins fail explicitly, and engineering
freeze/catalog checks still pass. No historical evaluation was repeated.
