# Structured-output evaluation

ArcanAI owns structured request validation, capability negotiation, provider
serialization and result assessments. BML owns test selection, unchanged semantic
scoring and evidence. The approved dependency is ArcanAI PR30, merged revision
`1f8023b2d701567dedc5a878de241c9b890f6ce8`.

## Declarative selection

A test-suite plan can select `tests.structuredOutput` with `mode` and `schemas`.
The schema map keys are exact `test-id@revision` references and values are
repository-relative JSON files. See the complete working plans in
[plans/structured-output-mini-native-schema.json](../plans/structured-output-mini-native-schema.json)
and [plans/structured-output-mini-prompted-json.json](../plans/structured-output-mini-prompted-json.json).
The files are closed public response shapes, separate from scorer-only facts.
No executable expressions, external references or oracle-derived truth constraints
are allowed. SDK schema restrictions apply. All selected conversation cards must
have a schema; extra mappings and missing mappings fail validation.

Preview without loading a model:

```sh
node scripts/run-test-card-evaluation.mjs --plan plans/structured-output-mini-native-schema.json --dry-run
node scripts/run-evaluation-plan.mjs --plan plans/structured-output-mini-native-schema.json --dry-run
```

The first command resolves cards, schemas, context/budget requirements and known
runtime incompatibilities; the second expands planned jobs. Execute an operator-
provisioned runtime through the ordinary `benchmark:plan` command, or use the
existing guarded Mini operator as documented in
[the comparison workflow](../experiments/structured-output/README.md).

Structured selection supports conversation cards and the existing finite reasoning
driver on external runtimes. The same requested contract follows reasoning
preflight and every stage; its deterministic scorer still uses original text.
Browser/Node-local selection fails explicitly before model initialization; their
ordinary evaluation paths remain available. SDK native modes require scoped model
and runtime capability evidence. This is an operator-configured prerequisite;
unknown or unsupported capability fails instead of silently dropping constraints.
The selected Mini profile cites the approved live SDK conformance evidence.
No credentials, paid service or new persistent server is required.

## Interpretation and provenance

`prompted-json` keeps the card's original JSON instruction; the SDK does not add
another prompt. `native-schema` sends the same conversation and public shape using
the provider's native constraint protocol. Exact prepared-token preflight carries
the same request contract. Neither mode changes test facts or scoring.

The immutable invocation records the requested contract. Raw artifacts retain the
resolved schemas, SDK result assessment, original provider-visible answer and
unchanged BML score. The catalog projects the recorded mode and assessment; output
conditions participate in existing profile identity through artifact settings.
Historical condition identities and qualifications remain unchanged. Added SDK
assessment timing uses measurement revision
`separate-preflight-events-provider-validation-v2`; earlier timing evidence is not
silently combined with it. `structuredValidationMs` is separately available;
request-inclusive latency includes that work, while provider completion does not.

A SDK `valid` assessment establishes structural conformity only. It does not
establish factual accuracy, valid evidence references, safe decisions, tool grants
or authorization. `provider-requested` means a native constraint was requested;
it is not independent attestation of a runtime's enforcement implementation.
BML continues scoring original visible answers, never SDK parsed values. Its
established JSON scorer accepts a single code fence while the SDK's strict JSON
assessment does not. Both observations are preserved rather than reconciled by
changing semantic scoring. Invalid JSON, mismatch, incomplete/refused/tool-only
results remain inspectable separately from model semantic failures.

Discovery does not grant qualification. Test schemas and plans do not authorize
tool execution or production routing. The targeted comparison does not establish
cross-provider parity, statistical reliability or complete knowledge curation.
