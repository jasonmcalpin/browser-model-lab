# Engineering evaluation laboratory

BML evaluates controlled engineering work, including actual project evolution.
It is not a production coding agent. ArcanAI owns inference, protocols, token
accounting and cancellation. BML owns scenarios, controlled workspace tools,
acceptance checks and immutable evidence. Engineering-guidelines remains the
source of guidance; recorded revisions and digests freeze experimental inputs.

## Architecture and requirements review

Existing Test Cards, variant selection, plans, the native batch-aware tool loop,
ArcanAI runtime client, durable generation journal, catalog and dashboard are
reused. Missing execution capabilities were persistent bounded project state,
contained execution of untrusted code, finite project acceptance checks and
stage/guidance evidence. These are one Node-only engineering driver injected
through the existing collection executor. Browser inference and older evaluation
contracts remain separate and unchanged. No provider integration or shell agent
was added.

Acceptance requires actual state continuity, oracle isolation, bounded operations,
authoring without source registration, immutable guidance, preserved failed
trajectories, separate functional/architectural/execution dimensions, unavailable
measurements retained as null, and reproducible evidence projections. Failures in
one trajectory must not erase completed cases. Discovery grants no qualification. Call checks are cooperative-process observations,
not authenticated function-return evidence. Engineering qualification is explicitly
unsupported under this execution model; see the result-integrity contract below.

## Definitions and workflow

- `test-cards/builtin/engineering/ENG-evolution.json`: one authoritative nine-stage
  scenario plus explicit initial-project/stage-selection variants. Full embedded
  and external-definition baselines have equivalent observable reminder behavior.
- `ENG-comprehension.json`: existing structured-field scoring for source ownership.
- `gauntlets/collections/engineering-*.json`: reusable discovery collections.
- `gauntlets/engineering/policy.json`: trusted execution limits and finite tool
  definitions. Cards cannot raise these ceilings or embed executable evaluators.
- `schemas/engineering/`: strict scenario and guidance contracts.
- `experiments/engineering-lab/guidance/`: none versus pinned architecture-review
  and refactoring skills, in recorded order and system placement. Other immutable
  skill sets, revisions and user/workspace placements use the same schema.
- `plans/engineering-mini-*.json`: four frozen reference conditions, 8192 output
  tokens per assistant request, 32768 allocated context, thinking disabled. The
  budget is a ceiling, not an invitation to verbosity.

Use existing commands (prefix with `pnpm`):

```sh
benchmark:tests list --folder test-cards/builtin
benchmark:plan --plan plans/engineering-mini-qwen3-8b-none.json --dry-run
benchmark:engineering:freeze --write --guidelines /path/to/authorized/guidelines
benchmark:engineering:freeze --check
benchmark:plan --plan plans/engineering-mini-qwen3-8b-none.json
benchmark:engineering:replay --artifact docs/benchmarks/runs/RECORDED.json
node scripts/engineering-workspaces.mjs --recover
node experiments/engineering-lab/report.mjs
node experiments/engineering-lab/report.mjs --check
```

Freeze once, commit the manifest before inference, and never overwrite it after
observing outcomes. Missing or changed frozen source/data refuses execution.
Model/runtime provenance remains declared/observed/verified as recorded by the
existing runtime adapter; successful inference does not independently prove GGUF
identity. Exact prepared-input plus reserved output must fit observed allocation.
No input truncation is permitted.

To author another scenario, copy a card, change identity/revision and project
files, define an ordered list of stages with requirements, visible checks and
hidden checks, and explicitly select it with a plan. Supported finite checks are
ESM export calls, file existence/absence, required/forbidden literal content,
unchanged executable files, and human-review markers. Call checks compare JSON
values or require a thrown call; import/syntax/missing-export failures do not earn
expected-error credit. Overlay probes establish extensibility and replaceability
without editing the actual trajectory. Oracle values never enter the model prompt
or code sandbox. Reference snapshots are independent acceptance fixtures and
explicit initial variants, never repairs applied to live failed projects.

