# Prepublication collection integration corrections

Catalog reconciliation reproduced a BML collection-artifact metadata defect in
implementation revision `5892afd5c506faac152528d66053c1ebc01a4110`: the `external`
runtime selector was also used to choose the execution host's user agent. Browser
external diagnostics consequently recorded `node/test-collection`. This is BML
artifact ownership; ArcanAI inference, prepared input, provider usage and model
answers were unaffected. The original browser artifact remains immutable and is
explicitly excluded from catalog host grouping by the established exclusions file.
Only the affected browser diagnostic is repeated after the bounded correction.

The corrected artifact records its observed JavaScript host separately from its
inference runtime and records complete flattened structured-output metadata.
Earlier Node collection artifacts retain the complete original candidate snapshot;
the catalog can recover its missing flattened structured-output field from that
snapshot without changing raw evidence or repeating valid inference. Historical
schema-18/earlier projection behavior is unchanged.

Review also found that the new collection wrapper did not forward a reasoning
card's intrinsic long-context input target when a plan omitted an override. The
wrapper now uses the same case-default selection as the canonical reasoning runner,
and preview checks input target plus reserved output against deployment capacity.
No live observation in this task used a long-context case, so none of its completed
model results require replacement. Focused regressions protect host/protocol identity
and context rejection before model initialization. Scoring semantics and published
historical fixtures are unchanged.

Final CLI review corrected the authoring `run`/`preview` aliases to delegate complete
plans to the established orchestrator. The internal collection runner executes one
effective condition; it does not replace matrix/repetition orchestration. A
model-free CLI regression verifies a two-budget, two-repetition plan expands to
four jobs. The live plans used one condition and one repetition, so their evidence
is unaffected.
