# Advanced Reasoning Gauntlet: Mini reference campaign

All 44 planned reference conditions completed, covering 228 case conditions and 318 generation results. Qwen4 thinking demonstrates additional bounded capabilities at substantial latency and memory cost. More output allocation helps one complex adaptive condition at 8192 tokens, but 12288 does not reliably improve correctness. No overall reasoning qualification or production routing change is granted.

## Contract and comparison conditions

The independently versioned `advanced-reasoning` gauntlet uses evaluation
`reasoning-v1`, corrected scorer `reasoning-scorers-v3` and generator
`reasoning-generators-v1`. It preserves the production and prior advanced
gauntlets as separate contracts. ArcanAI owns execution and provider
normalization; BML supplies fixtures, deterministic validation and evidence.

The campaign was declared before reviewing model scores in
[the reference manifest](../../experiments/reasoning-mini/reference-manifest.json).
It selects 44 jobs and 228 case conditions, with deterministic one-trial model
profiles. All four configurations receive common 512/1024-token comparisons and
all eight categories at Levels 1–4. The 8B and both Qwen4 configurations also
receive selected complex cases at 8192/12288 output tokens. Long-context
conditions use the same alternate Level 4 distributed-record problem at prepared
input targets 4096, 8192, 16384 and 24576, with 2048 output reserved. These are
selected comparisons, not a full Cartesian product or a search for best scores.

Adaptive comparisons share the same initial scenario, changes and committed
invariants. Later prompts also contain the model's own prior visible answers;
these histories can differ by configuration or allocation. Their outcomes compare
complete controlled trajectories, not identical later-turn input strings. Every
prepared history is retained and counted without truncation.

All observations have discovery purpose. Qualification requires declared complete
coverage across categories, levels and variants at the same condition; these
selected observations cannot grant an overall advanced reasoning qualification.
Previously published production qualifications remain historical observations
under their own contracts, not new production tests in this campaign.

Long-input calibration keeps the semantic graph and generator seed fixed while
varying only irrelevant records to reach the target within the declared tolerance
(8% or 128 tokens). Tokenizers can therefore produce different materialized
distractor counts. Actual prepared tokens and materialization IDs are retained;
no relevant evidence or conversation history is truncated to fit.

The models reuse installed Qwen3-4B/8B Q4_K_M and Qwen4-35B-A3B UD-IQ4_XS
artifacts. Qwen3 uses Vulkan offload; Qwen4 uses fixed eight-layer Vulkan offload,
with thinking disabled or enabled. Allocation is 8192 tokens for common-budget
foundations and 32768 for advanced/context groups. Sampling is deterministic,
speculation is off, and there is one concurrent inference request. Experimental
model groups run sequentially while production services retain their settings.

Actual model revisions, binary/dependency revisions, launch arguments, runtime
profiles and observed provider metadata are retained with each artifact and the
operational evidence. Observed metadata and matching launch controls establish
observed deployment identity; they are not independent attestation of model
weights or provider internals.

## Operational amendments and interrupted-run recovery

Before the first 32K group, the diagnostic measured 39.58–49.62 uncached prompt
tokens/s on Qwen4. The recorded input-aware amendment reserves input processing
at 30 tokens/s, generation at 4 tokens/s and 120 seconds overhead, with a bounded
20-minute idle allowance and unchanged one-hour request ceiling. The profiles
have distinct `-input-aware` identities. It changes neither fixtures nor budgets,
sampling or scoring. [The amendment](verification/advanced-reasoning-mini-2026-12-12/input-timeout-amendment.json)
retains its measured basis and original/revised profile digests.

A connection loss interrupted the operator after all eight common-budget jobs and
13 cases of Qwen3-4B's advanced job had completed. The experimental process was
found orphaned and stopped. Its append-only journal retained 20 complete
generations. The existing evaluator replayed those requests and responses without
inference, verified their scores, and published a separate recovered-prefix
artifact. Original measured trial timings were retained; replay time was not
reported as inference latency. The original journal was preserved byte for byte.
Recovered per-case wall duration is reconstructed from UTC journal boundaries,
not recovered from the original monotonic case timer. Original per-request and
trial timings remain available. The final interrupted request's unreported usage
and duration remain unavailable.

