# WP5 — Statistical reliability on the Mini

WP5 now provides reproducible finite-fixture sampling and statistical projections
through BML's existing evaluation and catalog workflows. The representative Mini
campaign completed **13/13 jobs and 48 generations**, covering eight distinct
sampled fixtures across five conditions. Qwen4 thinking with 2048 output tokens
passed all eight primary cases, while 1024-token thinking passed two and exhausted
its budget in six. This is a narrow observed budget effect, not proof of general
reliability: exact 95% finite-frame intervals for the all-success sample still span
50–100% at Level 2 and about 42–100% at Level 3.

See the [generated observations](statistical-reliability-mini-2026-12-14.generated.md),
[statistical contracts and CLI workflow](../STATISTICAL-RELIABILITY.md) and
[registered study](../../experiments/statistical-reliability/study.json).

## Prerequisites and scope

BML PR40 merged first as `1030672d1c2629ccc3321b605fc3ac9dcb125d59`, with
[passing post-merge verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49213217994).
ArcanAI PR31 then merged as `60a9b213002eb7be9c1e4fb37e3e365743bd9b97`, with
[passing post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49213233447).
Both were confirmed before WP5 implementation. BML retains its approved execution
SDK pin `1f8023b2d701567dedc5a878de241c9b890f6ce8`; PR31 changed roadmap
documentation, not SDK behavior. No new dependency PR or provider change is required.

Current engineering-guidelines `19ae350d03cc05d652e96f2e743cf9c53b849589`, both
project AGENTS.md files and applicable requirements, architecture, refactoring and
change-verification skills were reviewed. Definition-versus-execution ownership
remains explicit. No consumer application, Taro ontology, routing or new provider
integration is introduced. WP6 is not started.

## Requirements and architectural findings

Existing seeded generators, finite scheduling validators and oracle witnesses,
declarative test cards, per-model trial policy, plan repetition, raw journals,
partial evidence, context accounting and runtime guards already cover execution.
They are retained. The genuine additions are structural population identity,
probability-sample registration, recorded job/repetition identity and statistical
interpretation of existing outcomes. Provider serialization, reasoning telemetry,
usage and runtime metadata remain ArcanAI-owned.

The existing plan runner now records its job identifier and repetition in both
the immutable artifact and journal. A repeated job remains separate from the
model's internal deterministic/sampled trial policy. Finite reasoning requests can
carry the same declarative SDK structured-output contract already used by
conversation cards, including token-counting preflight. Semantic scorers still
consume original visible answers. No prompt, scorer, threshold or qualification
rule changed.

Population authoring uses BML's existing finite schedule generator and validator.
Its output is ordinary explicitly selected test cards; card existence does not
activate evaluation. Definition files own population frames and campaign selection;
normal plans own execution conditions. Study definitions pin their digests and
select statistical endpoints. Scoring and model execution are not reimplemented.
A shared raw-artifact loader was extracted from catalog generation to avoid a
circular dependency between the analysis CLI and catalog. There is one active
loader and one statistical projection used by CLI and authoritative catalog.

The catalog adds an optional `reliability` projection under generator v11. It does
not become a second model qualification system. Existing profile identities and
qualification calculations remain unchanged. Historical catalog versions remain
readable using the current schema; strict consumers need the matching authoritative
schema for the new optional field. No unrelated consumer is upgraded. Dedicated
statistical charts are not added to the browser dashboard; the JSON catalog, CLI,
generated tables and raw links expose the complete study.

## Frozen design and experimental units

The [population](../../experiments/statistical-reliability/population.json),
[campaign definition](../../experiments/statistical-reliability/campaign-definition.json),
plans, public output schema and [reference manifest](../../experiments/statistical-reliability/reference-manifest.json)
were committed before inference at `5fc3918` and `8bfd92a`. Raw runs identify the
exact execution source `8bfd92a25a0942b6985faf3989b1065a94095e52`. No model result
was used to redraw the sample, change a fixture, increase repetitions, tune a score
or add the larger-budget condition.

