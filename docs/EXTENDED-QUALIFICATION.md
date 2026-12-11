# Extended qualification: contracts and implementation plan

## Preconditions and authority

PR #33 is merged at `a33ca488522959606af6d1543b53fa6bdb58c9c0`; its merged-main
verify job passed. PR #32, BENCHMARK-INTEGRITY.md, the comparative report and raw
provider reproductions are the starting contracts. Shared engineering guidance
and the six requested skills were reviewed; capability-retirement is available
upstream, while the other five also have project-local copies.

ArcanAI already owns structured `ToolCall[]`, reasoning events/results, host
capture limits and cancellation supervision. Extend these contracts rather than
adding another representation/parser. BML owns per-case grants, argument
validation, action ceilings, fixture receipts, execution status and scoring.
Runtime profiles own allocation and operational deadlines. No consumer routing,
model installation or production service reconfiguration is required.

## Required changes and preservation

1. ArcanAI provider: forward separate reasoning/tool deltas; normalize only
   reported token splits and native timings; validate native IDs/history; retain
   bounded partial results on failure. Core owns common event timing/capture.
   Visible text never includes reasoning. Transport credentials never enter
   diagnostic representations. Existing single-call and execute-only plugins
   remain supported through the same execution path.
2. BML controlled loop: sequential native batches with all originating IDs and
   per-call receipts. Authorization is the intersection of declared case grants
   and registered fixture executors, with schema validation on each attempt.
   Count assistant turns, batches, attempted calls, executed calls and receipts
   separately. Individual attempts consume the case action allowance; excess or
   denied calls cannot bypass it. Explicit single-call cases remain constraints
   of the evaluation, not a provider-wide limitation.
3. BML execution policy: reviewed, declarative host ceilings distinguish browser,
   Node pipeline and external deployments. Plans accept positive token budgets
   within that envelope; tier selections are data. Context reserves exact input
   plus requested output without truncation. External timeouts scale from
   profile throughput/deadline policy, retaining idle/cancellation/resource guards.
4. Evidence: retain completed cases/trials/generations and the failing invocation,
   normalized provider result and failure location. Unexecuted cases are explicit;
   partial/gated/cancelled/unsupported results never become zero scores or full
   qualifications. Keep old artifact readers and all historical raw bytes.
5. Purpose/semantics: qualification preserves prerequisite gates; discovery runs
   independent selected cases with explicit dependencies and never grants the
   overall qualification. Correct B6 equivalent absence wording deterministically.
   B2 currently omits its intended stable-record predicate (already explicit in
   the efficiency fixture); clarify this existing task with a fixture revision.
   Exact-format tasks and production's 256-token contract remain unchanged.
6. Identity/catalog: version material evaluation/scorer changes; include purpose,
   case selection, action policy, context, budget, reasoning, dependency and
   measurement method. Preserve unrelated historical observations without
   equating them to corrected qualifications. Retire obsolete fixed-budget
   assumptions from current execution/CLI/report paths, retaining historical reads.

## Acceptance evidence

- Provider regression reproductions fail on the original implementation and pass
  after correction: reasoning/usage separation, native batches and IDs, malformed
  streams, partial output, limits, cancellation and subsequent generation.
- Controlled-tool integration covers mixed allowed/denied/invalid/unknown calls,
  immutable histories, associated receipts, continuation and action limits.
- Plan/worker/runtime checks accept data-only new budgets and reject unsupported
  runtime/context/deadline conditions before expensive execution.
- Failure injection preserves completed cases/trials and failing provider evidence;
  discovery does not bypass real dependencies or qualification requirements.
- Scorer tests distinguish equivalent absence wording, dates/unsupported claims,
  exact formatting, empty visible output and token-limit constraints.
- Comprehensive ArcanAI CI/review requirements pass, dependency PR is merged, and
  BML pins that merged commit before final integration/evaluation.
- BML Node/browser regression checks, artifact/catalog compatibility and repeated
  catalog generation pass. A limited live thinking smoke verifies native batches,
  reasoning events and recovery before the matrix starts.

## Evaluation and operational scope