The explicit continuation selects only the three remaining cases (`AR-7-4`,
`AR-8-3`, `AR-8-4`) before proceeding with the remaining original plans. The
interrupted invocation is retained as interrupted evidence, not a model failure
or a fabricated zero. Recovery introduces no additional reference case condition.
The operator now runs under a transient user service so a client disconnect does
not remove its resource monitor. The connection outage is excluded from active
evaluation timing. [Recovery evidence](verification/advanced-reasoning-mini-2026-12-12/connection-recovery.json)
records the split and source digests.

## Measurement and interpretation

Generation, prompt processing, request preparation, exact-token preflight and
request-inclusive latency are separate measurements where reported. Long-input
calibration is additional evaluation overhead. Provider cache counters are
retained; warm cache reuse must not be described as uncached prompt throughput.
Readiness measures launch-to-health time separately from first-request processing
and does not establish independent weight-loading time for lazy mappings.
Raw BML firstTokenMs starts after BML request preparation and includes counting
preflight. The evidence projection adds recorded preparation for its explicitly
named firstGeneratedEventFromRequestMs. Reasoning/visible event metrics already
use request origin. This is a labeled sum of recorded durations, not an invented
provider timing or reasoning-token split.
Native prompt-cache reuse is retained within each fixed-order deployment group;
OS page cache is not flushed. The recovered group starts with a fresh runtime,
and later model groups may benefit from file cache populated by earlier groups.
Reported budget/context latency differences therefore include recorded cache and
run-order conditions, rather than establishing an isolated causal budget effect.
No sudo cache flush or additional warm-up inference was introduced.

Aggregate output includes all provider-reported generated tokens. Reasoning
events and visible answers remain separate. Reasoning-token and visible-token
counts are unavailable when the provider supplies no reliable split. Time to
first visible answer is not time to first generated token. An exhausted allocation
with no visible answer is evidence of a constrained execution, not proof of
inability to reason.

Host samples include experimental RSS/cgroup memory, available host memory,
swap/paging, SSD counters, temperatures and global GPU counters. They use a
two-second interval and can miss short peaks. VmHWM and cgroup peaks describe
process/group lifetime, not a new per-case peak. Timestamped advanced cases can
be correlated with sampled windows; earlier foundational evidence supports
deployment-group resource reporting only. Global GPU/SSD/paging counters include
production and desktop activity and are not attributed exclusively to inference.
`MemAvailable` includes reclaimable file-backed pages, including mapped model
weights; it is not unused RAM or a guarantee of contention-free model residency.
The Mini's swap is zram, so swap counters must not be labeled SSD swap traffic.
RSS, cgroup charges, available host memory and global GPU buffers describe
different, overlapping memory views. No one counter establishes exclusive physical
model footprint, and lower cgroup charges across restarted/cache-warmed groups
must not be interpreted as a lower model-memory requirement. Temperature samples
also do not establish absence of hardware throttling; frequency/throttle counters
were not continuously collected.

Capture used `reasoning-scorers-v1`. A reproduced scorer defect rejected a
complete valid structured proposal when explanatory prose followed it. The
separately versioned `reasoning-scorers-v2` selects one complete visible JSON
object, whether bare, fenced or embedded, and records strict-format adherence
separately. It does not repair incomplete JSON, choose among competing proposals,
inspect private reasoning or change factual constraints, evidence rules, weights
or thresholds. Surrounding prose is not semantically assessed; a structured
proposal score does not establish that every accompanying sentence is correct.

Corrected artifacts are derived from the immutable original responses with source
digests and original manifests. No model inference or timing is repeated for this
correction. Original v1 artifacts remain historical scoring evidence; current
catalog observations use v3. Constraint violations, unknown evidence, false
feasibility and missing supported conclusions retain distinct deterministic
classifications. Unmeasured cases do not become zero scores.

## Scope of demonstrated capabilities