Two strata reuse existing Level 2 and Level 3 scheduling definitions. Each starts
from 128 declared generator seeds. Removing cosmetic task/resource identifiers
and deduplicating the resulting structure yields frames of **16** and **57**
distinct schedules. Four members from each frame were sampled uniformly without
replacement using OS cryptographic integer draws. Selected indexes, input and
effective seeds, source/generator revisions, structural identities, fixture digests
and test-definition digests are retained. Oracle witnesses independently satisfy
the existing validator. Sampling frames contain shared topology and varied task
durations; they are not a representative sample of all scheduling or reasoning.
The first seed representing each structure is retained; label variation outside
those representatives is not sampled.

There are **eight distinct sampled fixtures**, reused as paired observations
across five conditions:

- Qwen3-8B Q4_K_M, prompted JSON, 1024 output tokens.
- Qwen4-35B-A3B UD-IQ4_XS, nonthinking, prompted JSON, 1024 tokens.
- Qwen4 nonthinking, native schema, 1024 tokens.
- Qwen4 thinking, native schema, 1024 tokens.
- Qwen4 thinking, native schema, 2048 tokens.

All use 8192 allocated context and existing deterministic sampling policy, with
one concurrent request, no speculation and installed artifacts. Qwen3 uses its
existing Vulkan deployment; Qwen4 uses fixed eight-layer Vulkan offload. No model
or runtime was reinstalled. Native schemas express public answer shape and contain
no correct resource assignments, statuses, makespans or oracle values.

The first four conditions add two executions of the prespecified first sampled
Level 2 member, `AR-WP5-level2-4`. The primary population job supplies its first
execution; a separate two-job plan supplies the repeats. The 2048 condition has
no extra repeats. This is **13 planned jobs, 48 case observations and 48
generations**, not 48 independent fixture observations. Initial model-visible
inputs and intrinsic scoring contracts are identical across paired conditions.
Models/tokenizers, reasoning, output-mode constraints and allocation are intentional
recorded differences. No full prior benchmark campaign is repeated.

## Statistical interpretation

The primary endpoint is the original full-case pass, including feasibility and
optimality. Individual score components remain visible; a critical invariant
failure can zero the total. Partial credit is not silently converted to success.
Primary observations are selected by plan role before execution, never by best,
last or majority result across repeated jobs.