## Isolation and prerequisites

Operator-configured prerequisites: Linux, `/usr/bin/node`, `/usr/lib64`, bubblewrap
with user-namespace disabling, user systemd and writable delegated cgroup v2
controllers. Missing prerequisites fail explicitly; there is no unsafe fallback.
The representative Mini boundary is bubblewrap 0.12.0 with user/mount/PID/network/
IPC/UTS isolation, dropped capabilities and disabled nested user namespaces.
Only the project, protocol wrapper, Node binary and system runtime libraries are
read-only mounted. `/home`, credentials, host sockets, oracle files and network
interfaces are absent. `/tmp` is an 8 MiB private tmpfs. Root and workspace are
read-only during execution. Host-controlled file tools alone modify project data.

Each invocation runs in a transient user service. Before releasing stdin that
allows generated code to load, the parent verifies actual kernel ceilings:
512 MiB memory, no swap, 32 tasks and one CPU quota. A 12-second runtime ceiling,
output bound, supervisor deadline and cancellation trigger termination requests.
Cleanup succeeds only after affirmative unit/cgroup verification; unavailable or
failed termination retains the execution gate as described below.
Workspace ceilings bound files, directories, depth, bytes and tool operations.
Paths reject traversal, symlinks, hardlinks and special nodes. No arbitrary shell,
network tool, package installation or evaluator access is exposed.

This is an OS containment boundary, not a claim against kernel vulnerabilities.
The runner supports small Node ESM function projects, not arbitrary repositories,
compilers or dependencies. Browser authoring can inspect/import/export cards;
execution requires the Node CLI. The dashboard exposes trajectory stages,
dimensions, guidance, changes and costs from the same catalog. A dedicated visual
stage editor and arbitrary project-language execution remain unsupported.

## State, evidence and efficiency

Each stage operates on the preceding actual workspace. Its prompt includes prior
requirements/status, but conversations start afresh per stage: models inspect
persistent files using explicit tools. Guidance is supplied repeatedly according
to placement. Native tool batches retain individual grants, schemas and ceilings.
Hidden acceptance checks are never mutable or mounted; visible checks are
intentionally available through `workspace_verify`. Terminal completion and at
least one visible verification are separate execution criteria.

Before/after snapshots include directory state and digests; patches, tool receipts,
provider generations, guidance contents/digests, timings and cleanup are retained
in existing schema-20 test-collection artifacts/journals. Earlier schema-19
collections remain unchanged. Abrupt crashes leave private leases: recovery saves
and fsyncs snapshots as journal events before removal, refuses active execution,
and never removes unleased or active-owner directories. Normal completion removes
workspaces and units. Replay uses recorded definitions, snapshots and policy,
without inference or repairing trajectories.

The catalog is a generated projection, not a second authority. The report uses
WP5 execution-consistency summaries per identical fixture/condition. Successive
stages are correlated; they are not independent statistical samples. One domain
and tiny paired conditions justify no population intervals or guidance causality.

Provider input/generated/reasoning token counts remain separate from exact
prepared-input counts and byte inspection measures. File reads, repeated reads,
bytes, receipts, tool counts, changes, acceptance/stage wall times and request
latency are recorded. Standalone guidance/inspection token costs, general code
duplication, changed-line complexity and sandbox peak memory are unavailable.
Host telemetry retains process/cgroup/global distinctions. No inference that fewer
files, bytes, lines or tokens automatically means better architecture is made.

## Verification and limitations

Run `pnpm test:engineering-isolation` on the supported Linux host, followed by
`pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm tests:check` and catalog/report
reproduction. Default cross-platform tests skip live namespace checks; this is
not evidence of containment on an untested platform. Positive/negative checks
cover real filesystem/network/environment confinement, path/link rejection,
resource limits, cancellation and subsequent execution, active/dead-owner
recovery, ideal stage acceptance, actual state continuity, failed prerequisites,
oracle-free prompts and native batch grants. Historical evidence is not rewritten.

