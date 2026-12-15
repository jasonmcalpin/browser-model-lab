# WP7 verification evidence

Run commands from the BML repository root. Raw model results live in the established
`docs/benchmarks/runs` collection artifacts and append-only journals, not here.

| Contract | Executed verification | Interpretation |
| --- | --- | --- |
| Compatibility | `pnpm typecheck`, `pnpm test`, `pnpm build` | Existing browser/Node/external contracts plus new deterministic definitions/ports; not a fresh browser model download |
| Definitions | `pnpm tests:check` | 73 cards; twelve existing compatibility projections retain their data semantics |
| Linux execution | `pnpm test:engineering-isolation` | Ten passing checks on the Mini; default CI skips eight OS-dependent checks |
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
