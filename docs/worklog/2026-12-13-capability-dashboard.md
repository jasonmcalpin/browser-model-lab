# Work Package 2 — Model comparison and capability dashboard

Implemented against merged BML `ba80c341145d04fbb9e5a4ea4e749343b16fd7f3`
(PR37) and ArcanAI `1130b6ea1a6306a88e022657c9477c7015a22718` (PR27).
Both remote main refs were fetched and reconfirmed before publication. The
[authoritative roadmap](https://github.com/jasonmcalpin/ArcanAI/blob/main/docs/DEVELOPMENT-ROADMAP.md)
remains in ArcanAI. Work Package 3 has not started.

## Review and implementation

Requirements and architecture review confirmed that BML already owned raw
observations, qualification, test inventories and a generated catalog, but lacked
cross-run evidence browsing. Existing result and Test Builder views concern
execution, not historical comparison. Shared engineering guidance and BML's local
requirements-review, architecture-review, refactoring and change-verification
skills informed the bounded change.

The new lazy browser view reads the authoritative catalog through its existing
JSON schema. The benchmark remains the default view. Operators can search and
filter model/runtime configuration, quantization, protocol, host/hardware,
capability/responsibility, difficulty, budget, context, input target, reasoning
mode, purpose, qualification status and historical/current evidence. Up to four
observations can be compared while retaining their identities and incompatible
conditions. Details expose recorded qualifications, source evidence, provenance,
failures, partial results and source-native measurements. Import/export uses the
same catalog format; imported data is visibly unverified.

Catalog generator v9 adds bounded presentation projections of existing raw
measurements, source hashes, completion/failures, declared hardware and resolved
test metadata. It does not calculate new scores or qualifications. Reasoning
score maxima come from recorded turn scores; missing scales remain unavailable.
Collection metadata uses immutable test snapshots matched by identity, revision
and digest. Generation metrics are associated with exact case, budget, fixture,
variant, input target and applicable definition identity. Different fixture
variants are not pooled. Timing fields retain their source meaning.

This extends one evidence pipeline. No provider parser, model execution path,
scorer, test card, runtime profile or qualification rule changed. ArcanAI's pinned
BML dependency remains unchanged; no dependency/integration PR is necessary.
No model benchmark campaign was rerun and no inference was performed for WP2.

## Contracts and operational prerequisites

The catalog schema stays version 1 with optional v9 observation fields. Older
version-1 catalogs remain readable; absent values remain unavailable. Existing
profile IDs and currentQualification objects are preserved. No raw history is
rewritten. Raw links are constrained to this repository's run-artifact directory.
Imported catalogs cannot register models, tools or endpoints; React escapes their
labels. File size, record counts, complexity and nesting are bounded before view
construction. Invalid imports retain the last valid snapshot.

The built catalog is an automatically bundled static asset, fetched only in the
dashboard view. A missing/invalid asset produces a visible error with reload.
No credentials, environment variables, provider registration, model downloads,
database or new persistent server are required. Static hosting is the operator's
existing prerequisite. Browser verification optionally requires a locally
installed Playwright Chromium; it is a development check, not an app prerequisite.
The verifier owns and closes its preview server and browser in a finally block.
Port conflicts fail rather than terminate another process.

## Executed verification

The following checks passed on the implementation at `8576fd9` (subsequent changes
publish documentation, evidence, the generated catalog and its CI freshness step):

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile` | Passed, pinned dependencies unchanged |
| `pnpm typecheck` | Passed |
| `pnpm test` | 69 Node tests and 199 Vitest tests passed |
| `pnpm tests:check` | Active test projections and generated testing docs unchanged |
| `pnpm build` | Passed; Vite retains large-chunk advisories |
| `pnpm benchmark:catalog:check` | Exact byte reproduction of the published 230-profile snapshot; also added to CI |
| `python3 docs/benchmarks/verification/capability-dashboard-2026-12-13/verify-preservation.py` | All profile identities, qualifications, declarations, active scorers and 283 historical raw artifacts unchanged |
| `pnpm dashboard:verify .artifacts/dashboard-verification` | 21 real-browser checks passed with Chromium 158.0.8127.18; zero application errors |
| `git diff --check` | Passed |

The [browser proof](../benchmarks/verification/capability-dashboard-2026-12-13/browser-verification.json)
records the tested source revision and exact catalog hash. Checks cover production
build/catalog equality, no inference worker/provider/model requests even with an
autorun query, filtering and cross-budget comparison, selection retention,
provenance/source links, invalid import recovery, escaped hostile labels,
unverified import labels, mobile layout, keyboard focus, fetch failure/reload and
access to the existing Test Builder. Screenshots are retained beside the proof.
This is browser execution against real stored evidence, not live model-quality or
provider verification. Keyboard checks are not a complete accessibility audit.

Deterministic regressions cover missing versus zero, historical schema handling,
all filter dimensions, canonical condition comparison, offload/operational
condition differences, fixture-variant segregation, malformed/oversized imports,
links and recorded score scales. Visual review found and corrected mobile
revision wrapping and the reasoning display denominator. These were presentation
defects in the draft; underlying scores and raw files were never changed.

The [preservation proof](../benchmarks/verification/capability-dashboard-2026-12-13/preservation.json)
and adjacent reproduction script compare against merged main, including actual
raw bytes in a fresh process. Catalog metadata identifies the committed generator
source revision. Reproduction retains the previously published supplemental
Qwen3-4B card directory; it does not activate that model for ordinary evaluations.

Production llama.cpp PID1272 and Ollama PID1395 remained running. Experimental
qwen4-mini, bml-mini-eval and bml-reasoning-campaign services remained inactive.
No service settings, routing or applications were changed. Temporary browser and
preview resources were closed.

## Remaining limitations and destination

- No linked process RAM, thermal or SSD telemetry exists in this catalog. Declared
  host capacity and measured cache storage are shown separately from consumption.
- Sparse trials, missing legacy identities/methodology and observed-only deployment
  provenance limit comparisons. No new confidence interval or ranking is invented.
- The approximately 8.1 MiB catalog is loaded lazily as one static snapshot. Import
  limits protect the viewer; this does not establish scalability to arbitrary
  future catalogs or mobile-browser memory envelopes.
- Repository raw links require network/repository access; paths remain visible for
  local offline inspection. Snapshot browsing is not live model availability.
- Browser automation was executed in Chromium on the Mini, not a cross-browser or
  complete WCAG audit. Inference execution code was regression-tested, not rerun
  across every browser/model/provider combination.

The next package is **WP3 — BML knowledge curation gauntlet**, requiring its own
coverage/requirements review. WP2 adds no gauntlet and does not authorize routing,
autonomous responsibility or WP3 implementation. Final PRs remain for human
review and are not automatically merged.
