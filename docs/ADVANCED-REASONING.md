# Advanced Reasoning Gauntlet

## Destination and preservation contract

PR34 merged at `0f2dfdd963ec9803f4d2003d8efe977c4285ec61`; PR verification and
merged-main verify job 150527503605 passed. The earlier receipt/configuration and
extended qualification contracts remain authoritative for their existing suites.

This additive gauntlet measures eight independent categories at four difficulty
levels. It shares BML's canonical runtime clients, execution policies, plan runner,
exclusive raw artifact publication and capability catalog. ArcanAI remains the
only provider/protocol implementation. No production inventory/routing changes or
new model installations are needed. No new ArcanAI dependency is anticipated.

The structural pressure is concrete: CLI/plan case selection currently assumes
B1–B8 and the existing candidate result requires production/advanced-specific
fields. A reasoning result must not masquerade as a historical advanced score.
Extend suite selection and artifact dispatch at existing boundaries; give the new
gauntlet cohesive fixture/generator/validator ownership. Preserve legacy readers,
manifest identities, scoring and runtime behavior. No arbitrary fixture code or
expression language is permitted.

## Data and algorithms

`gauntlets/advanced-reasoning` owns definition, difficulty, reference cases,
variants, qualification coverage and answer contracts. Reviewed finite algorithms
own logical model enumeration, scheduling/resource feasibility, graph/dependency
validation, supported knowledge changes, revision/authority reconciliation,
adaptive-state consistency, architectural invariant checking and distributed-record
reasoning. Fixtures contain constraints and scenario content, never executable
callbacks. Every generator records revision, seed, partition and parameters.

Each category has four reference cases with measurable progression. Development
variants and held-out variants use distinct recorded seeds and identifiers; the
reference campaign selects held-out cases before any model scores are inspected.
Alternative feasible schedules and topological plans receive credit. Feasibility
and optimality are separate components. Underdetermined/infeasible conditions have
explicit expected classifications. Concise evidence IDs are requested; private
chain-of-thought is never a scoring requirement.

## Qualification and evidence

Case discovery has no unrelated category gates. Declared real prerequisites must
be present. Qualification requires the definition's complete coverage, partition,
thresholds and critical-failure policy; discovery or partial coverage never grants
an overall reasoning qualification. Dimensions include case/category/difficulty,
variant/seed, actual prepared input, context, output allocation, reasoning mode and
runtime/dependency/scorer revisions. Unexecuted conditions are not zero scores.

Keep each completed trial and each adaptive generation when later execution fails.
Record solution validity separately from token exhaustion, context/resource,
adapter, harness, tool and cancellation failures. Repeated scoring and catalog
materialization operate only on authoritative retained inputs and responses.

## Reference campaign design (before observing scores)

1. All four Mini configurations: all categories at Levels 1–2 with common 1024
   output allocation. A selected 512-token condition measures constrained behavior.
2. All four: all categories at Levels 3–4 with 4096 output where safe. Qwen3-8B
   and both Qwen4 modes additionally run these levels at 8192 and 12288.
3. Selected long-context cases separate retrieval from cross-record reasoning at
   approximately 4K/8K/16K/24K actual input, reserving output within context.
   Avoid multiplying every category by every context/budget.
4. Adaptive cases at all four levels retain original decisions, successive changes
   and invariant checks. Additional investigations are diagnostic, labeled apart
   from this declared reference campaign.

The campaign must be materialized as plans before its first scored model call.
Heavy configurations run sequentially through the existing Mini operator, preserving
its service restoration and guards. Dense inputs require fresh memory/KV/deadline
checks; allocation success from PR34 is not dense-input verification.

## Acceptance and operational prerequisites

Verified prerequisite: merged PR34 and green CI. Existing installed GGUF artifacts,
llama.cpp, user-service management and model-specific profiles are operator-owned;
missing capacity fails visibly. Dependency installation is pinned/reproducible.
No new credentials, environment flags or external provisioning are required.

Before live evaluation, verify fixture schema/coverage, deterministic generation,
independent solvability/classification, positive and deliberately invalid answers
for every validator, alternative valid solutions, evidence references, adaptive
invariants, exact context accounting, budgets, partial failures and qualification
separation. Run comprehensive tests/typecheck/build at the integration boundary.
Then verify limited live integration before the reference campaign. Preserve all
historical raw hashes, regenerate summaries/catalog twice and compare bytes.
Report real observations, unmeasured conditions, resource limitations and service
restoration. Final PR remains unmerged.

## Implemented selection and evidence contracts