The reference campaign establishes laboratory behavior and narrow engineering
outcomes. Functional checks, architecture invariants and execution discipline
are independent. Human review remains necessary for broader design quality,
maintainability, security and production readiness. No autonomous authority,
production routing or WP8 implementation follows from a passing observation.

## Recorded continuations and diagnostic campaigns

The original reference campaign is preserved at commit `64399b3` and
`reference-manifest.json`. Reproduce that historical execution from that commit.
The diagnostic source is preserved by `verified-manifest.json` at `12e66c6`. Current release plans select `failure-semantics-release-manifest.json`; the freeze
command derives the common filename from the selected plans and refuses to
replace an existing manifest. Associated diagnostic campaigns are explicit data
references in `campaign.json`, with distinct plan identities and purposes. They
are not additions silently counted as original reference observations.

An engineering scenario may supply bounded `priorStages` and a declared `origin`
for a recorded continuation. Its initial files must hash to the declared workspace
digest before inference. The driver records that comparison; it does not claim to
independently authenticate the referenced source artifact. Separate verification
compares the saved source state, stage ledger, guidance and initial canonical
request. No ideal implementation is substituted. Continued stages remain
correlated with their source trajectory, not independent project samples.

The reference Qwen4 selected-skills trajectory encountered a 120-second idle
boundary during prompt processing. Its 3923-token prepared request fit the 32K
context; the runtime subsequently generated successfully. The dedicated
`runtime-qwen4-prefill-ctx32768.json` keeps model/deployment/sampling unchanged,
records a conservative 10 input tokens/second allowance, and permits 900 seconds
of idle time within the existing one-hour total policy ceiling. Cancellation and
host guards remain active. This is a separately identified operational condition,
not a silent baseline timeout increase.

The diagnostic campaign selects an actual-state retirement continuation and a
new two-stage labels project on each model. The labels project is authored entirely
as another Test Card using existing primitives and tools. Stage-specific public
checks expose a known regression and missing feature before repair. An unscored
trace projection reports whether verification failed before a write attempt and
later passed after a write; it does not grant qualification or replace hidden
functional acceptance.

The reference notification scenarios intentionally expose only a baseline public
smoke check. Their prior-stage completion status supplies coarse acceptance
feedback, including hidden-check effects; hidden definitions and expected values
remain inaccessible to the model. These feedback conditions constrain conclusions
about verification strategy. The diagnostic's richer public feedback is a different
condition, not a replacement score for the reference campaign.

Post-campaign corrections separate fully completed failures from partial runs,
retain explicit failure causes/locations and unexecuted stages, and preserve
publication failures. Replay v2 compares only originally measured checks and
verifies the recorded initial/final state chain. Derived failure normalization is
labeled separately from retained raw classifications. Failed-request preparation,
input accounting and latency are projected when retained evidence supplies them;
missing usage is not inferred. Complete-request usage and failed-request evidence
remain distinguishable. A draft comprehension rationale was corrected without
changing its model-visible prompt or scoring; raw definitions retain their original
digests and snapshots.

The final presentation-only variant/guidance changes have their own release snapshot. They were verified through browser and consumer checks; model observations retain the earlier execution revisions. No model scores were redefined by this UI change.


## Review correction: result integrity and threat model

The operating-system sandbox treats project code as hostile for host containment.
Acceptance has a different, narrower trust model: the project must cooperate with
the function-call protocol. The wrapper and imported JavaScript share one Node
process. Submitted code can affect globals, process termination and stdout.
Therefore a syntactically valid report is **not authenticated evidence of a
function return or application exception**. Expected values, hidden checks,
comparison and scoring remain host-owned and inaccessible in the sandbox, but
that does not authenticate the reported value. Host-side file/digest checks retain
their separate authority.