Deduction validates conclusions and supporting premises in finite logical worlds.
Scheduling and planning accept alternative valid solutions and distinguish
feasibility from optimality. Synthesis uses supplied concept/claim identifiers
and source relationships; it does not establish free-text ontology discovery.
Epistemic cases apply explicit authority and revision rules; these do not establish
real-world source reliability. Adaptive cases distinguish committed environment
state from a model's proposed schedule and test changes over multiple turns.
Systems cases validate declared invariants and ownership contracts, not subjective
architectural preferences. Long-context cases separate anchor retrieval from
revision-aware path synthesis across distributed records.

These finite cases cannot establish broad mathematical ability, software
engineering competence, autonomous agent authority or supervisory reliability.
Larger output allocation permits a longer generation without requiring one.

Final verification also reproduced v2 incorrectly counting mathematical set
notation in prose as another JSON proposal. Scorer v3 ignores balanced non-JSON
sets while continuing to reject multiple JSON proposals, malformed JSON-shaped
proposals and incomplete objects. Both v1 and v2 artifacts remain immutable;
v3 derives directly from v1. The 12K adaptive response's earlier format rejection
was infrastructure error; its corrected result is a feasible, nonoptimal schedule.
It must not be described as a formatting failure under v3.

A later control-server restart did not interrupt the independent operator or
inference. That continuously measured execution time remains included. Sampling
settings are deterministic, but this one-trial campaign does not establish
bitwise reproducibility of GPU generation or population-level success rates.


## Completion, revisions and authoritative evidence

| Evidence class | Result |
| --- | --- |
| Planned / completed reference conditions | 44 / 44 |
| Completed / passing case conditions | 228 / 81 under scorer v3; repeated budgets are separate conditions |
| Failed or unsupported reference jobs | None; incorrect or constrained model cases remain recorded results |
| Reference generation results | 318 |
| Separate integration diagnostic | 1 job, 3 cases, 4 generations; excluded from reference counts |
| Interrupted original invocation | One invocation lacks its terminal response; usage/duration remain unavailable |
| Original reference artifacts | 45, because one original condition is preserved as 13 recovered cases plus 3 continuation cases |
| Historical scoring | All 46 v1 artifacts and 46 v2 projections retained, including the diagnostic |
| Current scoring | 46 digest-linked v3 projections; 89 generation scores differ from v1 across reference and diagnostic evidence, with no new inference |
| Qualification | Discovery only; zero overall Advanced Reasoning qualifications |

The recovered prefix remains partial in its own artifact, generated summary and catalog. Only the explicit union of its retained cases and continuation completes the original reference condition. Unexecuted work and missing responses were never assigned synthetic scores. Historical production and prior advanced qualifications remain under their own contracts; they were not rerun or promoted by this campaign. See the [prior extended report](extended-qwen-mini-2026-12-11.md) and [controlled comparison](qwen-comparison-mini-2026-12-11.md).

Capture used the recorded source revisions through `457c0e0e7abad1e0bdedbfd4adeccb4997bef1cf`; their unchanged fixture/generator/scorer boundaries are retained in [the source record](verification/advanced-reasoning-mini-2026-12-12/reference-source-revisions.json). V3 scoring source is `80482683995bd43c21cd2db29e62922f1c6b7015`. ArcanAI is pinned to merged revision `adbcaafcb2202f0d8161fe2f5c4d8a10ed40bcc1`; llama.cpp is `42db93ea2bf0b25015d3daa2013a007dd565610b`, binary SHA-256 `2f2949b103efec68329300fbd1ce4a7626fe79359ab1b6007dfc678f6469b15f`. Model cards declare:

| Model | Revision | Quantization |
| --- | --- | --- |
| Qwen3-4B | `bc640142c66e1fdd12af0bd68f40445458f3869b` | Q4_K_M |
| Qwen3-8B | `7c41481f57cb95916b40956ab2f0b139b296d974` | Q4_K_M |
| Qwen4, both modes | `3260a77d6f04ad2a5b227b1915b6a1d148140fad` | UD-IQ4_XS |

