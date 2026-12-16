# WP8 public pricing/task-cost contracts — 2026-12-15

## Goal and acceptance

Support the separately installable Pi consumer's evidence-informed cost selection
without coupling BML to Pi, changing model qualifications, or rewriting historical
evidence. Estimates, reported charges, measured zero and unavailable data must stay
separate; API, subscription, local and self-hosted costs cannot be conflated.

## Review findings and delivered contracts

Read ArcanAI's public GenerationUsage contract and BML's capability-catalog and
runtime-adapter specifications. Optional provider usage, nullable catalog
measurements and existing qualification rules already cover observation uncertainty.
The cost specification described provenance and task costs but lacked an implemented
interchange schema. Added optional version-1 `schemas/pricing.schema.json` and
`schemas/task-cost.schema.json`, with the owning contract in `docs/COST-EVIDENCE.md`.
Pricing snapshots require identity/revision, currency, source/retrieval/effective
intervals and kind-specific definitions. Task supplements bind immutable profile/
artifact digests and retain all attempt usage, estimates/formulas/pricing references,
limitations and reported charges independently. Incomplete inventories/measurements
cannot establish a full task total or free execution.

The Pi package owns interpretation, cost calculation, preferences, observed-task
budget filters and all numeric Pi accounting compatibility. BML adds no Pi or
private-repository dependency and no alternative routing/scoring system. Schema
copies in that package are immutable distribution resources with documented source;
BML remains their upstream owner. No catalog generator change or automatic historic
price population is introduced.

## Verification

- `npm exec --yes --package=pnpm@10.15.0 -- pnpm test` plus the separate
  `node --test scripts/cost-evidence-schemas.test.mjs`: 111 Node tests and 233
  Vitest tests pass. Nineteen existing OS-specific tests remain explicitly skipped.
  The two new schema tests exercise all cost kinds, explicit zero/null, required
  provenance and distinct usage/estimate/charge records.
- `pnpm typecheck`, `pnpm build`, `pnpm tests:check`, `pnpm benchmark:catalog:check`
  passed via the same pinned pnpm invocation. Build retains the existing chunk-size
  warning; all 74 definitions and 252 catalog profiles reproduce.
- `git diff --exit-code origin/main -- catalog/model-runtime-catalog.json
  docs/benchmarks/runs src testing experiments`: passed against merged `484fe10`.
  No raw evidence, historical scores, profiles, scorers, models or campaign inputs
  changed. No inference, replay execution, service or production setting change.
- The separate ArcanAI PR verifies live interpretation against Pi's actual package/
  session APIs, deterministic provider services, five cost conditions, partial task
  totals, same-task budget/preference changes and unknown-cost rejection.

An initial CI run failed at the unchanged WP7 freeze check because registering
these tests in package.json modified a frozen input. Restored package.json byte for
byte and registered the new tests in their own cost-contract CI workflow. The
freeze and original report now reproduce; no old manifest was rewritten or check
weakened. The original main test command remains 109 Node +233 Vitest; the separate
new schema command contributes two additional Node tests.

## Dependencies, limitations and delivery

No new BML runtime/operational prerequisites. External consumers opt into these
schemas and supply trusted, provenance-bearing supplements; syntax is not invoice
attestation. No retrospective cost-per-success study, current market pricing,
provider quota/reservation service or enforceable spending cap is claimed.
The authoritative ArcanAI WP8 roadmap and separate Pi-package README describe
consumer behavior and blocked accounting paths. PR is left unmerged for review.
Broader packaging/publication/documentation belongs to the dedicated WP9 follow-up.