The current `engineering-call-observation-v3` records `cooperative-module`,
`untrusted-process-report` and `adversarialReturnProvenance: not-established`.
Passing/failing calls are labeled cooperative observations. This is useful for
ordinary implementation experiments; it cannot establish correctness against a
subject intentionally manipulating the result protocol. Qualification requests
containing engineering scenarios are rejected before inference. Discovery never
authorizes deployment or autonomous execution.

The runner captures its ordinary output/serialization functions, guards ordinary
`process.exit` and detects selected wrapper mutations. The host strictly validates
one canonical, schema-shaped result record. Duplicate, malformed, ambiguous or
detected-interference records are unmeasured (`result-integrity-unavailable`), not
zero scores or successful expected exceptions. Nonzero/resource-limited runs
remain unmeasured. Only reported call-phase exceptions can satisfy an expected
application-exception check; load/contract/serialization failures cannot.

These defenses reject common counterfeits and accidental interference; they are
not a JavaScript security compartment. A negative OS test deliberately fabricates
a complete valid report and terminates through `process.reallyExit`. The host can
observe the claimed value but cannot establish that it was returned. The test
asserts this unverified provenance explicitly. A different marker, random secret
or file descriptor in the same process would not repair that boundary. Complete
adversarial return provenance needs a separately reviewed restricted execution
model/runtime; it is not claimed or implemented here.

## Review correction: affirmative cleanup and recovery

Cleanup records distinguish `confirmed-terminated`, `confirmed-absent`,
`failed-termination` and `unknown`. A stop error is retained separately, even when
a later affirmative query establishes absence. State validation requires recognized
systemd load/active/substate fields, zero MainPID and an empty/absent recorded
cgroup. Empty output, unrecognized states, unavailable queries and populated or
uninspectable cgroups never establish cleanup. An unsettled launch cannot be
cleared merely because a unit is not yet visible.

A private, fsynced lease is published before launch. It retains the unit, owner
PID/start identity, runner/workspace paths, observed cgroup and cleanup evidence.
The fixed per-user lease directory prevents concurrent controlled executions.
Uncertain cleanup retains that lease and runner resources, propagates a fatal
resource failure, preserves completed acceptance observations and blocks subsequent
engineering tools/isolated execution. Abort and output/deadline failures still
require affirmative cleanup. Successful results include that cleanup record;
cancellation errors retain it where the caller's error object permits attachment.

Use the existing recovery command:

```sh
node scripts/engineering-workspaces.mjs --recover
```

It first recovers the isolation lease, then abandoned workspaces. It refuses a
live running owner; an explicit cleanup-uncertain lease or dead owner can be
reconciled. A separate recovery gate serializes operators independently of the
launch lease lifetime. Recovery records are fsynced into the existing benchmark
run directory before the execution gate is released. Failed/unknown termination
leaves the lease and evidence in place. An unavailable state query is a blocker,
not permission to delete resources or start another experiment.

A crash during recovery can leave the separate `-recovering` directory and a possibly incomplete
owner record. Automatic stale-lock removal is intentionally unsupported: inspect
recorded PID/start identity, unit/cgroup state and retained evidence before an
operator clears it. An incomplete/malformed lease likewise requires operator
reconciliation. Do not delete either gate to bypass unavailable cleanup evidence.
These are fail-closed prerequisites, not new production resource orchestration.

The original reference, diagnostic and release manifests remain unchanged. The
intermediate review manifest and final `review-final-manifest.json` separately
record correction source. Saved-state replay v3 produces new verification files,
not replacement model observations or scores. Reproducing an old pass under the
corrected runner establishes the same cooperative observation; it cannot prove
that the old process reported honestly or that old cleanup was affirmed. See the
[review verification](benchmarks/verification/engineering-lab-review-2026-12-15/README.md).


New collection artifacts also record the integrity contract in effective settings,
which participate in existing catalog identity. Corrected future observations
cannot silently pool with historical process reports. The Node collection entry
checks the cleanup gate before candidate selection/model initialization, in
addition to per-tool and per-sandbox checks.


## Failure-semantics audit