New reasoning execution uses the existing Node host. Browser execution of this new gauntlet is explicitly unsupported at this revision; existing browser production/advanced contracts remain available and pass their automated compatibility checks. No live browser reasoning capability is claimed.

These are declared card revisions with observed runtime metadata and verified launch controls, not independently attested deployment identity. Effective 8K/32K allocations and every requested generation/history are retained in raw evidence. Model-advertised context limits are declarations, distinct from observed allocation and consumed context.

## Capabilities at common reference conditions

Each cell lists Level 1 / 2 / 3 / 4 points. A check marks a passing case. Levels 1–2 use 1024 output with 8192 allocated context; Levels 3–4 use 4096 output with 32768 allocated context. These are the same held-out reference fixtures across models. Changing both task difficulty and resource conditions means this table does not isolate a causal difficulty threshold.

| Category | Qwen3-4B | Qwen3-8B | Qwen4 off | Qwen4 thinking |
| --- | --- | --- | --- | --- |
| deduction | 63.33 / 0 / 72.5 / 72.5 | 100✓ / 78.75 / 78.75 / 42.5 | 80✓ / 100✓ / 100✓ / 100✓ | 100✓ / 100✓ / 100✓ / 100✓ |
| constraints | 75 / 0 / 75 / 0 | 75 / 0 / 0 / 0 | 100✓ / 0 / 0 / 0 | 100✓ / 100✓ / 100✓ / 100✓ |
| synthesis | 87.5✓ / 61.67 / 78 / 76.43 | 87.5✓ / 73.33 / 78 / 67.14 | 100✓ / 91.67✓ / 0 / 92.86✓ | 100✓ / 100✓ / 95✓ / 92.86✓ |
| epistemic | 57.5 / 45 / 0 / 0 | 15 / 78.75 / 0 / 0 | 100✓ / 63.75 / 90✓ / 100✓ | 100✓ / 100✓ / 100✓ / 100✓ |
| planning | 0 / 0 / 0 / 0 | 0 / 0 / 0 / 100✓ | 100✓ / 100✓ / 0 / 100✓ | 100✓ / 100✓ / 100✓ / 100✓ |
| adaptive | 75 / 67.5 / 0 / 0 | 87.5 / 0 / 0 / 0 | 100✓ / 0 / 0 / 0 | 87.5 / 58.33 / 81.25 / 75 |
| systems | 0 / 0 / 0 / 0 | 87.5✓ / 0 / 0 / 0 | 100✓ / 100✓ / 100✓ / 100✓ | 100✓ / 100✓ / 100✓ / 100✓ |
| long-context | 0 / 0 / 0 / 25 | 0 / 0 / 0 / 0 | 0 / 25 / 0 / 0 | 0 / 0 / 100✓ / 100✓ |

An adaptive case must pass every stage. A mean above 80 alone is insufficient; any critical violation also overrides unrelated credit. Alternative valid schedules and plans are accepted. Feasibility without required optimality is retained as partial capability, rather than mislabeled an invalid plan. Passing Level 4 while failing a different Level 3 case does not establish an uninterrupted difficulty frontier.

