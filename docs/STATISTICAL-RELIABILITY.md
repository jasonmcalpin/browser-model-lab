# Statistical reliability of recorded model behavior

BML separates repeat execution consistency from generalization across fixture
instances. Neither produces an intelligence rank or changes deterministic scoring
or qualification. Existing raw artifacts are authoritative. The catalog's optional
`reliability` section is a reproducible, read-only projection selected by
`catalog/reliability-studies.json`; no second result store is introduced.

## Define and freeze the experiment

Population definitions select an existing independent finite scheduling test card,
a bounded candidate-seed frame and sample size. The reviewed materializer calls
BML's existing generator and validators. It deduplicates schedule structure after
removing cosmetic task/resource identifiers, retaining the first seed per distinct
structure. It does not infer independence from different labels. Other generator
families need a reviewed structural identity contract before this command supports
them; existing ordinary fixture generation remains available.

```sh
pnpm benchmark:population -- --definition experiments/statistical-reliability/population-definition.json --manifest experiments/statistical-reliability/population.json --check
```

For a new experiment, copy/edit the definition and select a new manifest path;
replace `--check` with explicit `--draw` once. Sampling uses OS cryptographic
uniform draws without replacement over the deduplicated finite frame, before model
execution. The saved member indexes and seeds reproduce the draw. New test identities derive
from the declared population identity; reproduction retains the exact member
identities in an existing frozen manifest. `--draw` refuses
to overwrite an existing manifest. Frozen cards are normal declarative cards in an
explicitly selected collection. They use existing reference-snapshot driver
semantics; their card partition is diagnostic, not a claim of independent canonical
held-out qualification. No model-generated oracle or arbitrary executable card
content is accepted.

Each selected card records its original source, definition digest, generator
revision, input/effective seed, fixture identity/digest and structural digest in
the population manifest. Independent oracle witnesses satisfy the existing scorer.
Cards, selected indexes, plans, schemas and analysis selection must be committed
before inference; do not draw again or alter thresholds after observing results.
Sampling is over this explicitly constructed finite frame, not all schedules or
all reasoning tasks. A larger frame cannot be claimed from unexplored seed space.

## Execute existing plans

Plans select normal tests, models, runtime profiles, budget and output contract.
`execution.trials` repeats complete plan jobs; it does not change each model's
intrinsic sampled/deterministic trial policy. The existing orchestrator now records
job identity and repetition in the artifact and append-only journal. The statistical
study selects one prespecified primary execution per sampled fixture. A separate
repeat plan measures a prespecified fixture twice more. It never increases the
number of independent fixture observations.

```sh
pnpm benchmark:plan -- --plan plans/reliability-mini-qwen4-native-1024-population.json --dry-run
pnpm benchmark:plan -- --plan plans/reliability-mini-qwen4-native-1024-population.json
pnpm benchmark:reliability -- --study experiments/statistical-reliability/study.json
```

Live execution requires the selected runtime to be provisioned by its operator.
Use the existing Mini guarded operator for the checked-in campaign files. Run heavy
configurations sequentially. The preview loads definitions, not models. Native
schema requests now also pass through the existing finite reasoning driver;
ArcanAI still owns capability negotiation, wire serialization and assessments.
Scorers still consume original visible text, not SDK parsed values. Shape-valid
answers may fail constraints or optimality; a native request authorizes no tools.

## Interpret the statistics

The primary endpoint is the existing full-case pass under one recorded execution
condition, including the original feasibility/optimality scoring contract. Display
sampled successes, measured/planned counts, score distributions and per-case raw
links before interpreting intervals. Runtime, model revision, quantization,
reasoning mode, output allocation, dependency, purpose and output mode remain
separate. Different schemas for a repeated fixture are rejected. Duplicate
publications of one repetition, conflicting definitions and altered plans fail
rather than being pooled. Rescored or historical evidence is not counted as a new
execution. Paired fixture comparisons are descriptive; overlapping marginal
intervals do not establish equivalence or a significance test.

For simple random sampling without replacement, BML inverts equal-tail
hypergeometric tests over the finite frame's integer success count. This gives
conservative exact marginal coverage at the declared confidence level, conditional
on fixed binary potential outcomes for that frame and execution condition. See
[finite-population interval documentation](https://www.ncss.com/wp-content/themes/ncss/pdf/Procedures/PASS/Confidence_Intervals_for_One_Proportion_from_a_Finite_Population.pdf)
and [NIST's explanation of confidence intervals](https://www.itl.nist.gov/div898/handbook/prc/section1/prc14.htm).
The samples are not treated as independent Bernoulli trials: without-replacement
dependence is represented by the sampling distribution. No binomial/Wald interval,
normal approximation, invented effective n or unplanned independence assumption
is substituted. The intervals are not simultaneous across many conditions.

Explicit stochastic or unavailable sampling controls also suppress fixed-outcome
intervals; no stochastic inference model is invented. Declared deterministic
sampling is necessary for this method, but does not prove numerical determinism.

If the primary sample is incomplete, no interval is emitted: missing executions
are unmeasured, not zero, and missing-at-random is not assumed. If the repeated
fixture changes binary outcome, the fixed-outcome assumption is contradicted and
intervals for that condition are suppressed. Agreement on a few repeats does not
prove stable outcomes throughout the population; conditional assumptions and
small samples remain explicit. No sequential stopping or adaptive sample-size
claim is made. Unsafe/failed jobs preserve raw partial evidence and leave planned
slots unmeasured; they do not authorize a replacement draw.

Repeated executions report outcomes, observed pass fraction, answer diversity,
missing slots and agreement with **no generalization confidence interval**.
Deterministic settings do not establish statistical independence. Timing, usage
and resources are descriptive source-native measurements, not independent
statistical samples or guarantees. Token-limit failures measure behavior at that
allocation; they do not by themselves establish inability at a larger budget.

## Reproduce publication

The study definition pins the complete population digest, model/runtime conditions,
SDK revision, plans, repetitions and confidence level. It is bounded, schema-
validated data, not executable analysis code. Adding a study using these mechanisms
requires definitions and registration, not a new scoring engine. The CLI and catalog
call the same projection. Rebuild the existing catalog with its normal supplemental
card selection, then run `pnpm benchmark:catalog:check`. Historical profile identities,
scores and qualifications remain unchanged. Publication does not grant a model a
new responsibility or production authority.
