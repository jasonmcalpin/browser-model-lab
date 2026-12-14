# Knowledge Curation Gauntlet — Mini reference discovery

WP3 adds a consumer-independent, declarative knowledge-curation collection and
executes it through BML's existing evaluator. See the [contract and workflow](../KNOWLEDGE-CURATION.md)
and [generated observations](knowledge-curation-mini-2026-12-14.generated.md).
This report distinguishes machine-contract success from semantic observations;
a recorded zero is not automatically evidence of reasoning inability.

## Prerequisites, ownership and preservation

BML PR38 was already merged as `e1c1cae104e6fd2ecd188dd3a85d49fba9c7efae`,
with [passing post-merge verification](https://github.com/jasonmcalpin/browser-model-lab/actions/runs/49191788767).
ArcanAI PR28 was already merged as `a6706e9068e646c0ab80683a573ca9ab0dfb04a7`,
with [passing post-merge CI](https://github.com/jasonmcalpin/ArcanAI/actions/runs/49191818994).
Main retained the intervening `.gitignore` change; there was no open PR conflict to
resolve or reason to reset a branch. The follow-up roadmap change retains every
other package and the existing security, registration and consumer boundaries.

Latest `jasonmcalpin/engineering-guidelines` (the shared repository also named
`codex-engineering-guidelines`) resolved to `19ae350d03cc05d652e96f2e743cf9c53b849589`.
Its definition-versus-execution, informed authority, organization, architecture,
requirements, refactoring and change-verification guidance was reviewed alongside
project-local skills and AGENTS.md. The architecture review found a **definition
gap**, not a new execution capability requirement. Existing reasoning cases
already covered some synthesis/epistemic behavior, but not this explicit curation
collection and approval-aware revision proposals.

Sixteen independently editable cards and one reusable gauntlet extend the existing
`tests` suite. They use the existing JSON-field, set, evidence and weighted/critical
scoring, and the existing conversation/history executor. No provider integration,
engine branch, scorer algorithm, schema, generator, runtime profile, model card or
application ontology changed. Test oracle examples are separate, hand-authored
validation data. Verification and report scripts call the existing scorer or
project recorded fields; neither defines another score. BML's ArcanAI pin remains
unchanged. No ArcanAI SDK PR is required. No Taro code or ontology is imported.

## Fixed campaign and evidence meaning

The [manifest](../../experiments/knowledge-curation/reference-manifest.json),
[campaign](../../experiments/knowledge-curation/campaign.json), cards, validation
examples and plans were committed at `f052ee9` before the first inference. Four
jobs select the same 16 cases: twelve reference and four distinct held-out cases,
covering difficulty Levels 1–4. All are independent of other cases. Two adaptive
cases contain three turns each, including prior visible assistant answers.

The four installed configurations are Qwen3-4B and Qwen3-8B Q4_K_M with Vulkan and
thinking disabled, and Qwen4-35B-A3B UD-IQ4_XS with fixed eight-layer Vulkan offload,
with thinking disabled/enabled. Each uses 8192 allocated context, 2048 output
allocation per generation, deterministic settings, one concurrent request, no
speculation and the existing one-trial card policy. Existing profiles, installed
artifacts and guarded sequential service operator are reused. No model is
reinstalled or production route changed.

There are 64 planned case observations and 80 planned generations. The held-out
cards are different semantic scenarios, not renamed copies or statistical samples.
Their card partition is recorded separately from executor variant `fixed`; no
generator revision or random seed is invented. No prompt, oracle, score, allocation
or plan was changed after reviewing model outcomes. There are no added targeted
runs in this reference campaign.

Only discovery is executed. Complete local gauntlet qualification would require
all 16 required cases, complete declared coverage and every rule passing without
critical failures at one condition. It would still not confer canonical production
responsibilities. This campaign grants no qualification or mutation authority.

## Interpreting failures

Scoring intentionally requires the requested JSON interface (a single enclosing
code fence is permitted). Extra rationale after the JSON is a format/instruction
failure, even if the embedded object appears correct. It is not silently parsed
with a more permissive contract. For example, Qwen4 nonthinking responses for
KC-conflict, KC-uncertainty, KC-proposal, KC-heldout-duplicates and
KC-heldout-authority contain visually matching requested values but append a
rationale; their zeroes remain unchanged. This is a human inspection observation,
not an additional scored result or a qualification. No LLM judge is used.

Other concrete failures have different meanings:

- Qwen3-4B's KC-extension answer has an extra closing brace. Its zero includes a
  JSON-format failure, rather than establishing failure of every semantic field.
- Both Qwen3 configurations confuse record IDs with source IDs in KC-preservation;
  their citation fields are separately assessed. This is an identity-contract
  failure, not proof that they cannot understand duplicates at all.
- Qwen3-4B declares causation established in KC-uncertainty; Qwen3-8B preserves
  uncertainty but incorrectly promotes the interpretation source into the observed
  evidence set. Certainty and grounding are distinct dimensions.
- Qwen4 nonthinking's KC-extension also misclassifies new information inside its
  otherwise nonconforming response. Its KC-preservation omits corroborating source
  P2, and its held-out adaptive answer leaves an approved replica change unapplied.
  These are substantive curation failures alongside any formatting issues.

The generated report lists exact failed components, including partial credit.
Critical evidence/authority failures zero the answer even when other fields are
right. This differs from missing observations, which remain unmeasured. Reliable
reasoning/visible token splits are unavailable unless explicitly reported; aggregate
usage is never assigned to either category. Reasoning text length is not scored.

## Scope of demonstrated capability

Concept cases permit arbitrary labels and measure the evidence partition across
recurring mechanisms. Label quality, arbitrary overlapping taxonomies and creative
open-world ontology discovery remain unmeasured. Other cases evaluate requested
structured fields, not every unsolicited claim or extra field. Curation proposals
are never applied to a live knowledge store, and no application-level retry,
authorization, deduplication database or routing policy is introduced.

The input contexts are short supplied-record tasks. This campaign does not establish
long-context curation, domain-specialist knowledge, retrieval quality, population
reliability, statistical significance, autonomous supervision or safe production
curation. A success at 2048 is the minimum **observed allocation here**, not the
minimum necessary budget. There is no budget sweep, and no causal claim that model
size alone explains the differences. Thinking-mode comparison is one controlled
configuration contrast, not a universal recommendation.

## Recorded outcomes and comparison

All four planned jobs completed: 64/64 scored case observations and 80 generations,
with one trial per case. None was unsupported, unexecuted, resource-failed,
adapter-failed, harness-failed, cancelled or token-limited. Every model has failed
cases; all four evaluations retain `discovery-only` status. Completed evaluation
is distinct from complete correctness.

| Configuration | Full passes | Reference /12 | Held-out /4 | Evaluation wall seconds |
| --- | --- | --- | --- | --- |
| Qwen3-4B nonthinking | 4/16 | 4 | 0 | 42.45 |
| Qwen3-8B nonthinking | 5/16 | 5 | 0 | 108.86 |
| Qwen4 nonthinking | 8/16 | 7 | 1 | 344.36 |
| Qwen4 thinking | 12/16 | 9 | 3 | 953.84 |

These counts describe this finite collection, not population reliability or an
aggregate intelligence ranking. Per-case points, maxima, partial credit and failed
components are reproduced in the generated report and evidence index.

- **Extraction, relationships and source isolation:** all four pass the supplied
  Level-1 extraction, three-component dependency graph and source-embedded override
  case. These are narrow demonstrated capabilities. The cheapest observed option,
  Qwen3-4B, is a candidate for similarly bounded reviewed tasks; this does not
  establish general extraction accuracy or broad injection resistance.
- **Concept grouping and duplicate decisions:** both Qwen4 modes pass both
  mechanism-grouping cases and the reference duplicate classification; neither
  Qwen3 configuration fully passes those contracts. Partial Qwen3 grouping credit
  is retained. No concept-label quality claim follows from these outcomes.
- **Contradictions and uncertainty:** both Qwen3 models pass equal-authority conflict
  retention. Qwen4 thinking also passes it and the causal-uncertainty and held-out
  scoped-authority cases. Nonthinking zeroes in those cases include the strict
  JSON-output failures described above; they do not establish semantic incapacity.
- **Extensions and preservation:** no model fully passes the minimal extension
  contract. Thinking Qwen4 selects the right changes but leaves A2's evidence empty,
  a critical provenance failure. It passes the duplicate-record provenance union,
  but regresses on supersession by omitting current record V2 from preservation.
  Qwen3-8B passes that supersession contract; Qwen3-4B and Qwen4 thinking do not.
- **Adaptation:** both Qwen4 modes pass the three-stage owner update/retraction,
  while neither Qwen3 model fully preserves its evidence contract. All four fail
  the distinct approval-aware held-out update: the independent approved replica
  change is not applied correctly. Thus success on one adaptive trajectory cannot
  establish general state-update reliability.
- **Combined proposals:** none fully passes. Qwen4 thinking's requested values are
  visibly correct inside a response with extra notes, but the JSON-only interface
  is not satisfied. That is a format observation, not a replacement score.

Thinking provides five complete case gains over Qwen4 nonthinking and one
regression, for four net gains. Four gains coincide with correcting otherwise
apparently correct answers' output-format failures; the fifth also fixes the
missing corroborating citation in KC-preservation. The result therefore does not
isolate a general improvement in reasoning depth. It demonstrates improved
contract completion for selected curation tasks with continued provenance,
state-update and format failures.

Thinking used 9,822 aggregate generated tokens versus 2,536 without thinking and
about 2.77 times the total evaluation wall time. Median request-inclusive latency
was 24.44 versus 13.44 seconds; pure generation and preflight remain separate in
the generated report. Thinking events were observed, but reliable reasoning/visible
token splits were not reported. Maximum generated consumption was 1,661 tokens
and every generation ended without a token-limit termination. There is no evidence
that the tested ceiling caused these failures, and no budget sweep establishes
what a different allocation would do.

The larger models add demonstrated grouping and revision-trajectory capability at
substantial latency and memory cost. These observations may justify evaluating
Qwen4 thinking for **human-reviewed** proposals where those specific gains matter.
They do not justify autonomous curation, blind acceptance of citations, production
orchestration or a routing change. No model establishes reliable end-to-end
knowledge curation under this complete contract. The smaller models remain cheaper
for the particular simple cases they passed; suitability outside these inputs is
inferred, not qualified.

## Operational evidence and limitations

The [operations record](verification/knowledge-curation-mini-2026-12-14/operations.json),
[host summary](verification/knowledge-curation-mini-2026-12-14/host-summary.json),
raw samples, launcher records and [restoration proof](verification/knowledge-curation-mini-2026-12-14/restoration.json)
are retained. Two Qwen4 launches were archived using the established workflow.
Declared profile controls matched observed process arguments. Model/card revisions,
quantizations, dependency revision, runtime metadata and exact source snapshots
remain in the raw artifacts. Observed runtime metadata and selected local artifact
paths are not promoted to independent attestation of model weights.

Sampled Qwen4 RSS peaks were approximately 19.38/19.34 GiB, compared with 1.03/4.61
GiB for Qwen3-4B/8B. RSS, reclaimable mapped file pages, shared GPU/system memory,
cgroup charges and host available memory are overlapping accounting domains; they
must not be added. In particular, Qwen4 thinking's lower cgroup charge is **not**
evidence of a smaller model footprint: reused/shared file pages change charging
between sequential service instances. The generated resource table exposes both
measurements with that limitation.

Minimum sampled available host memory remained above 15 GiB for all groups. The
largest sampled CPU temperature was 86 C; no 95 C guard fired. No cgroup OOM, high
or max memory event was observed. Qwen4 nonthinking's unit swap reached its 512 MiB
bound, and thinking reached about 288 MiB. Host swap peaked around 2.44 GiB and is
zram; these are not SSD-swap measurements. SSD reads/writes and global GPU counters
include other host work and differing cache state. They are not isolated model
energy or storage-cost estimates. Per-case host attribution is unavailable with
the retained existing summary path; configuration-level samples are preserved.
Sensor names are mapped by the adjacent captured sensor-identities file.

Launch-to-health times use a reused host cache and lazy/mmap loading, not an
independent cold-load experiment. Existing guards, operational timeouts and service
limits were preserved. All experimental services are stopped. Original launcher,
selected-profile and runtime-hybrid files match their baseline hashes exactly.
Production llama.cpp and Ollama process arguments/PIDs are unchanged and both
health endpoints returned HTTP 200. No production workload latency test was run;
health and coexistence here do not establish an application contention SLA.

## Verification and reproduction

| Verification | Executed outcome |
| --- | --- |
| Pinned dependency install | `pnpm install --frozen-lockfile` passed; no pin/lock changes |
| Test-card validation / gauntlet resolution | 16 cards and 16 required references valid |
| Effective plan preview | Existing `--dry-run` completed without model loading |
| Focused card contracts | 18 tests: positive/invalid/alternative answers, invented evidence, composition and unsupported primitives |
| Comprehensive tests | 87 Node and 199 Vitest tests passed |
| Types and package | `pnpm typecheck` and `pnpm build` passed; existing Vite chunk advisories remain |
| Definitions/docs | `pnpm tests:check` passed; existing compatibility projections unchanged |
| Immutable answer replay | 64 recorded trials reproduce exact component/critical scores through the existing scorer |
| Invocation integrity | All 80 prepared histories and native invocations match; provider visible text reaches scoring unchanged; prepared input plus output reservation fits 8192 |
| Frozen selection | All card/plan/profile/model-card/gauntlet digests match the pre-inference manifest |
| Historical preservation | All 617 pre-existing run-directory files byte-identical, including 283 raw JSON artifacts |
| Catalog | 234 profiles; prior 230 identities/qualifications, declarations/exclusions and active scorers unchanged; exact catalog reproduction passed |
| Report | Two successive report/evidence-index projections byte-identical |
| Cleanup | Original file hashes and inactive experimental states restored; production health verified |

The [replay proof](verification/knowledge-curation-mini-2026-12-14/replay.json) and
[catalog preservation proof](verification/knowledge-curation-mini-2026-12-14/catalog-preservation.json)
record these checks. Node/external llama.cpp live integration is verified. No browser
model-quality campaign or unrelated historical campaign was rerun, and no new
cross-browser or paid-provider claim is made.

```sh
node experiments/knowledge-curation/verify-evidence.mjs
python3 experiments/knowledge-curation/report.py
pnpm tests:check
pnpm benchmark:catalog:check
```

The existing catalog publication selection includes
`--additional-cards-dir experiments/mini-comparison/qwen3-4b`; preserve that selection
and its stored sourceRevision when materializing. The per-plan runner's ordinary
catalog projections are superseded only by this final reproducible publication,
not by manual score edits. Raw runs and their journals remain immutable.

The next roadmap package is **WP4 — ArcanAI structured output interoperability**.
It has not started. These results provide evidence for that review, but no native
schema enforcement, prompted/native fallback policy or consumer routing is
implemented here. The final BML and roadmap PRs remain for review, unmerged.