- **Deduction:** both Qwen4 modes pass all four common levels. Qwen3-8B passes the foundational case; the smaller models retain partial conclusion/evidence credit elsewhere without meeting the full contract.
- **Constraints:** thinking passes all four held-out levels, including infeasibility detection, and the alternate feasible complex fixture at every extended allocation. Nonthinking Qwen4 passes the foundational case but not the more coupled held-out schedules. Qwen3-4B produces feasible, nonoptimal schedules in selected foundational/advanced/alternate-complex cases (75 points), a narrow useful result despite no full pass.
- **Synthesis:** all four pass the foundational supplied-record proposal. Thinking passes all four levels; nonthinking Qwen4 passes Levels 1, 2 and 4 but fails the specific Level 3 derivation/evidence contract. Smaller models retain substantial partial credit without establishing complex evidence-preserving synthesis. Supplied concept and claim identifiers limit this finding; free-text ontology discovery is unmeasured.
- **Contradiction and uncertainty:** thinking passes all four explicit authority/revision cases. Nonthinking Qwen4 passes Levels 1, 3 and 4, but fails the intermediate case. These are demonstrated closed-world uncertainty decisions, not general real-world source reliability.
- **Planning:** thinking passes the common levels and the alternate feasible complex plan. Nonthinking Qwen4 also constructs the feasible complex alternate plan at all three budgets, but fails the held-out advanced plan. Qwen3-8B repeatedly identifies the same impossible complex plan at 4096/8192/12288; it does not construct a valid alternate feasible plan. Those repeated abstentions are not three independent planning demonstrations.
- **Adaptation:** nonthinking Qwen4 passes the foundational trajectory only. Thinking produces feasible but nonoptimal intermediate/advanced stages; the advanced trajectory averages 81.25 yet fails the all-stage requirement at every extended budget. Its complex trajectory passes all five stages at 8192. At 12288 it averages 95 but contains one feasible, nonoptimal stage, so it fails. This is an optimization failure after the selector correction, not evidence that the 8321-token response lacked a usable proposal. Explicit committed state and unaffected constraints remain part of every validator.
- **Systems:** both Qwen4 modes pass all four explicit ownership/interface/recovery/capacity cases. Qwen3-8B passes the foundational case. This supports checking declared invariants in supplied designs; it does not establish open-ended architecture or software-engineering competence.
- **Long-context reasoning:** thinking passes the held-out advanced/complex fixtures with 4096 output at approximately 8K/16K input. Its foundational/intermediate failures occur under the smaller 1024 allocation and must not be read as a monotonic inability threshold. The separate fixed-graph context comparison below distinguishes retrieval, valid paths, optimality and output exhaustion.

Every category has completed observations at all four levels for every configuration. Detailed components, failure reasons, minimum observed successful allocations and case/variant dimensions are retained in [the generated comparison tables](verification/advanced-reasoning-mini-2026-12-12/comparison-tables.md), [complexity table](verification/advanced-reasoning-mini-2026-12-12/fixture-complexity.md) and [evidence index](verification/advanced-reasoning-mini-2026-12-12/evaluation-index.json). Category/case resource conditions are in [the per-case operational table](verification/advanced-reasoning-mini-2026-12-12/case-operational-tables.md). Unselected conditions remain unmeasured.

## Output allocation, thinking and efficiency

The following descriptive comparison uses the same ten selected cases: four categories at Levels 3–4 plus the alternate feasible complex constraint/planning cases. It is not an overall qualification.

| Configuration | 4096 passes / 10 | 8192 passes / 10 | 12288 passes / 10 |
| --- | ---: | ---: | ---: |
| Qwen3-4B | 0 | unmeasured | unmeasured |
| Qwen3-8B | 1 | 1 | 1 |
| Qwen4 off | 3 | 3 | 3 |
| Qwen4 thinking | 8 | 9 | 8 |

Qwen3-8B never exhausts output in this campaign (maximum 598 generated tokens). Larger allocation therefore does not repair its selected failed outcomes. Nonthinking Qwen4 also gains no passes from the larger allocations in this ten-case selection.

Thinking changes complex constraint, epistemic, planning and distributed-record outcomes. The complex adaptive fixture supplies a concrete budget benefit: 8192 is its minimum observed successful allocation at 32K context. The 12288 condition does not improve on it. Its second stage generates 8321 aggregate tokens, ends normally, and submits a feasible nonoptimal schedule; subsequent stages recover. More generation is not a correctness guarantee. These are single controlled trajectories, not a statistical estimate that 8192 is universally optimal.

The complex synthesis proposal earns 92.86 at all three extended budgets. At 4096 it is token-limited but already contains a complete acceptable visible proposal; at 8192 it ends normally after 4590 tokens. Termination and correctness are separate evidence. At 512 output, thinking passes none of the four selected intermediate cases; nonthinking Qwen4 passes one. Thinking is therefore not a demonstrated replacement for a constrained low-latency responsibility.