The authoring audit follows engineering-guidelines `785536ac8eca3bc79b1a0a6e002fdeb89e9ef6f6`
and its failure-semantics skill. Original model guidance remains pinned to the
original experimental revision; it was not silently updated. Contract v3 retains
the cooperative-process trust limit and adds `failureSemantics: measured-predicates-only`.
The existing settings-based catalog identity separates future v3 evidence from
historical reports. No model prompts, test definitions, expected values, budgets,
scoring thresholds or authorization grants changed.

A negative predicate result requires a completed observation: a missing required
file, a measured content/baseline mismatch or a cooperative return/contract/call
report contradicting the required behavior. Required entry-file absence is
checked from a successful host snapshot before execution. A load or serialization
failure alone cannot establish a functional answer and remains unmeasured.
Expected application exceptions still require reported call-phase exceptions;
load/contract/serialization errors never satisfy that expectation.

Unexpected evaluator exceptions, filesystem failures, invalid or incomplete
predicate definitions, missing baselines and unknown failures yield `passed: null`.
There is no catch-all negative default. A typed workspace invariant observation
retains its rule/path and its own workspace scope; it does not assert that an
unmeasured, unrelated functional predicate failed. This keeps observed invariant
violations distinct from evaluator, infrastructure and unknown failures.

Failure diagnostics preserve original name, message, code, declared classification,
reported retryability, stack, cause/aggregate details and authorized evidence
separately from normalization. Limits are explicit: four cause levels, 32 distinct
records, eight aggregate members, bounded strings and 8 KiB encoded evidence.
Unavailable/truncated diagnostics are labeled, not replaced with successful or
empty results. These are local acceptance diagnostics, not a new error framework.

Completed predicates survive cancellation or probe-disposal failures. Original and
secondary errors stay separate; later stage/final snapshot or workspace disposal
failures do not replace the original execution failure. Unavailable snapshots are
null, workspace cleanup is not reported successful when disposal failed, and
trajectory completion remains partial/unmeasured. Valid per-check observations
remain inspectable. Unexecuted checks/variants and incomplete qualification ratios
are null, with insufficient coverage rather than a negative model qualification.

Visible verification retains bounded operational diagnostics in the existing
private tool evidence. Model receipts retain their public result contract and do
not receive private stack/cause diagnostics or oracle answers. New Node collection
entry and sandbox cleanup gates remain unchanged and fail closed as previously
verified. There are no automatic retries, fallback providers or new tools.

See the [separate failure-semantics audit and targeted saved-state replay](benchmarks/verification/engineering-failure-semantics-2026-12-15/README.md).
Historical raw artifacts, scores, catalog profiles and manifests remain unchanged.
Replay differences are verification observations under v3, not replacement scores.


At the collection boundary, any unexecuted, cancelled or otherwise unmeasured case
makes completion partial rather than “completed with failed cases.” Qualification
coverage also requires measured required ratios. A successful case followed by
cancellation retains the success and a null unexecuted case; neither becomes a
model failure. The release freeze records this consumer correction separately.

## Verifying historical releases from a later development head

The execution guard (`scripts/engineering-campaign.mjs --check`) checks the current
working tree and remains strict. A later dependency or runtime change must not
make an old campaign executable under different source inputs.

To audit the preserved release from a later head, use:

```sh
node scripts/verify-frozen-engineering-history.mjs --manifest experiments/engineering-lab/failure-semantics-release-manifest.json
```

This checks frozen file hashes, model/test inventory membership and published test
identities against the manifest's immutable `implementationRevision`. It reads an
owned temporary Git archive, uses that snapshot's inventories and publication lock,
and removes the snapshot on success or failure. It does not run historical code,
install the historical SDK, generate model output, rescore artifacts or rewrite a
manifest. Missing source history fails visibly; CI fetches full history explicitly.

CI audits the historical release this way, checks each supplemental campaign's
freeze against the current tree, and separately reproduces evidence projections.
The strict guard used for actual campaign execution is unchanged.