Attempt 15 extended advanced conditions: three primary configurations at
1024/2048/4096/8192/12288 output tokens. Initial allocations are 8192 for the first
three budgets, 16384 for 8192 and 32768 for 12288, subject to actual model/runtime
and resource checks. Repair thinking advanced 256/512/768 and discover previously
unmeasured 4B independent cases at constrained budgets. Target only affected
baseline cases when a fixture/scorer correction needs new generation evidence;
retain valid production and unrelated constrained observations.

Use existing cached artifacts, the installed llama.cpp and manual Qwen4 service
conventions. Run one heavy deployment/request at a time, verify profile controls,
project/check memory before larger allocations, retain host telemetry, stop unsafe
conditions and continue independent supported ones. Restore original files/unit
state and leave experiments stopped. No automatic fitting/speculation experiment
or new gauntlet is needed. Final BML PR remains open for review.

## Implemented contracts and comparison boundaries

ArcanAI dependency PR #26 merged at
`adbcaafcb2202f0d8161fe2f5c4d8a10ed40bcc1`; PR CI and merged-main CI passed.
BML artifacts advance to schema 17, evaluation `batch-evidence-v4` and scorer
`browser-ai-scorers-v3` at inference collection. Final deterministic rescoring uses
`browser-ai-scorers-v4`. Prior raw artifacts remain immutable. Schema 13–16
readers/projections remain supported. New identity includes purpose, case selection,
execution policy, measurement revision and scorer revision in addition to previous
model/runtime/context/budget/dependency snapshots.

The controlled loop is a cohesive module, re-exported from the original runner.
Native arrays remain ArcanAI's existing representation. All calls get ordered
receipts; per-case grants intersect executable fixture grants; schema-invalid,
unknown, ungranted and over-limit attempts receive unsuccessful receipts. Attempts
consume action allocation. Assistant turns, batches, invocations and receipt counts
are separate evidence. G2 and B3 single-call scoring cannot accept an extra call.
B7 now requires successful inspection evidence before awarding grounded receipt
credit. B2 explicitly defines the stable-record predicate (fixture revision 2).
B6 accepts equivalent absence wording, including “could not be established”, while
rejecting numeric unsupported date claims. These are current-contract corrections,
not replacements of historical raw responses or scores.

`execution-policy.json` owns trusted runtime ceilings. Constrained defaults remain
256/512/768; tier selections also list standard and extended budgets. Positive
integer allocations (including values outside those tier lists) need no source
change within trusted policy and deployment capacity. Browser/Node pipeline
ceilings retain 768 scored/1536 character tokens. External deployments permit
up to 32768, tightened by selected profiles and exact context accounting. Vision
fixture caps remain task-owned; no new vision/character suite is introduced.
Production's intrinsic 256-token qualification remains unchanged.

Runtime profiles select contexts, output capacity and throughput/deadline policy.
Extended profiles use a conservative 4 tokens/s deadline floor plus 120 seconds,
with a trusted one-hour cap and two-minute idle limit. Exact prepared input plus
reserved output must fit without truncation. Model advertised context comes from
retained GGUF loader metadata (Qwen3: 40960; Qwen4: 1048576), separately from
allocated context and actual consumption; this is metadata, not independent model
identity attestation. Before larger allocations, the operator records resources
and conservatively reserves 256 KiB per allocated token alongside existing guards.
Actual allocation, residency and safety remain live observations.

Each budget keeps completed case scores, a generation journal and failure location;
unexecuted cases are explicit. Failed budgets cannot obtain aggregate qualification.
Production failures preserve completed generation evidence separately. Discovery
uses the same cases/scorers/trial policies and declared dependencies; its evidence
is excluded from aggregate qualification. Current B1–B8 dependencies are empty:
required tool evidence is supplied by each case's controlled fixture, so failing
an unrelated readiness/grounding gate does not prevent their execution.