For a finite frame with fixed per-fixture binary potential outcomes, simple random
sampling without replacement has a hypergeometric sampling distribution. BML
inverts its equal-tail tests over the frame's integer success count. These are
conservative exact **marginal** confidence intervals conditional on that design,
not binomial independence, simultaneous coverage, statistical significance between
paired conditions or a guarantee about future deployment requests. See the
[finite-population method reference](https://www.ncss.com/wp-content/themes/ncss/pdf/Procedures/PASS/Confidence_Intervals_for_One_Proportion_from_a_Finite_Population.pdf).

All tested profiles declare nonsampled direct generation and runtime temperature
zero. Numerical determinism is not independently verified. The selected fixture's
three executions produced identical visible answers and binary outcomes in each
of the first four conditions. This limited agreement does not prove fixed outcomes
for untested frame members or future requests. The 2048 condition has only its
primary execution and no repeated-consistency evidence. Intervals remain explicitly
conditional on the fixed-outcome assumption; they are not measured long-term
request-success probabilities.

Incomplete primary samples, contradicted repeated binary outcomes and explicit
stochastic or unavailable sampling controls suppress this inference. Missing cases,
unknown scores and unavailable token measurements remain unavailable, never zero.
No stochastic nested-trial model is invented. The independent exact-rational check
covers every possible observed success count for the actual frame/sample sizes,
not just favorable observed results.

Repeated execution reports binary outcomes, observed pass fraction and visible
answer diversity with no generalization interval. Consistency on one fixture is
not generalization across the frame, numerical determinism or a reliability bound
for all requests. A deterministic sampling setting does not establish independent
trials. Different conditions reuse the same fixtures and are paired, not independent
populations. Small samples and shared generator topology limit all conclusions.
No aggregate intelligence rank or autonomous authority is inferred.

## Observed capabilities and limitations

All planned jobs completed without adapter, harness, resource, cancellation or
unsupported-condition failures. Every primary stratum has four measured cases.
Completed incorrect solutions remain semantic failures, distinct from failed or
unexecuted infrastructure jobs. Every artifact remains noncanonical discovery-only.

| Primary condition | Level 2 full passes | Level 3 full passes | Primary evaluation seconds |
| --- | --- | --- | --- |
| Qwen3-8B prompted, 1024 | 0/4 | 0/4 | 108.60 |
| Qwen4 prompted nonthinking, 1024 | 0/4 | 0/4 | 463.03 |
| Qwen4 native nonthinking, 1024 | 1/4 | 0/4 | 162.01 |
| Qwen4 native thinking, 1024 | 1/4 | 1/4 | 750.40 |
| Qwen4 native thinking, 2048 | 4/4 | 4/4 | 828.87 |

The generated tables preserve each individual score and its source. A concrete
failure in both prompted models assigns T152-3 and T152-4 to R152-1 at the same
start time despite resource exclusivity. Qwen4's accompanying prose incorrectly
claims that no double-booking occurs. The established scorer extracts the answer
and identifies `exclusive-resource:2`; this is a real constraint violation, not
an inability to parse the JSON. Oracle witnesses validate a feasible optimal
alternative using both resources. No scorer was weakened or prompt strengthened
after observing these answers.

Qwen3-8B produced strict shape-valid JSON in all ten generations, including the
two repeats, but no full semantic passes. Qwen4 prompted JSON produced no strict
SDK-valid answers in ten generations; its reasoning scorer nevertheless accepts
its single fenced object and identifies the actual constraint failures. Native
nonthinking produced valid shapes in all ten generations, but only one of eight
primary cases passed. Thus the additional observed pass under native decoding is
not a general semantic correctness guarantee. The public shape also accepts an
intentionally wrong empty feasible schedule, which the unchanged scorer rejects.

Thinking at 1024 tokens had two primary full passes and six token-limit completions;
the two extra repeat calls also reached the cap. SDK assessment records eight
incomplete and two valid results across the ten generations. Reasoning events were
preserved in all ten, separately from visible output. These failures are evidence
of constrained execution, not evidence that the model cannot reason about the
problems at an adequate budget.

At 2048 tokens, all eight primary cases completed with valid visible JSON and
passed the original constraint/optimality scorer; no call reached its limit. The
largest generated response consumed 1234 aggregate tokens. This demonstrates
success at a tested allocation of 2048, not an established minimum of 1234 or a
monotonic improvement guarantee. Reliable reasoning/visible token splits remain
unavailable and are not inferred from aggregate usage or text length.

All four repeated-fixture checks consistently failed (0/3), with identical visible
answer sequences. This is repeatable failure of one prespecified fixture under
those conditions, not a 12-case population or a generalization confidence bound.
The larger-budget condition's single success on that fixture is not presented as
a repeatability result. The shared sampled fixtures make cross-condition results
paired; no independent-proportions significance test or aggregate intelligence
ranking is supplied.

## Performance and operations

The guarded sequential campaign took about 45.1 minutes including service startup,
plan orchestration and cleanup. The generated report distinguishes primary jobs,
extra repeat work and per-request timing. Primary thinking at 2048 used 828.87
seconds versus 750.40 at 1024; comparing the latter condition's 929.83 seconds
including repeats to the former's primary-only time would be misleading.

For the same eight primary cases, thinking at 2048 cost about 5.1 times native
nonthinking evaluation time (828.87 versus 162.01 seconds), while observed full
success increased from 1/8 to 8/8. Qwen3-8B was substantially faster and had a much
smaller sampled RSS, but did not satisfy the sampled constraints. These are
responsibility- and condition-specific observations, not isolated causal effects
of model size or guaranteed production performance. Condition order was fixed,
services restarted and host caches reused; thermal/cache/desktop contention remains.

Exact prepared inputs ranged from 402 to 509 tokens. Thinking templates account
for their recorded one-token counting difference; model-visible task content was
unchanged. Every prepared input plus reserved output fitted 8192 context. Native
schema never silently reduced the budget or truncated input. These are not dense
long-context stress tests.

Provider decode, request-inclusive, preparation, preflight, SDK validation and
first reasoning/visible events are retained separately. Across conditions, preflight
medians were about 5.3–19.9 ms and local SDK assessment medians 0.10–0.44 ms. No
interval is asserted for correlated timing or resource samples. First visible output
is not time to first generated reasoning. Historical timing series are not pooled.

Sampled RSS peaked at 4.47 GiB for Qwen3-8B and 19.16–19.41 GiB for Qwen4. Minimum
sampled available host memory was 16.39 GiB; maximum sampled CPU/GPU temperatures
were 86.25/72 C. Unit swap was present (up to about 90 MiB), and host zram swap was
already in use at baseline. Raw paging, global GPU/SSD counters, cgroup events,
process IO and sensor identities are retained. These shared counters and mapped
file pages are not exclusive, additive model-memory measurements. Two-second
sampling can miss peaks. Launch-to-health uses lazy loading and warm host caches;
it does not independently measure cold weight loading.

No guard fired. [Restoration proof](verification/statistical-reliability-mini-2026-12-14/restoration.json)
confirms every frozen file still matched at campaign finish, temporary launcher,
selected profile and shared runtime settings restored byte for byte, original
production PIDs/arguments and HTTP-200 health preserved, and experimental services
stopped. Production latency/availability was not continuously profiled; shared
hardware contention remains an operational limit. No production routing, AI Gateway,
Taro, Cloudflare, model installation or persistent service setting was changed.

## Verification and preservation

The implementation boundary passed 99 Node and 208 Vitest tests, typecheck/build,
all five previews and fixture/oracle checks before inference. Final verification
after the bounded authoring/projection corrections passed **103 Node and 209 Vitest
tests**, typecheck, build, generated-definition/documentation freshness, frozen
population reproduction, deterministic campaign projection checks and 25 real
Chromium workflow checks. The existing build chunk-size warning remains nonfatal.
Browser tests verify catalog compatibility and the read-only evidence workflow,
not new browser-native schema inference or universal accessibility conformance.

[Replay/preservation evidence](verification/statistical-reliability-mini-2026-12-14/replay-preservation.json)
replays original answers through the existing scorer, checks all 48 model-visible
requests and SDK output contracts, verifies exact context fit and original provider
text, and records each job/repetition. All **635 historical run files, including
289 raw JSON artifacts**, remain byte-identical. All **236 previous profile
identities, conditions and qualifications** and active scorer revisions are
unchanged. Nine separate new discovery profiles are added; repeated jobs share
only their own recorded execution scope.

The analysis CLI and authoritative catalog contain identical study projections.
Catalog and generated reports reproduce byte for byte. Exact-rational verification
independently checks all ten combinations of possible success counts for the two
actual frame/sample sizes. Automated coverage tests also enumerate all population
success counts in small reference frames. No model answer is used as an oracle.
See [verification commands](verification/statistical-reliability-mini-2026-12-14/verification.json),
[exact statistical reference](verification/statistical-reliability-mini-2026-12-14/exact-statistical-reference.json)
and [authoring workflow proof](verification/statistical-reliability-mini-2026-12-14/authoring-workflow.json).

Post-run corrections are explicit in
[the correction record](verification/statistical-reliability-mini-2026-12-14/post-run-corrections.json).
They fix pnpm argument forwarding/help, generic authoring identifiers, missing-score/
cancelled-request projection and fixed-outcome sampling prerequisites. Four focused
negative sentinels failed before the projection fix and passed afterward; the
documented pnpm command's failure and correction are retained. A new population
was authored, validated and cleaned up without source changes; an external symbolic
output path was rejected. None of these changes alters the frozen fixtures, plans,
runtime profiles, public schema, prompts, semantic scoring, raw model observations
or prespecified interval method. The executed source snapshots remain verifiable
at `8bfd92a`; no affected model evaluation needed a replacement run.

## Consumer implications and remaining work

These observations concern constrained scheduling at the tested output, reasoning
and schema conditions. They do not establish knowledge curation reliability,
software engineering competence, autonomous supervision or application-level task
routing. Schema conformance does not establish semantic correctness, resource
feasibility, valid approval or tool authorization. No tools are granted or executed.

Other capabilities, fixture populations, stochastic inference designs, hardware,
contexts and larger reasoning allocations remain unmeasured by this study. Any
larger study should select its population, endpoint, sample size and inference
assumptions before reviewing results. Expanding sample size after a favorable
observation is not supported by this fixed-sample contract. No optional-stopping
adjustment, confidence interval for correlated timing samples or made-up token split
is supplied. These limitations are part of the evidence, not deferred mandatory
work hidden behind a completion claim.

WP5's final BML and authoritative roadmap PRs remain unmerged for review. WP6 is
next in the roadmap and has not begun. Production settings and application routing
remain outside this work.
