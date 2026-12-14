# Advanced Reasoning verification evidence

This directory retains prerequisite checks, the fixed campaign definition and previews,
regression checks, immutable capture evidence, and reproducible reporting projections.
Final completion and model findings are reported in
[the comparative report](../../advanced-reasoning-mini-2026-12-12.md).

| Contract | Automated evidence | Runtime or retained-evidence verification |
| --- | --- | --- |
| Eight categories, four levels, partitioned deterministic generation | `fixtures.test.ts`, `execution.test.ts`; fixture inventory validation | Fixed reference manifest and previews precede model observations |
| Alternative schedules/plans, impossible and underdetermined worlds | Independent finite solvers/oracles and positive/negative validator tests | Raw case inputs, constraints and structured visible proposals |
| Evidence, revisions, uncertainty and critical invariants | Logic, synthesis, epistemic, systems and distributed-record validator regressions | Component scores and critical violations retained per generation |
| Adaptive state consistency and recovery | Multi-turn tests at all levels; failure followed by another case | Original assistant responses and successive changes retained in request histories |
| Exact context and budget enforcement | Runtime deadline/context tests; plan compatibility tests | Prepared input, reserved output, allocated context and provider provenance per generation |
| Partial evidence survives interruption | Partial-trial tests; journal recovery request equality checks | Original interrupted journal, recovered prefix and explicit remaining-case continuation |
| Discovery cannot grant qualification | Complete 64-observation qualification test; failed prerequisite and partial coverage tests | All reference campaign plans declare discovery purpose |
| Visible proposal normalization is separately revisioned | Old selector fails the positive regression; v3 accepts one complete JSON proposal and rejects ambiguous/incomplete JSON | Linked immutable v1 source and derived current scoring, with original requests/results/timings retained |
| Catalog identity and historical separation | Schema-18 resource/hardware identity tests; legacy schema identity and recovered-prefix regressions | Historical SHA-256 inventory, immutable source links and repeated materialization |
| Missing generation usage stays unavailable | Catalog regression fails with synthetic zero, passes with null | Original failure evidence remains authoritative; completed-prefix usage retained |
| Sequential resource safety and service restoration | Existing operator guards and finally restoration paths | Baseline, operations, sampled host/cgroup telemetry and final restoration checks |

Test source paths are under `src/benchmark/gauntlets/reasoning`,
`src/benchmark/runtimeDeadline.test.ts`, and the existing `scripts/*.test.mjs`
plan/catalog contracts. Unit oracle outputs establish validator behavior; they
are not model capability observations. Automated build checks are separate from
live inference evidence. A passing reference case is a narrow demonstrated outcome,
not an overall qualification or independent deployment identity attestation.

`smoke` contains explicitly diagnostic observations. `matrix` retains the original
interrupted operation without a fabricated finish time. `continuation` contains
only remaining reference work. Launcher archives retain original launch bytes and
losslessly compressed telemetry; host and case summaries are derived measurements.
Raw journals and run artifacts under `docs/benchmarks/runs` remain authoritative.

All new operational prerequisites reuse operator-provisioned model files,
llama.cpp and user services. No new credentials or external provisioning are
introduced. Missing runtime capacity is an explicit unsupported condition.

Current scoring is `reasoning-scorers-v3`. V1 capture and v2 intermediate projections
remain frozen; capture-v3-verification.json proves source/result preservation and
repeated deterministic derivation. The set-notation regression fails under v2 and
passes under v3 without accepting malformed or competing JSON proposals.
case-operational-tables.md exposes category/difficulty/budget/context resource
conditions; unavailable per-case windows remain explicitly unavailable.
