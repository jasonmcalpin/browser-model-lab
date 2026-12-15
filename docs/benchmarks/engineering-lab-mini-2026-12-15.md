# WP7 engineering laboratory on the Mini

The reference campaign tests controlled engineering work on a small ESM
notification library. It measures named functional and architectural properties,
execution discipline and observed costs. It does not qualify a production coding
agent or establish general software-engineering ability.

## Frozen design and ownership

Implementation commit `36f110e`, frozen campaign publication `64399b3`.
ArcanAI dependency: approved PR33 merge
`eb72f913a91f71f34afebc4ca33e48db53538e4b`; post-merge CI
[49425066077](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49425066077)
passed before implementation. Latest engineering guidance is pinned to
`19ae350d03cc05d652e96f2e743cf9c53b849589`.

The [manifest](../../../experiments/engineering-lab/reference-manifest.json)
freezes source, policy, definitions, runtime profiles, plans, guidance and
independent reference fixtures before inference. All four plans use deterministic
sampling, one request at a time, 8192 output allocation and 32768 runtime context,
with thinking disabled. Existing installed Qwen3-8B Q4_K_M Vulkan and
Qwen4-35B-A3B UD-IQ4_XS fixed eight-layer Vulkan configurations are reused.
This is a representative budget condition, not a reasoning-mode comparison.

The two guidance conditions are no additional engineering guidance and selected
architecture-review/refactoring skills. Both receive the same controlled-tool
instructions. Guidance content, source/revision/digests, ordering and placement
are preserved, never updated during inference. Cache reuse and fixed order are
explicit confounds; model, guidance and starting-architecture conditions remain
separate in raw evidence and catalog identity.

Planned: four jobs, six complete nine-stage trajectories, fourteen isolated
engineering tasks and four comprehension conditions. The intended maximum is
72 stage/case observations. Stages in the same trajectory are correlated; no
independently sampled project population exists. The WP5 execution-consistency
projection is descriptive only; no confidence intervals or causal guidance claims
are justified.

Nine stages cover regression correction, escaping behavior, definition-driven
extensions, a genuinely new JSON delivery behavior, batching, shared-format
refactoring, capability retirement and further definition-only extension. The
last extension requires unchanged executable bytes. Metamorphic overlays check
that independently added definitions and replaced formatting boundaries affect
behavior, rather than rewarding JSON files or interface counts. Starting
embedded/external-definition projects satisfy the same baseline behavior.
Standalone tasks use explicitly selected independent starting snapshots; live
trajectories always retain actual prior state, including defects.

## Evidence and interpretation

[Generated observations](engineering-lab-mini-2026-12-15.generated.md) and
[per-stage data](engineering-lab-mini-2026-12-15.generated.json) project the
existing authoritative raw collection artifacts. Each check belongs to a
functional, architectural or execution dimension. Terminal completion and visible
verification are additional execution criteria. Failed prerequisites leave later
stages unexecuted. Resource/unsupported checks remain unmeasured. Partial results
never confer qualification.

Provider tokens, exact prepared-input counts and request/preflight timing are
recorded separately. File-read bytes and repeated reads are not exact token
counts. Standalone guidance and inspection token cost, general code duplication,
changed-line complexity and sandbox peak memory are unavailable. Stage/cumulative
snapshots and changed executable/definition paths permit inspection of costs
without interpreting fewer files or lines as architectural superiority.

## Verification and operational boundary

The [laboratory contract](../../ENGINEERING-LAB.md) records architecture,
requirements, finite primitives, prerequisites, CLI/replay and UI limitations.
Software tests, typecheck, production build, generated inventory and catalog
reproduction pass. Dedicated Linux isolation verification passes ten checks,
including both ideal starting architectures/all stages, real state continuity,
failed prerequisites, oracle-free requests, expected-call/load-error separation,
output limits, host filesystem/network rejection, cancellation/recovery and
abandoned-workspace evidence publication. This verifies bounded behaviors on the
Mini, not immunity to kernel defects.

Bubblewrap namespaces and verified kernel cgroup ceilings contain untrusted
execution. Hidden oracles remain outside the mount; generated code sees only
project inputs, the protocol wrapper and runtime libraries. No shell, host
credentials, package installation or application routing is exposed. Browser
workflow verification uses the authoritative catalog without inference workers.
The Test Builder imports/exports the same scenario contract; actual project code
execution is Node-only. No dedicated visual stage editor is claimed.

