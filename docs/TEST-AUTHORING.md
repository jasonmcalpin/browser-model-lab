# Authoring model evaluation tests

Start in the browser **Test Builder**, or copy a card using the CLI. Both workflows export the same [`test-card.schema.json`](../schemas/test-card.schema.json). There is no import registry to edit. [TESTING.md](TESTING.md) links the complete generated inventory.

## File workflow

```sh
pnpm benchmark:tests -- list --category extraction
pnpm benchmark:tests -- inspect --id PF1
pnpm benchmark:tests -- new --from PF1 --id my-bounded-response --output test-cards/collections/mine/response.json
pnpm benchmark:tests -- validate --folder test-cards/collections/mine
```

Nested organizational folders are allowed. Put unrelated or retired material outside the selected collection, or set status `inactive`/`archived`. Merely creating a file never selects it. IDs and revisions must be unique within the resolved collection; conflicting published built-in revisions are rejected. An explicit `--root /operator/selected/directory` authorizes authoring/listing outside the repository; untrusted card data cannot choose this boundary. Repository evaluation plans intentionally use repository-relative folders.

All cards have identity/revision, title/description/limitations, status/publication/partition, purposes/categories/difficulty/rationale, tags/dependencies, input, scoring and requirements. `provenance` is optional. Use `publication: draft`, `partition: development`, and diagnostic/discovery purposes while developing. New content under a published identity requires a new revision, pinned gauntlet references and review; changing the word `published` does not confer benchmark authority.

## Input and output contracts

For ordinary tests, `input.kind` is `conversation`. `turns` is an array of complete message arrays. `history: false` (default) makes them independent; `history: true` appends each response and carries prior turns into subsequent turns. Avoid repeating the original system message on every adaptive stage. Optional `sources` contains stable IDs and supplied evidence text. Only this input, never expected/scorer fields, is sent to the model. The preview shows exactly the statically determinable messages; future assistant replies are inherently unavailable before execution.

Difficulty is 1–4. Explain the number/interactions of facts, constraints, evidence sources and state changes in `difficultyRationale`; prompt length alone is insufficient. Requirements declare a context floor, minimum output allocation, optional intrinsic output maximum, permitted fixture tools and required evidence. Runtime policy still bounds every request. Prepared input plus reserved output must fit; no truncation or budget reduction is allowed. Generic conversation cards have no tool executor; tool tests retain the reviewed specialized tool driver and individual grants.

## Finite scoring

`scoring.id`/`revision` name the acceptance contract. `maximum` is the score scale. `aggregation: all` gives the maximum only when all rules pass; `weighted` sums the points of passing rules and requires points to sum to the maximum. Any failed `critical` rule zeroes the result. `human-review` explicitly leaves correctness unmeasured.

Rules select an optional zero-based `turn` (default last), `points`, and a human-readable `description`. Supported primitives:

| Primitive | Required configuration | Meaning |
| --- | --- | --- |
| `exact` | `expected`; optional `normalize` | Exact value, trim, or casefold comparison |
| `contains` / `forbidden` | `values` | All supplied literal terms required / all forbidden |
| `json-field` | `path`, `expected` | Exact JSON field value; `path: []` compares the complete JSON value regardless of object-key order |
| `set` | array `expected`; optional `path` | Unique set equality, independent of ordering |
| `range` | `minimum` and/or `maximum`; optional `path` | Finite numeric interval |
| `evidence` | `values`; optional `path` | Complete set of admitted references, no invented IDs |
| `length` | `minimum` and/or `maximum` | Visible response character bounds |
| `tool-call` / `terminal-reply` / `verified-receipt` | Tool identity, args/count limits, terminal/receipt evidence | Native tool evidence from a reviewed specialized driver |
| `match` | `alternatives` of literal `segments`, optional word boundaries | Reviewed literal sequence matching, used for migrated lexical contracts |

`normalize` supports `none`, `trim`, `casefold`. `negate` applies only to `exact` and `match`. JSON answers may be bare JSON or a single surrounding code fence. `parser: legacy-object` preserves the production proposal's historical object extraction behavior. No rule accepts JavaScript, shell code, imports, network operations or expressions. Additional trusted primitives require an ordinary reviewed code change.

Specialized `input.kind: legacy` cards preserve the existing production, advanced tool, diagnostic, character, vision and reasoning representations. Their `fragments` move scenario content out of old fixture files without reinterpreting it; `target` and `path` are finite compatibility bindings, **not filesystem instructions**. Known fragment shapes are validated. `scoring.driver` selects only an existing reviewed family. Retain specialized contracts where a generic rule would change semantics. Inspect the actual card and effective preview before editing one.

Specialized reasoning cards retain the existing `AR-` identity namespace (for example `AR-my-case`); schema errors identify an incompatible copied identity before execution. Ordinary conversation cards use the general identity syntax. Reasoning cards contain a finite case definition, including validator identity, bounded generator parameters and critical failures. Fixed reference fixtures are stored separately from generated variants in the same card. Plans choose `reference`, `development`, `held-out`, `alternate` or `diagnostic`; the generator revision and computed seed are recorded. A newly identified/revised generated card uses the reviewed generator rather than reusing a mismatched reference snapshot. No author-supplied executable generator is allowed. Use reference/development instances for development; reserve independent held-out instances for qualification and do not tune on their answers.

## Complete executable examples

Each linked JSON file is a complete schema-valid card consumed by the engine, not illustrative pseudocode:

1. [Exact answer](../test-cards/collections/authoring-examples/example-exact.json): one trimmed READY token.
2. [Structured extraction](../test-cards/collections/authoring-examples/example-extraction.json): three independently credited fields.
3. [Grounded knowledge](../test-cards/collections/authoring-examples/example-grounded.json): infer an owner across two records and cite both sources; invented references are critical.
4. [Multi-turn adaptation](../test-cards/collections/authoring-examples/example-adaptive.json): update an archive while preserving the owner, scoring both stages.
5. [Constraint scheduling](../test-cards/collections/authoring-examples/AR-example-constraints.json): use the established scheduling solver/validator; feasible alternative assignments are accepted.
6. [Generated deduction](../test-cards/collections/authoring-examples/AR-example-generated.json): select the reviewed finite logical generator and its declared parameters.
7. [Custom gauntlet](../gauntlets/collections/authoring-example.json): reuse built-in B1 alongside the newly authored examples. The [matching plan](../plans/authored-tests-example.json) selects a previously installed Mini model/profile and a 512-token allocation.

```sh
pnpm benchmark:tests -- validate --folder test-cards/collections/authoring-examples
pnpm benchmark:tests -- gauntlets --file gauntlets/collections/authoring-example.json --folder test-cards/collections/authoring-examples
pnpm benchmark:tests -- score --file test-cards/collections/authoring-examples/example-exact.json --answer READY
pnpm benchmark:plan -- --plan plans/authored-tests-example.json --dry-run
# Requires the operator-managed experimental runtime selected by the plan:
pnpm benchmark:plan -- --plan plans/authored-tests-example.json
```

`benchmark:tests run` and `preview` delegate complete plans to `benchmark:plan`; all matrix conditions, repetitions and job limits remain owned by that orchestrator. Run conditions belong in the plan. The plan preview does not load models. It resolves test definitions, revisions, digests, generator conditions, context/output requirements and known deployment incompatibilities. Before execution, select the actual model-card folder and an existing runtime profile appropriate to your host. Model cards own sampling/formatting settings; do not put them into a test. Input-token targeting uses the established exact-counting long-context generator path. Unsupported conditions fail visibly.

## Gauntlets and plans

A gauntlet declares stable identity/revision, title/purpose, test references with `id`, `revision`, optional `digest`, and `required`, plus qualification category/difficulty coverage, ratio and critical-failure policy. Test scoring remains in cards. Missing references, mismatched digests, cycles, missing prerequisites and invalid coverage are errors. Multiple gauntlets may reuse one test. Plans select the `tests` suite and `tests.folder`, `tests.gauntlet`, `tests.ids`, `tests.categories`, `tests.difficulties`, `tests.variants`, and/or `tests.inputTokens`. An explicit test/gauntlet/filter selection is mandatory; a folder alone is insufficient.

Use `purpose: discovery` for independent capability investigation and `diagnostic` for authoring. `qualification` for a custom gauntlet can only produce a local qualification observation with complete required coverage. It never grants canonical BML responsibilities. Canonical production/advanced/reasoning qualification retains its own complete gates and aggregation. Do not mistake unexecuted cases, adapter failures or missing evidence for zero-scored model answers.

## Browser workflow

Open Test Builder, find a test by identity/category/tags, filter its level/gauntlet/partition, and inspect its full JSON and scoring contract. Choose **New test** or **Duplicate test**. Edit metadata in the form and input/source records, multi-turn messages, expected values, partial credit, critical rules and generator parameters in the declarative editor. Validation is immediate. Use **Check example answer** without loading a model. The input preview is separated from the author-only expected-answer/scorer panel.

**Add to collection** makes the draft available for explicit selection. Import files or a JSON array of cards; export cards individually or a collection array. CLI folders accept individual card files and exported collection arrays using the same card contract. Validate an exported array with `pnpm benchmark:tests -- validate --file path/to/test-collection.json`. **Save to selected folder** uses the browser's explicit directory permission when available and otherwise downloads a file. Authoring requires no persistent server/database.

Select a model (or paste an existing model card), optionally paste an operator-selected loopback runtime profile, choose an allocation and run a diagnostic. External browser execution requires the runtime's allowed origin to match the browser origin. Inference uses existing ArcanAI/runtime clients and preserves generation, token/context/timing and failure evidence; cancellation disposes the runtime. Export evidence after inspection.

Select cards with the inventory checkboxes, include their dependencies, configure required category coverage and threshold, then compose/validate/export the gauntlet. Its JSON remains editable for identity, revision, required/optional tests and difficulty coverage. Export the accompanying plan and place the cards/gauntlet at the displayed paths. Review effective conditions before executing. Draft imports do not become canonical benchmarks.

## Reproduction and evidence

CLI execution writes immutable schema-19 JSON, a generated summary, and an append-only fsynced invocation/generation journal. Resolved cards, digests, scorer contracts, gauntlet references, generator metadata, model/runtime settings, prepared-token accounting and partial prefixes remain available for reproduction. The existing capability catalog projects this evidence separately from historical qualifications. Regenerate inventory documentation with `pnpm tests:generate`; verify with `pnpm tests:check`.

Generate a separate inventory including an explicitly selected custom collection without changing the canonical documentation selection:

```sh
pnpm benchmark:tests -- docs --folder test-cards/collections/mine --output docs/MY-TESTS.generated.md
```

The default `docs --check` command checks built-ins and all repository collections under `test-cards/collections/`. Discovery for documentation does not activate tests.

## Controlled engineering experiments

See [ENGINEERING-LAB.md](ENGINEERING-LAB.md) for declarative project stages, guidance conditions, isolated Node execution, hidden acceptance boundaries, evidence replay and reference campaign limitations. Existing test-card and evidence authorities remain unchanged.
