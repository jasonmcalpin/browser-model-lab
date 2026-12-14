# Targeted structured-output comparison — prepared selection

This is an **unexecuted draft** pending the approved merged ArcanAI dependency in
[PR30](https://github.com/jasonmcalpin/ArcanAI/pull/30) and BML integration. It is
not a completed evaluation or a second execution framework. The BML dependency pin
is unchanged. No main-branch test card, scorer, historical artifact or qualification
has been changed.

The reference-selection manifest fixes six PR39 cases on Qwen4 nonthinking:
extraction (positive control), conflict/authority/proposal (formatting failures),
and extension/approval adaptation (substantive controls). The intended two conditions
are prompted JSON and native schema, 2048 output, 8192 context, existing profiles,
trial policy and guarded sequential operator. This is 12 case observations and 16
generations, not the complete knowledge-curation campaign.

Schemas are public output shapes only. They use no enum/const/default, forced
correct value, source-ID allowlist or oracle-derived truth constraint. Named
properties such as K1/K2/C1/C2/A2 are explicitly present in the original model-visible
output contract, not secret facts. Both correct and deliberately wrong semantic
reference examples remain schema-valid; semantic scoring remains separately owned
by unchanged BML tests. Verify this preparatory boundary without a model:

```sh
node --test scripts/structured-output-schemas.test.mjs
```

There is no implemented new plan/execution command to claim at this stage. Once the
SDK dependency is approved and merged, ordinary BML plans and evidence publication
will implement the comparison. Final BML/reporting PRs must remain unmerged for
review, and WP5 is not started.