Minimum observed allocations are conditional, not proven necessities: Qwen4 nonthinking demonstrates the selected intermediate synthesis at 512; thinking demonstrates that case and intermediate uncertainty handling at 1024. Complex constructive planning is first observed at 4096 for both Qwen4 modes; complex adaptation is first observed at 8192 for thinking. The underlying cases/variants differ by responsibility, and complete category qualification remains unestablished.

## Fixed-graph context comparison

All rows reserve 2048 output within 32768 allocated context. Anchor retrieval and path validity are separate. A valid nonminimum-cost path is distinguished from an invalid path. Incomplete/missing visible proposals are unmeasured at the component level, even though the constrained whole-case outcome fails.

| Model | Input target | Prepared input | Generated | Anchor | Path / outcome | Points | Request seconds |
| --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| Qwen3-4B | 4096 | 4069 | 70 | correct | invalid path | 0 | 17.68 |
| Qwen3-4B | 8192 | 7849 | 68 | correct | invalid path | 0 | 22.55 |
| Qwen3-4B | 16384 | 15975 | 64 | correct | invalid path | 0 | 71.48 |
| Qwen3-4B | 24576 | 24225 | 112 | correct | invalid path | 0 | 133.27 |
| Qwen3-8B | 4096 | 4069 | 53 | correct | invalid path | 0 | 23.64 |
| Qwen3-8B | 8192 | 7849 | 62 | correct | invalid path | 0 | 34.90 |
| Qwen3-8B | 16384 | 15975 | 52 | correct | invalid path | 0 | 95.24 |
| Qwen3-8B | 24576 | 24225 | 68 | incorrect | invalid path | 0 | 155.74 |
| Qwen4 off | 4096 | 4009 | 928 | unmeasured | ambiguous proposal | 0 | 220.17 |
| Qwen4 off | 8192 | 7859 | 533 | correct | invalid path | 0 | 311.73 |
| Qwen4 off | 16384 | 15985 | 719 | correct | valid path; nonminimum cost | 40 | 711.89 |
| Qwen4 off | 24576 | 24160 | 1053 | correct | valid path; nonminimum cost | 40 | 1238.59 |
| Qwen4 thinking | 4096 | 4008 | 2048 | unmeasured | output-limited; no complete proposal | 0 | 292.03 |
| Qwen4 thinking | 8192 | 7858 | 2015 | correct | valid minimum-cost path | 100 | 380.34 |
| Qwen4 thinking | 16384 | 15984 | 2048 | unmeasured | output-limited; no complete proposal | 0 | 593.28 |
| Qwen4 thinking | 24576 | 24234 | 1952 | correct | valid minimum-cost path | 100 | 774.99 |

Qwen3-4B retrieves all four anchors but never produces a valid path. Qwen3-8B retrieves the first three and misses the 24K anchor; its paths are invalid throughout. Nonthinking Qwen4 retrieves anchors and finds feasible paths at 16K/24K, but misses required minimum cost. Its 4K response contains competing JSON proposals and cannot establish one submitted solution.

Thinking solves the alternate distributed-record problem at approximately 8K and 24K input. At 4K it reaches the output ceiling with an incomplete visible object; at 16K it exhausts allocation before a visible answer. This is nonmonotonic correctness under one fixed output constraint, not a hard 16K context limit. A separately declared larger-output context study would be needed to isolate reasoning-budget effects in those constrained failures. The baseline was not silently changed to obtain better results.

Qwen4 off at 24K uses 24,160 prepared tokens, 1053 output tokens, 1119.34 seconds provider prompt processing, 118.65 seconds generation (8.87 tokens/s), 1238.59 seconds request latency and 59.96 ms preflight. Prepared input divided by prompt time is about 21.6 tokens/s, including any cached prefix rather than a pure uncached rate. This is below the short-input 30-token/s allowance, but the request completes inside its recorded 1437.33-second deadline. The thinking condition runs later with different recorded cache conditions and completes faster; that does not establish that thinking intrinsically speeds prompt processing.

## Operational costs and safety

