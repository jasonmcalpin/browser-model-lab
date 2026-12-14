# WP4 — Targeted structured-output comparison on the Mini

Native schema improved interface compliance in this targeted Qwen4 nonthinking
comparison: strict schema-valid generations rose from **3/8 to 8/8**, and complete
semantic case passes from **1/6 to 3/6**. It did not establish complete knowledge
curation or authorization. Incorrect provenance, proposal classification and
approved-state updates remained possible in perfectly valid JSON. See the
[generated per-case and operational results](structured-output-mini-2026-12-14.generated.md)
and [machine-readable index](verification/structured-output-mini-2026-12-14/evidence-index.json).

## Approved dependency and implementation

ArcanAI [PR30](https://github.com/jasonmcalpin/ArcanAI/pull/30) was approved by the
user and merged as `1f8023b2d701567dedc5a878de241c9b890f6ce8` only after
[CI passed on final head f5b6dd5](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49204981347).
[Post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49205947127)
passed on that exact merge. BML pins the full merged revision in package metadata
and lockfile. BML main baseline is PR39 merge
`22e5faa9cd5ed9d197cbb3675d4b66a983156cfd`.

The architecture/requirements review follows current engineering-guidelines
`19ae350d03cc05d652e96f2e743cf9c53b849589`, project AGENTS.md and applicable
requirements, architecture, refactoring and change-verification skills. The
concrete missing integration was conveying an execution condition from a BML plan
to the SDK, preserving the resulting assessment and distinguishing catalog
conditions. Provider serialization, schema validation, capability negotiation and
output assessment already belong to ArcanAI PR30; BML does not reimplement them.

BML plans now select a structured-output mode and identity/revision-keyed public
schema files. Existing bounded file resolution and SDK validation reject unsafe
references and unsupported schemas. Metadata-only preview resolves the effective
selection and runtime capability prerequisites without loading a model. Only
conversation cards on registered external runtimes support this comparison;
unsupported browser/Node-local structured selections fail explicitly before
initialization. Ordinary browser and Node evaluations remain supported.

The external adapter passes the contract to public SDK execution cards and exact
prepared-token preflight. Raw evidence retains the immutable requested schema,
original provider text, SDK assessment and separate validation time. The existing
semantic scorer consumes the original visible answer, never SDK parsed values.
The catalog projects these recorded fields and includes them in existing condition
identity. The dashboard filters/compares output contracts and displays SDK
assessment separately from semantic scores. No score, prompt, card revision,
qualification rule, inference parser or second evidence authority was introduced.
See the [operator workflow](../STRUCTURED-OUTPUT-EVALUATION.md).

## Frozen scope and controlled conditions

[Selection](../../experiments/structured-output/reference-selection.json), six
public schemas, plans, model/runtime settings and SDK pin were committed at
`9c75e1c` before inference. The six PR39 revision-1 cases were selected before
reviewing new scores: extraction as a positive control; conflict, scoped authority
and proposal as formatting cases; extension and three-stage approval adaptation
as substantive controls. This selection is diagnostic discovery, not an independent
held-out qualification population. Cards retain their original partitions, but
these cases were inspected during prior development and cannot establish fresh
statistical generalization.

Two planned jobs completed, yielding **12 scored case observations and 16
generations**. There were no failed, partial, unsupported, cancelled or unexecuted
jobs, infrastructure/resource failures or token-limit terminations. Cases with
incorrect answers remain measured failures, not failed infrastructure jobs. No
full PR39 campaign or unrelated model/hardware experiment was repeated.

Both jobs use installed Qwen4-35B-A3B UD-IQ4_XS, declared model revision
`3260a77d6f04ad2a5b227b1915b6a1d148140fad`, llama.cpp revision
`42db93ea2bf0b25015d3daa2013a007dd565610b`, fixed eight-layer Vulkan offload,
thinking disabled, 8192 allocated context, 2048 reserved output, deterministic
sampling, one concurrent request, speculation disabled and the existing one-trial
direct policy. Each mode starts a fresh experimental service and reuses host
caches. The conservative preview ceiling of 24 generations is not a changed trial
policy: actual selected-model execution is eight generations per mode.

Initial model-visible conversations, schemas, fixtures and scoring are identical
between modes. Subsequent adaptive histories preserve actual prior answers; this
campaign happened to produce identical adaptive answers in both modes. Input
counts are exact server-prepared counts, 161–377 tokens, including complete history;
input plus reserved output fits allocated context throughout. Native shape
constraints travel through the provider protocol rather than being pasted into the
prompt. This is an intentional difference between conditions.

Schemas contain only public output shapes. No enum/const/default, source-ID
allowlist, forced correct fact or oracle-derived truth constraint is supplied to
the model. Correct and deliberately semantically wrong oracle examples all pass
these same shape validators. Expected facts remain scorer-only. No tools are
requested or executed; neither mode supplies execution or mutation authority.

## What improved and what did not

- **Extraction:** both conditions pass the unchanged 4-point semantic contract.
  Prompted output is a single enclosing JSON fence, accepted by BML's established
  scorer but `invalid-json` under SDK strict JSON. Native output is bare valid JSON.
  Neither contract was weakened to erase this distinction.
- **Conflict and scoped authority:** prompted answers include relevant values but
  append rationale outside the JSON, failing the existing interface contract.
  Native answers pass all 5 and 6 semantic points respectively. This supports a
  formatting/compliance improvement, not a claim that the prompted model could not
  reason about the evidence.
- **Proposal:** native output receives 7/9 rather than zero, but incorrectly merges
  Z4 and omits grounded additions. A public shape prevents extraneous prose while
  permitting substantively incorrect choices. Full case success remains false.
- **Extension:** native output is valid JSON but marks A2 unsupported, omits the new
  fact and fails required corroborating/new-claim evidence. Critical provenance
  failures retain a zero score despite correct individual fields.
- **Approval adaptation:** both modes return identical valid JSON and leave the
  approved replica update unapplied, misclassify pending proposals and retain
  incomplete current-state citations. Critical evidence failures yield zero. This
  is a semantic/state-maintenance limitation under these conditions, not a parser
  defect or a token-allocation failure.

All twelve observations remain **discovery-only**, noncanonical and incomplete
for whole-gauntlet qualification. Native schema conformity does not establish
truth, groundedness, correct approval decisions, tool authorization, model routing
permission or autonomous authority. ArcanAI records enforcement as
`provider-requested`, not independently attested. The merged SDK's separate live
schema-only UUID check provides evidence of native constraint behavior on this
runtime; this campaign demonstrates observed shape compliance for these six
schemas. It does not prove enforcement of every supported schema feature.

## Performance and operational cost

Native mode consumed 332 generated tokens versus prompted mode's 1095, largely
because extra prose was prevented. Evaluation time was 74.25 versus 138.81 seconds;
request median was 8.73 versus 13.15 seconds. These are single sequential
observations on a cache-reusing host, not confidence intervals or a guaranteed
latency improvement. Prompted ran first; cache/order and workload length differ.
The median request-inclusive token rate was lower for native mode (5.04 versus
6.57 tokens/s), despite shorter requests: fewer emitted tokens do not amortize
prompt processing in the same way. Decode medians were 13.09 versus 12.60 tokens/s.
Do not treat these fields as interchangeable performance claims.

Exact-count preflight medians were 9.67 and 9.46 ms; SDK assessment medians were
0.37 and 0.22 ms for native and prompted respectively. Request preparation,
preflight, SDK validation, first-visible timing, provider prompt/decode timing and
request-inclusive latency are retained separately. Measurement revision is
`separate-preflight-events-provider-validation-v2`. No historical timing series is
pooled with these measurements. Reliable reasoning/visible token splits are
unavailable; aggregate usage is never assigned to either. Thinking was disabled.

Sampled RSS peaks were 19.40/19.22 GiB (native/prompted), minimum available host
memory 17.66/17.57 GiB, CPU peaks 75.0/80.5 C and GPU peaks 62/63 C. Unit swap peaks
were 83.84/53.47 MiB: swap was present and is reported, not declared absent. Host
swap/paging, SSD activity, GPU shared-resource counters, cgroup events and sensor
identities are retained in each scope. Two-second sampling can miss peaks. RSS,
shared page cache, cgroup charging and host available memory overlap; cgroup
lifetime peaks are not independent model-size measurements. Global counters include
production/desktop work. No per-case resource attribution is claimed.

The existing guarded operator enforced memory/thermal checks, bounded timeouts,
profile/argv agreement and sequential residency. No guard fired. Readiness was
4.93/5.70 seconds on a reused host cache, not independent cold model loading.
[Restoration evidence](verification/structured-output-mini-2026-12-14/restoration.json)
confirms launcher, selected-profile and shared runtime profile restored byte for
byte, original production PIDs/arguments unchanged and HTTP-200 health on 8080 and
11434. All experimental services are stopped. No production settings or AI
Gateway, Taro, Cloudflare or routing were changed.

## Verification and preservation

Passed: 95 Node tests, 203 Vitest tests, typecheck, production build, generated test
projection/documentation freshness, both effective previews, shape/oracle
separation, mock external protocol integration and unsupported-mode rejection.
The merged SDK has its own protocol conformance, cancellation/recovery and
structured-output tests; hosted providers were simulated there, not live verified
by this BML campaign. No paid calls or credentials were required.

The production browser passed 25 checks, including both new output-mode conditions,
comparability warnings, separate structure/enforcement/score display, historical
filters, imports, error recovery, responsive layout, no inference-worker/provider
requests and existing authoring navigation. These are Chromium checks, not complete
cross-browser or accessibility certification. See
[browser proof](verification/structured-output-mini-2026-12-14/browser/browser-verification.json).

[Replay/preservation proof](verification/structured-output-mini-2026-12-14/replay-preservation.json)
reproduces every semantic score from original answers, verifies all 16 histories,
immutable native requests, exact context fit and original provider text. All
**629 historical run files, including 287 raw JSON artifacts, remain byte-identical**.
All **234 previous profile identities, conditions and qualifications** remain
unchanged. Generator v10 adds two distinct profiles; no aggregate rank or new
qualification is fabricated. Catalog and generated reports reproduce byte for
byte. Raw artifacts and journals remain authoritative; generated summaries are
projections. See [verification commands and evidence](verification/structured-output-mini-2026-12-14/verification.json).

## Clean-install CI correction

Initial BML CI run [49208578668](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49208578668)
failed importing the SDK's `request.schema.json`, before Vitest execution. This
was a build-environment integration failure, not a scored model failure. A fresh
store outside `node_modules` installs the exact approved revision successfully;
compiling the same SDK sources below a `node_modules` directory reproducibly emits
JavaScript but omits imported JSON. This matches the documented
[pnpm action issue](https://github.com/pnpm/action-setup/issues/202) and
[TypeScript issue 28432](https://github.com/microsoft/TypeScript/issues/28432).
BML CI now explicitly locates its git-dependency build store under runner temp
outside that path and smoke-imports the installed public SDK entry point. There
is no SDK/provider behavior change, copied runtime asset workaround or dependency
revision substitution. Original local verification and both raw jobs remain intact.
See [reproduction evidence](verification/structured-output-mini-2026-12-14/clean-install-correction.json).

## Remaining limits and next work

The targeted evidence supports native-schema integration and improved output
compliance for this one local runtime/model/mode. It does not establish hosted live
parity, browser-native schema enforcement, broad model comparisons, reasoning-mode
improvement, statistical reliability or complete curation competence. Runtime
metadata and operator argv are observed; model-weight/deployment identity remains
unattested unless independently established by the recorded evidence. Scoped host
capability declarations cite approved conformance evidence and do not turn into
independent model identity verification.

No fallback is silently substituted; unknown native support fails before model
execution. Schema conformity still needs semantic validation and independently
owned authorization in any consumer. Final BML and authoritative roadmap PRs are
left unmerged for review. WP5 statistical reliability is the next planned package
and has not begun.