Use `pnpm benchmark:plan -- --list` to discover suites and resources, and
`--validate-fixtures` to validate all 32 cases / 160 partitioned instances with
independently checked witnesses. `--plan ... --dry-run` previews selected cases,
variants, nominal input targets, deployment context, budgets and known blocking
conditions without a model load. Node is the initial executable host; browser
reasoning execution is explicitly unsupported. Existing browser gauntlets remain
available under their own contracts. Ordinary Node pipelines can run non-long-
context selections within their original runtime ceilings; exact long-context
targets require the inspected external tokenizer capability.

`reasoning` is the plan/CLI selector; stable gauntlet identity is
`advanced-reasoning`, revision `reasoning-v1`, scorer `reasoning-scorers-v1`,
generator `reasoning-generators-v1`, artifact schema 18. Existing suites retain
schema 13–17 identities and scoring. The new artifact has no invented production,
G1 or B1–B8 scores. Catalog v7 reads active scorers by gauntlet and distinguishes
selection, purpose, context, budgets, dependencies and schema-18 operational
capacity/timeouts/declared hardware in profile identity. Existing historical
identities retain their original construction; hardware remains declared metadata.
The existing catalog schema documents these versioned projections.

Fixtures include necessary/sufficient and underdetermined deductions; alternative
resource schedules and infeasible dependency cycles; revision-preserving knowledge
proposals with multi-step grounded derivations and blocked unsupported rules;
competing authoritative observations, interpretations and unknown conclusions;
parallel dependency plans; committed-state adaptive trajectories; ownership,
interface/recovery/capacity design checks; and distributed current-revision path
reasoning with independent anchor retrieval and obsolete attractive shortcuts.
Level/size characteristics are recorded rather than equated with output length.

Critical policies are case-owned. Unknown evidence, invented claims, unjustified
certainty, contradictory feasibility or mandatory invariant violations cannot be
hidden by unrelated correct components. Empty partial plans earn no credit.
Feasible nonoptimal solutions keep feasibility credit and are labeled distinctly.
Malformed structured answers are distinguished from incorrect reasoning. Each
adaptive stage is scored; case success requires all stages to pass. Explicit
committed environment facts remain authoritative after an invalid prior proposal,
so later correction is measurable without inventing impossible state.

Long-context materialization records a reproducible fixture-instance ID, seed and
actual distractor count. Exact prepared-input calibration targets an eight-percent
band (or 128 tokens for small targets) without dropping required material. Retained
input counts, calibration overhead, allocated context and output reservation are
separate measurements. Inputs plus output are validated before inference. Actual
semantic accuracy at large context requires live evidence, not allocation alone.

See [the fixed Mini campaign](../experiments/reasoning-mini/README.md) for the
44-job / 228-case reference selection and diagnostic separation. Future changes to
material task/scorer/generator meaning require new revisions; historical fixtures
and raw artifacts are never relabeled or rewritten.


Fixed reference inputs are materialized declarative data in
`gauntlets/advanced-reasoning/reference-fixtures.json`; reference selection reads
those immutable revisioned snapshots. Development, held-out, alternate and
diagnostic variants use the reviewed finite generators and recorded seeds. A
long-context instance additionally identifies its materialized distractor count.
Output allocation is per generation, following existing BML semantics; adaptive
cases may consume multiple allocations. Their case score is the mean stage score,
any critical stage zeroes the case, and successful trials require every stage to
pass. Total trajectory consumption and all constituent requests remain visible.


## Live integration publication correction

The first diagnostic run retained its append-only journal under a filename without
the intended `.jsonl` suffix. The existing `uniqueArtifactPath` helper preserves
the supplied basename; it does not append an extension. The caller now supplies
`.jsonl` explicitly. The original journal and artifact pointer remain unchanged.
This is a publication naming correction, not a task, scorer or generator change.
A pre-inference unsupported-budget check verifies the corrected durable failure
journal path before reference execution.


## Input-aware operational deadline amendment

The live Qwen4 diagnostic measured 39.58–49.62 uncached prompt tokens/s. At that
rate, 24K prepared input can take 8–10 minutes before generation, beyond the initial
five-minute idle allowance. Before any 32K allocation group, the runtime boundary
was extended with optional `minimumInputTokensPerSecond` capacity and one shared
deadline algorithm used by preview and execution. Profiles without that field
retain the prior output-only deadline exactly.