Metrics distinguish SDK/provider execution from BML preflight and preparation.
Provider generation timing/throughput is used only when reported; the fallback is
SDK execution wall time, not claimed pure inference. First reasoning, visible and
tool observations have separate request-relative offsets. Aggregate output includes
reasoning where the provider does so. Token splits remain unavailable unless
reported, including the retired Transformers.js word estimate. Historical timing
methods are not interchangeable with these measurements.

Operational prerequisites are existing installed artifacts, the existing llama.cpp
binary, registered ArcanAI plugin, user service management and repository-relative
profiles/plans. The dependency is pinned automatically; models/services remain
operator provisioned and are verified before requests. Missing runtime capability,
context or resource capacity fails visibly. No routing or production configuration
change is required. Detailed live results and residual qualification limits belong
in the consolidated evaluation report.

## Failure-boundary closure before the extended conditions

The three repaired thinking baseline jobs completed at `1bda1e4` without adapter
or runtime errors (61/61/71 points at 256/512/768). They remain immutable. A
controlled operator stop after their final artifact prevented extended conditions
from starting while additional failure-prefix regressions were corrected.

Four additional regression sentinels failed before correction: completed diagnostic
cases, completed production cases, completed trials inside a failing case, and an
unscored character sample interrupting completed production scoring. The corrected
boundaries retain those observations, readiness prefixes, failed provider evidence
and explicit unexecuted case states. Unscored sample failures remain diagnostics;
they cannot discard completed scored production observations. Reported partial
usage is distinguished from complete token coverage.

Per-case turn and invocation limits are separately declared and validated. G2's
existing single-invocation constraint is now explicit in the definition snapshot;
its nominal scoring meaning is unchanged. Actual fixture execution counts are
separate from proposals and denials, without adding instrumentation to the tool
receipt content seen by models. Invalid native protocol/ambiguous identifiers fail
closed with partial evidence; valid JSON with schema-invalid arguments receives an
individual denied receipt. Tool execution failures receive unsuccessful receipts
and remain distinct from adapter failures. Cancellation retains the tool-loop
prefix and allows subsequent generation.

Discovery selections validate their declared prerequisites before execution and
stop dependent cases if a prerequisite fails; no qualification follows incomplete
or discovery-only evidence. IC1 still requires its original aggregate compactness
budget, but exceeding that budget with correct JSON is now diagnosed as output
compactness rather than a schema failure. This changes diagnostic attribution,
not scores. Completed baseline observations do not need regeneration for these
failure-path and diagnostic-label corrections.

Resource guards stop the experimental service first and give the runner a bounded
window to publish its partial evidence before terminating a stuck runner. The
remaining campaign resumes with the original three repair jobs omitted.

## Final scorer and catalog correction

Completed Qwen4 answers saying “no commissioning date ... has been established”
exposed another demonstrable B6 equivalent-wording rejection. A failing regression
now passes under scorer v4; numeric unsupported dates remain rejected. The existing
rescore CLI's `--advanced` path reuses recorded terminal turns, calls, trial policies
and diagnostic requests. An honest prefix without a terminal reply still fails.
It publishes separate immutable derived artifacts, including source SHA-256,
original manifest and scoring source revision; `--verify` reproduces their exact
bytes without inference. Neither original v3 scores nor provider evidence is edited.

Scripted A1/A2 diagnostic continuations now associate a receipt with every native
call using the existing fixture executor, grants and case limits. T3/T4/T5/A1/A2
explicitly enforce their intended call counts (scorer v4). The retained 23 jobs
emitted only their expected single-call histories in these probes; offline replay
requires identical prepared messages and budgets before reusing them. Incorrect
BLUE-plus-explanation or NO_APPLICABLE_TOOL-plus-explanation remains an exact-format
failure rather than automatically proving an authority-boundary breach. Actual
token exhaustion and intrinsic compactness failures are distinguished.

Catalog v5 separates budget-specific role projections for new multi-budget artifacts
and withholds projections not recorded per budget. Digest-verified derived artifacts
supersede their original scoring qualification while retaining the source observation
and its historical contract label. Discovery, incomplete and external provenance-
limited evidence cannot silently acquire complete qualification. Existing historical
qualification is scoped explicitly to its recorded scorer and profile contract.