The matched common workload contains 32 cases and 42 generation results per configuration. Request-time sums include preparation/preflight and generation requests, but exclude calibration and other harness overhead. They measure the demonstrated trajectories, whose output lengths differ.

| Model | Passing common cases / 32 | Generated tokens | Request-time sum, seconds |
| --- | ---: | ---: | ---: |
| Qwen3-4B | 1 | 10600 | 655.91 |
| Qwen3-8B | 4 | 7126 | 781.57 |
| Qwen4 off | 19 | 25159 | 3440.63 |
| Qwen4 thinking | 26 | 56738 | 6284.50 |

On that task set, thinking adds seven passing Qwen4 cases and about 1.83× request-time sum and 2.26× aggregate generated tokens. Across the identical 62-condition Qwen4 selections, median provider generation rates are 10.89 tokens/s off and 11.03 thinking; median request latency is 64.90 versus 120.83 seconds. Thinking median first reasoning event is 14.24 seconds and first visible answer 105.32 seconds. The latter is not TTFT. Reliable reasoning/visible token splits are unavailable throughout.

Across each selected campaign workload, median generation throughput is 27.05 tokens/s for 4B and 14.31 for 8B; these mix different output/input conditions and are not a hardware speed ranking. Total measured preflight is 0.26, 0.46, 3.56 and 4.26 seconds respectively across the four reference configurations. Median preflight is 4.32, 4.41, 8.25 and 9.62 ms. It is small compared with these request times. It includes the measured counting request; isolated tokenizer CPU time is unavailable.

The following 32K-group resource observations include loading/evaluation samples. RSS and cgroup charge are different accounting views; global GPU and host counters include other work.

| Configuration | Peak sampled RSS GiB | Maximum observed HWM GiB | Minimum host available GiB | Maximum host swap GiB | Peak CPU / GPU °C |
| --- | ---: | ---: | ---: | ---: | --- |
| Qwen3-4B | 7.78 | 7.78 | 7.60 | 1.12 | 76.75 / 74.00 |
| Qwen3-8B | 8.22 | 8.22 | 4.93 | 1.14 | 78.00 / 76.00 |
| Qwen4 off | 19.76 | 19.78 | 11.00 | 2.61 | 83.25 / 67.00 |
| Qwen4 thinking | 19.78 | 19.86 | 11.99 | 2.52 | 81.00 / 70.00 |

Global driver counters in the 32K groups reach approximately 2.98/2.99/2.96/2.97 GiB VRAM used and 10.48/12.51/6.13/6.13 GiB GTT used for 4B, 8B, Qwen4 off and thinking respectively; sampled global GPU busy peaks at 99% in each. These are shared driver counters, not independently isolated physical model allocations, and must not be added to RSS as an exclusive footprint.

The earlier 8K nonthinking Qwen4 group reaches 85.75°C CPU, above its 32K-group peak but below the existing 95°C guard. Experimental process swap peaks around 508 MiB in both Qwen4 32K groups; the cgroup reaches its existing 512 MiB swap allowance. No sampled cgroup high/max/OOM/OOM-kill event or operator resource guard is recorded. Point PSI checks are retained separately and are not continuous stall measurements.

The 32K nonthinking/thinking windows record approximately 486.1/272.7 GB global NVMe reads and 2.76/3.65 GB writes, plus substantial host paging. These shared counters cannot be assigned exclusively to inference, and zram paging is not SSD swap. They show why warm-up/run order and coexistence matter. Lower later cgroup charges do not imply lower physical model requirements. Sustained full 12288-token generation and every possible full-context workload remain unmeasured; the maximum observed generation is 8321.

Launch-to-readiness is 2.13/4.32/9.38/7.50 seconds for the continuation 32K groups, respectively. Lazy mappings prevent interpreting health readiness as complete weight-loading time. The continuation operator spans 16:27:44–23:27:22 UTC (6h59m37s). The original interrupted scope has no fabricated finish time; its whole active wall time remains unavailable. Individual completed request/trial/plan timings survive. Calendar collection spans the earlier connection outage, which is not inserted into inference timing.