The 32K profiles now reserve input at 30 tokens/s, output at 4 tokens/s and 120
seconds overhead; idle is bounded to 20 minutes and total remains within the
trusted one-hour ceiling. For 24576 input and 2048 output this reserves 1451.2
seconds; a 24576/12288 condition explicitly exceeds the ceiling and is unsupported.
Effective per-request deadlines are retained alongside measured timings. These
are execution allowances, not invented timing measurements. Configuration IDs
change to `-input-aware`; native model settings, contexts, output allocations,
fixtures, generators and scorers do not change. Completed observations remain
valid under their recorded conditions. The amendment's evidence and source-tree
comparison are retained with the campaign verification records.

The runtime schema now also declares the already-supported capacity fields,
including the new optional input floor. The reusable ArcanAI provider protocol and
normalization are unchanged; BML still consumes its exact prepared-input count.


Per-case journal lifecycle timestamps were added before the advanced/context groups
to align cases with the existing host sampler. This is evidence instrumentation,
not prompt/scoring behavior. Earlier foundational journals retain their original
shape; their resources are reported at deployment-group granularity rather than
inventing precise per-case peaks. Timestamped cases can be correlated with sampled
RSS, cgroup memory, available host memory, paging, temperatures and global GPU
counters. Shared counters still include production traffic.

## Structured proposal correction: scorer v2

The first campaign exposed a discrepancy between reasoning-outcome scoring and
answer selection. A complete, optimal schedule in one JSON block received zero
because explanatory text followed the block. The deterministic constraint checker
accepted the same proposal in isolation. No case intentionally tests JSON-only
formatting as a reasoning capability; structured output is the means of checking
the proposed solution. Its existing tolerance for a complete object in an
unclosed Markdown fence is retained rather than turning a wrapper defect into
an incorrect reasoning outcome.

`reasoning-scorers-v2` selects one complete visible JSON object: bare, in one
JSON fence, or embedded unambiguously in prose. It records the selection,
wrapper completeness and strict JSON adherence separately in `answerFormat`. It rejects multiple
proposals, incomplete JSON objects, arrays and invalid JSON; it never repairs
content or selects a convenient answer from competing objects. Every accepted
proposal still passes the unchanged domain validators, evidence rules, critical
failure policies and thresholds. Surrounding prose is not semantically scored;
contradictions or claims occurring only in that prose are unmeasured. This is a
structured-proposal assessment, not validation of every statement in a response.
Reasoning telemetry or raw output without a visible answer cannot receive credit.

The original reference campaign remains captured under scorer v1, with its
fixtures, requests, budgets and responses unchanged. The correction is implemented
and verified separately, then applied to retained evidence through the existing
rescore command without inference:

```sh
node scripts/rescore-browser-ai-benchmark.mjs --reasoning ORIGINAL.json
node scripts/rescore-browser-ai-benchmark.mjs --reasoning --verify DERIVED.json
```

Derived artifacts name their scorer, scoring-source revision, source SHA-256,
original manifest and changed scores. Repeating derivation verifies identical
bytes instead of overwriting a result. Verification checks the original digest
and manifest as well as scoring/qualification replay. Per-request results,
invocations, token usage, timings and failures survive; incomplete trials do not
become aggregate scores. Source artifacts remain immutable, and the catalog
marks them historical/superseded without discarding their observations. Discovery
remains unqualified. The generator, task revision and model-facing prompts do not
change. Adaptive proposal tracking and scoring replay use the same visible-answer
selector so their interpretations agree.
Trajectory aggregation is shared across execution, replay and derived scoring;
its mean-stage credit, all-stage pass rule and critical-failure precedence are
unchanged. This behavior-preserving extraction is separate from the intentional
answer-selection correction.

## Set-notation correction: scorer v3

Final retained-response verification exposed a remaining selector defect in v2:
`T1≻{T2,T3}` in explanatory prose was counted as another JSON proposal. The
response actually contained one complete JSON proposal. A positive regression
fails against v2 and passes under `reasoning-scorers-v3`.

V3 counts complete JSON objects as proposals, ignoring balanced non-JSON set
notation in surrounding prose. Multiple JSON proposals remain ambiguous and are
rejected; malformed JSON-shaped or incomplete proposals remain invalid. No JSON
repair, domain validation, evidence policy, threshold, fixture, prompt, budget or
inference measurement changes. Surrounding prose remains semantically unmeasured.

Both v1 capture and v2 derived artifacts are preserved exactly. V3 derives from
the original v1 evidence through the same existing rescore command, retaining its
source digest and original manifest. Current replay uses v3; reproduce historical
v2 with its recorded scoring-source revision. This is offline correction, not
another model evaluation. Catalog and reports keep inactive scorers historical.
