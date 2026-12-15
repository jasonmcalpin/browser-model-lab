# Pricing and task-cost evidence

These optional, additive public data contracts implement the missing interchange
boundary needed by WP8. They do not change the benchmark catalog, raw runs,
qualification/scoring, model cards or existing consumers. No Pi dependency is added.
The ArcanAI roadmap remains the work-package authority.

## Existing coverage and gap

ArcanAI `GenerationUsage` already preserves provider-reported input/output/total,
cached-input and reasoning/visible counts as optional values. It does not claim
prices, billed charges, infrastructure cost, subscription entitlement or an
unavailable cache-write split. BML's catalog preserves recorded token/time fields
and unavailable measurements. `CAPABILITY-CATALOG.md` already requires separate
pricing provenance, estimates and task costs, but the merged implementation has no
pricing snapshot or task-cost schema. WP8 adds that interchange contract; it does
not fabricate retrospective prices for existing runs.

## Immutable pricing definitions

`schemas/pricing.schema.json` defines version-1 documents with snapshots. Each has
an ID, positive revision, currency and explicit source, retrieval time, effective
interval and notes. Consumers pin the complete snapshot/document digest and must
check effective dates. Corrections create a new revision; never overwrite a
snapshot used by a published estimate. No implicit currency conversion is allowed.

| Kind | Applicable evidence | Unknown treatment |
| --- | --- | --- |
| `api` | Input/output/cache rates per million and request minimum | Missing usage, rates, minimum charge or required differential cache splits produce no estimate |
| `subscription` | Periodic fee/period, quota provenance and separately sourced marginal request charge | Subscription price or prepaid quota alone establishes neither API token rate nor zero marginal cost |
| `local` | Explicit resource quantities/units and per-unit energy/hardware allocation rates | Token counts alone cannot establish infrastructure cost; absent measurements remain unknown |
| `self-hosted` | Declared measured allocation components such as instance time, storage or energy | Unmeasured capacity/overhead is not free; any component estimate names its limited coverage |
| `unknown` | A deliberate unavailable cost basis with provenance | It cannot satisfy a priced budget constraint as zero |

Prices are definitions, not measurements. A measured zero quantity, sourced zero
rate/charge, zero estimate under an applicable formula, and unavailable value are
separate facts. A component estimate covers only its declared components; it is
not total ownership cost. Consumers retain limitations for excluded infrastructure,
energy, quota, amortization, taxes or other unmeasured charges.

## Task observations

`schemas/task-cost.schema.json` defines a version-1 observation bound to an exact
profile, task ID/revision/scope, immutable artifact paths and SHA256 digests. It
retains every attempt, including failures, cancellation and partial work:

- `measuredUsage`: nullable provider/tokenizer observations, not defaults.
- `estimatedCost`: nullable amount, currency, pricing ID/revision/digest, formula
  and limitations. This is a projection, not a bill.
- `reportedCharge`: nullable amount with its own source and observation date.

An estimate and reported charge can disagree without overwriting one another.
A task total is unavailable when an attempt's applicable cost is missing, the
attempt inventory/task coverage is incomplete, or currencies differ. Failed
attempts/retries count when their amounts are known. Never sum only successful
attempts and call that full task cost. Cost-per-success and cross-task distributions
must identify the task population, success denominator, attempt coverage, currency
and cost basis; incomplete evidence cannot invent those quantities. WP8's consumer
uses scoped per-task observations; it does not publish a statistical task-cost study
or new historical cost-per-success claims.

These supplements are not generated automatically from old raw artifacts. The
operator/collector owns them and their provenance; schema validity is not proof
of invoice authenticity. No charge or grant is inferred from a source reference.
A consumer must explicitly approve the supplement and match profile/artifact and
pricing digests. Historical observation identity remains unchanged.

## Selection and enforcement

Consumers own thresholds, preferences and unknown-data policy. They may compare
sourced estimates and reported charges separately, rejecting unknown costs where
a price is required. A bound on a recorded task is observational admission, not
a guaranteed price for the next request. Enforceable spending requires applicable
rates/quotas, complete request and retry accounting, pre-dispatch reservations,
concurrency control, reconciliation of ambiguous charges and provider-supported
limits as appropriate. WP8 does not establish those controls.

The [Pi package](https://github.com/jasonmcalpin/ArcanAI/tree/feat/wp8-evidence-selection/integrations/pi)
consumes these schemas and implements separate estimates/observed-task filtering.
Pi's numeric compatibility placeholders remain entirely in that package. BML's
nullable evidence and ArcanAI's core usage contract are unchanged.