Production process IDs and local-fast health are retained; Ollama has no loaded model at final inspection. Experimental ports 8084/8085 and services are stopped. The launch script, selected profile and temporary runtime file match baseline SHA-256 values. No gateway, Taro, Cloudflare, application routing or production service configuration changed. This is availability/restoration evidence, not a controlled production-latency or contention SLO experiment. [Final restoration](verification/advanced-reasoning-mini-2026-12-12/final-service-restoration.json) and [host summaries](verification/advanced-reasoning-mini-2026-12-12/continuation/host-summary.json) retain details.

## Responsibility-specific interpretation and remaining limits

- Qwen3-4B retains the lowest measured inference cost, but this gauntlet establishes only narrow foundational synthesis success and selected feasible/nonoptimal schedules. Its existing production role must be justified by the separate production contract, not these reasoning scores.
- Qwen3-8B adds foundational deduction/systems and impossible-plan detection. Larger output does not establish dependable multi-constraint planning, adaptation, or complex knowledge reconciliation. Its higher cost over 4B is not justified by a broad reasoning qualification here.
- Qwen4 without thinking demonstrates finite deduction, declared-system invariant checking, selected uncertainty decisions, evidence-linked synthesis and constructive complex planning. Those outcomes justify considering it for reviewable bounded tasks when approximately 20 GiB process RSS and longer latency fit the host. They do not justify unrestricted agent execution.
- Qwen4 thinking adds complex constraint satisfaction, more complete uncertainty/grounding decisions, advanced planning, a successful complex adaptive trajectory at 8192, and selected distributed reasoning at 24K input. The capability increment over both Qwen3 models is substantial on these specific tasks. Its extra cost is defensible for those responsibilities when deterministic validation and latency budgets permit; it is not a measured advantage for fast routing or 512-token inference.
- Additional allocation beyond 8192 does not improve the selected responsibility coverage and can generate a longer nonoptimal trajectory. Use the minimum observed successful condition as evidence for a bounded experiment, not as an automatically approved production default.
- Autonomous supervision, broad mathematics, open-ended engineering, free-text knowledge ontology discovery and production orchestration remain unsupported by these narrower observations. This gauntlet authorizes no tools; prior tool evidence remains historical under its own contracts. No autonomous authority follows from aggregate counts.

One deterministic trial per condition, one reference case per category/level and finite held-out variants limit generalization. Repeated budgets/context sizes are not independent problem populations. Passing selected cases is neither full coverage nor an Advanced Reasoning qualification. Future qualification should use a frozen corrected contract and independent held-out instances; this retrospective discovery correction is not an independent fresh qualification campaign.

## Verification and reproduction

Final automated verification passes 54 Node tests, 171 Vitest tests, typecheck, production build, Vite dev-server HTTP smoke, 32 cases / 160 reproducible fixture instances / 210 oracle stages, and case/runtime/catalog schemas. Positive/negative deterministic validators, alternative solutions, unsatisfiable/underdetermined worlds, evidence integrity, adaptive continuation, failure recovery, discovery/qualification separation and historical identity are covered. [Verification evidence](verification/advanced-reasoning-mini-2026-12-12/README.md) maps contracts to checks.

Original v1 replay passes before scorer integration. V3 replay and repeated derivation pass for all 46 artifacts, preserving 231 cases / 322 generations including the separate diagnostic, original requests/results/failures/timings and v1/v2 source hashes. Catalog generation is byte-identical when repeated with its recorded source revision and all four experimental card directories. Historical raw hash checks retain all 141 pre-campaign artifacts. Current evidence never combines historical scorers into current qualifications.

Reproduce the fixed selections, preview and fixture validation through [the campaign workflow](../../experiments/reasoning-mini/README.md). Run `node scripts/rescore-browser-ai-benchmark.mjs --reasoning --verify ARTIFACT.json` at the matching scorer revision; use the same command without `--verify` on a v1 source to derive current scoring without inference. After launcher archival and host projection, `python3 experiments/reasoning-mini/report.py` regenerates comparison, complexity, per-case operational and evidence-index outputs. The final PR remains unmerged.
