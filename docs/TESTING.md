# Model evaluation tests

BML measures model behavior under recorded prompts, fixtures, tool grants, runtime settings and resource allocations. A passing test demonstrates the supplied case; it does not confer unrestricted tool authority or establish general competence.

The [generated test inventory](TEST-INVENTORY.generated.md) lists every built-in test, its source card, revision, category, difficulty, input, expected behavior, scoring maximum, critical failures, prerequisites, requirements and gauntlet membership. Its gauntlet sections explain composition. The [authoring guide](TEST-AUTHORING.md) covers creating and running your own tests. The browser application includes **Test Builder**. The [Knowledge Curation Gauntlet](KNOWLEDGE-CURATION.md) provides reusable supplied-record extraction, synthesis, revision, evidence and uncertainty scenarios.

Discovery measures selected independent capabilities. Diagnostics support development and failure reproduction. Qualification requires the complete declared coverage and established prerequisite gates. Partial evidence, a custom card, or selected successful cases cannot silently grant a canonical qualification. Character samples remain human-reviewed; vision retains its image execution contract.

```sh
pnpm benchmark:tests -- list
pnpm benchmark:tests -- inspect --id B6
pnpm benchmark:tests -- gauntlets
pnpm benchmark:tests -- validate --folder test-cards/collections/authoring-examples
pnpm benchmark:tests -- preview --plan plans/authored-tests-example.json
pnpm benchmark:plan -- --plan plans/authored-tests-example.json --dry-run
```

Listing or importing a folder never executes its tests. Select IDs (optionally `identity@revision`), categories, difficulty levels, or an explicit gauntlet in a plan. Nested custom folders are supported. Archived/inactive cards must be deliberately activated in a draft/new revision before execution. A file named like a card is not a registration instruction.

Test cards under `test-cards/builtin/` are the editable authority. `gauntlets/collections/` references them with pinned revisions and content digests. `generated/` contains reproducible inventory and legacy compatibility projections; **do not edit generated files**. Shared suite policy, common protocol instructions and trusted execution limits retain their established owners. Historical raw artifacts and embedded historical definitions are immutable.

```sh
pnpm tests:generate
pnpm tests:check
```

Repository collections under `test-cards/collections/` are included in documentation discovery without activating them. Additional operator-selected folders can be documented with `benchmark:tests docs --folder ... --output docs/NAME.generated.md`.

CI checks both generated documentation and compatibility projections for staleness. Refer to [benchmark integrity](BENCHMARK-INTEGRITY.md), [advanced reasoning](ADVANCED-REASONING.md) and [the inventory architecture](TEST-CARDS.md) for specialized contracts and evidence limitations.

The [engineering laboratory](ENGINEERING-LAB.md) adds independently selectable
comprehension and persistent project-evolution fixtures. Generated inventory
entries link their complete definitions. Engineering execution uses the existing
Node plan workflow with a verified OS isolation boundary; browser authoring and
catalog inspection do not execute generated code.
