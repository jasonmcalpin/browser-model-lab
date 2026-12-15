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
one trajectory must not erase completed cases. Discovery grants no qualification.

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
Only the project, trusted wrapper, Node binary and system runtime libraries are
read-only mounted. `/home`, credentials, host sockets, oracle files and network
interfaces are absent. `/tmp` is an 8 MiB private tmpfs. Root and workspace are
read-only during execution. Host-controlled file tools alone modify project data.

Each invocation runs in a transient user service. Before releasing stdin that
allows generated code to load, the parent verifies actual kernel ceilings:
512 MiB memory, no swap, 32 tasks and one CPU quota. A 12-second runtime ceiling,
output bound, supervisor deadline and cancellation stop the entire cgroup.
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
