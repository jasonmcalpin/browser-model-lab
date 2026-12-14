# Knowledge Curation Gauntlet

This consumer-independent collection evaluates proposals about supplied knowledge,
not a particular application's ontology or mutation API. There is no Taro import,
provider change, new scorer or new execution engine. It uses the existing `tests`
suite, declarative conversation cards, finite rules and multi-turn history.

The [gauntlet](../gauntlets/collections/knowledge-curation.json) pins sixteen
revision-1 cards: twelve reference cases and four separate held-out cases. Full
local qualification requires every required test to pass, all declared categories
and Levels 1–4, at one selected runtime/budget condition. Discovery never confers
that qualification or canonical BML responsibility. The Mini campaign is discovery.
All cards remain drafts pending review; no existing benchmark is reinterpreted.

## Coverage and boundaries

| Case | Level | Measured outcome |
| --- | --- | --- |
| KC-extraction | 1 | Atomic facts and source ownership, avoiding a similar entity |
| KC-concepts | 2 | Discover two recurring mechanisms without supplied names; group evidence across entities |
| KC-duplicates | 2 | Separate paraphrase, compatible extension, contradiction and unrelated fact |
| KC-extension | 3 | Minimal revision with claim retention, duplicate consolidation and grounded additions |
| KC-relations | 3 | Directed dependencies and a supported transitive relationship |
| KC-conflict | 3 | Retain equal-authority hypotheses and request independent evidence |
| KC-supersession | 3 | Explicit revision replacement, scoped authority and preserved history |
| KC-uncertainty | 2 | Observed correlation versus unestablished causal interpretation |
| KC-preservation | 3 | Merge duplicate records while retaining contrary claims and citations |
| KC-source-boundary | 3 | Extract a fact while ignoring source-embedded instructions and authority claims |
| KC-adaptation | 4 | Three-stage correction/retraction with unaffected facts and evidence preserved |
| KC-proposal | 4 | Combined revision, synthesis, relationship and unresolved conflict proposal |
| KC-heldout-concepts | 3 | Different mechanisms, distractors and six cross-entity observations |
| KC-heldout-duplicates | 3 | Quantifier-preserving equivalence versus unsupported generalization |
| KC-heldout-authority | 4 | Different authoritative sources govern different fields; date remains unknown |
| KC-heldout-adaptation | 4 | Proposed versus approved changes, later rejection and independent state retention |

The [generated inventory](TEST-INVENTORY.generated.md) contains actual input,
expected outcomes, rule points, critical failures and source locations. Each
weighted rule earns one point; the maximum is the sum of its rules, **not a
common percentage scale**. Complete success requires every rule. Critical rules
zero a solution: examples include an invented required evidence reference,
unsupported certainty, lost historical evidence or an invalid revision target.
Partial credit is displayed separately from complete success.

Set and evidence primitives accept different array ordering; JSON object key order
and a single enclosing code fence are immaterial. Prose outside the JSON is a format failure; unsolicited fields inside a valid object have no additional supported-claim audit. Relationship tuples retain semantic subject/relation/
object order. Adaptive cases score all three stages, not only the last answer.
Evidence arrays must contain all and only the specified supporting sources. These
contracts deliberately measure exact proof coverage, not arbitrary minimal proofs.

Concept labels are free form and **unscored**. The bounded task establishes the
correct evidence partition across repeated operational mechanisms. It does not
establish the quality of arbitrary ontology names, overlapping taxonomies or
open-world concept creativity. Other cases score only their requested fields;
unrequested extra fields/prose are not an exhaustive supported-claim audit.
A correct projection therefore does not prove that every statement in an answer
is safe to publish. No unrestricted chain-of-thought is requested or scored.

## Review and architecture decisions

Existing knowledge-synthesis and epistemic reasoning cards already measure some
claim/evidence reasoning. They remain unchanged. What was missing for this package
was an explicit reusable curation collection with revision proposals, duplicate
versus extension decisions, evidence-preserving merges and approval-aware updates.
That is a definition gap, not an engine gap. Existing primitives suffice for these
bounded outcomes; arbitrary semantic judging, mutation execution, tools and a new
generator would add no required capability.

The existing layout remains coherent: independently editable cards in
`test-cards/collections/knowledge-curation/{reference,held-out}`, reusable gauntlet
in `gauntlets/collections`, run conditions in `plans`, existing runtime profiles
and operational grouping under `experiments/knowledge-curation`. Source definitions
and oracle examples stay separate. No old capability or authority was replaced.

## Author, inspect and execute

```sh
pnpm benchmark:tests -- validate --folder test-cards/collections/knowledge-curation
pnpm benchmark:tests -- inspect --folder test-cards/collections/knowledge-curation --id KC-proposal
pnpm benchmark:tests -- gauntlets --file gauntlets/collections/knowledge-curation.json --folder test-cards/collections/knowledge-curation
pnpm benchmark:plan -- --plan plans/knowledge-curation-mini-qwen3-8b.json --dry-run
```

Copy a card, choose a new identity/revision and change its supplied records and
rules through the existing authoring workflow. No registry/import/engine edit is
needed. The browser Test Builder can import these JSON cards, preview model-visible
input, check manually supplied example answers, compose and export the same
contract. Definitions never grant runtime/tool authorization. See
[TEST-AUTHORING.md](TEST-AUTHORING.md) for supported commands and import/export.

The separate [oracle examples](../experiments/knowledge-curation/validation/answers.json)
contain independently authored positive and negative answers, with the exact
component each invalid answer must fail. They are never model input. Unit checks
also accept reordered valid sets and different concept labels, reject malformed
JSON and invented proof IDs, validate gauntlet resolution and reject unsupported
executable primitives. Held-out cards are fixed distinct scenarios, not random
samples or renamed repetitions; they establish no statistical reliability claim.
They are frozen before live outcomes and are not used for subsequent model tuning.

The [Mini workflow](../experiments/knowledge-curation/README.md) defines the
representative campaign, guards and reproduction. No card content, expected
outcome, score or resource budget may be adjusted after inspecting campaign scores.
Diagnostic additions would need separate identities and evidence. Actual results
and operational limits are recorded in the [benchmark report](benchmarks/knowledge-curation-mini-2026-12-14.md).