## Operational interpretation

Host telemetry is sampled every two seconds through the existing guarded operator.
It includes memory/swap, process status/high-water RSS, cgroup memory/CPU/I/O,
GPU-global counters, temperature sensors, and raw diskstats. Sensor identities are
recorded in the host snapshot. Samples are observations rather than exact
per-stage peaks; shared GPU/system SSD activity cannot be exclusively attributed
to one request. Loading-to-readiness includes launch/guard overhead, separately
from provider prompt/generation and request-inclusive/preflight measurements.
Existing production model services remain resident wherever safe; their memory
is part of the tested coexistence condition, not model-exclusive resource cost.

Functional correctness does not establish architectural compliance, and compliance
with named boundaries does not establish general maintainability. The skill
comparison records actual successes and costs without presuming that more guidance
must improve outcomes. Extended future research should vary independently sampled
projects, languages, guidance revisions, repeated trials and condition order;
these are research limitations rather than claims made by this small campaign.

The comprehension card is an unchanged common control: additional guidance is
injected into engineering-stage requests, not its ordinary conversation driver.
Do not interpret duplicated comprehension observations as a guidance treatment
effect. Actual model-visible requests remain authoritative for instruction cost
and placement, rather than inferring exposure solely from plan labels.

The trusted stage policy allows eight assistant turns and 24 individual tool
invocations; native batches can inspect or modify several files within one turn.
These are separate from the 8192-token per-request allocation. A stage with
passing functional/architectural checks can still fail execution because it never
verifies or produces a terminal reply. Turn exhaustion must not be described as
an engineering impossibility or a generation-token limit. The numerical action
ceilings are recorded in policy/artifacts but not explicitly repeated in the
model prompt; that limits interpretation of constrained execution strategy.

Project acceptance is finite behavioral evidence, not exhaustive validation of
model-generated code. For example, the path-rejection probe establishes a thrown
result for its supplied traversal-shaped ID; it does not prove that every invalid
ID is rejected before any internal read. The BML host boundary is separately
enforced and negatively tested regardless of the generated project's validation.

## Shared embedded-baseline observations

These are observed costs for the same nine-stage trajectory, not costs of a
successfully completed engineering outcome. “Stages passed” requires functional,
architectural and execution criteria together; inspect per-dimension checks in
the generated data rather than treating this count as an intelligence score.

| Model / guidance | Stages passed / attempted | Completed requests | Reported input tokens | Generated tokens | File-read bytes |
| --- | --- | --- | --- | --- | --- |
| Qwen3-8B / none | 3 / 9 | 56 | 105958 | 5422 | 11877 |
| Qwen3-8B / selected skills | 3 / 9 | 53 | 152769 | 4833 | 11349 |

The guided Qwen3-8B embedded trajectory used fewer generated tokens and more
reported input tokens without improving complete-stage success count. Its
alternative-architecture prerequisite succeeded where the unguided run failed,
allowing more downstream stages to execute. Therefore whole-plan totals cover
different amounts of work and cannot establish a guidance efficiency advantage.
Fixed order and cache reuse also limit causal latency comparisons. The isolated
regression task succeeded with selected skills and failed without them, a single
paired observation rather than a statistically established skill effect.

Changed-file kind is an extension-based classification of these ESM projects,
not a general semantic detector of executable content, duplication or complexity.
The unchanged-executable predicate covers the declared JavaScript/TypeScript file
extensions. Inspect actual source snapshots before making broader architectural
claims, particularly for projects introducing interpreters or embedded code.

Interpret the final extension as a forward-adaptability probe under an explicit
no-executable-change constraint. Earlier tasks primarily exercised `{{name}}`.
The final `{{item}}` variation exposes the accumulated implementation's limits,
but does not by itself establish that every earlier minimal design decision was
incorrect. The scenario's “any valid definition” language is less precise than a
complete placeholder-language specification. Broader architectural conclusions
need fixtures that explicitly distinguish a new template instance from a genuinely
new interpolation capability. The observed failure and unchanged-file result are
retained without weakening the final requirement or rescoring earlier work.
