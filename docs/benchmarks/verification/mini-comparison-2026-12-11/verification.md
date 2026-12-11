# Verification evidence

| Claim / command | Status | Evidence |
| --- | --- | --- |
| PR #32 merged; head and merge `verify` CI succeeded | Verified | `prerequisites.json`, linked Actions jobs; no enforced required contexts/rulesets observed |
| `npx --yes pnpm@10.15.0 install --frozen-lockfile` | Verified | Existing pinned lockfile unchanged; ArcanAI `315445676841d31142acb9de9e9e4aab5ab45014` |
| Focused provider/diagnostic tests | Verified | `focused-tests.log`: 8 tests in 2 files |
| Receipt integration before matrix | Verified | `live-integrity.json`: B3/B5/B6 wire histories, IDs, exact receipts, context and immutable snapshots |
| `pnpm typecheck` | Verified | `typecheck.log`, exit 0 |
| `pnpm test` | Verified | `test.log`: 43 Node tests and 80 Vitest tests passed |
| `pnpm build` | Verified | `build.log`, TypeScript/Vite exit 0 |
| JSON Schema validation | Verified | `schema-validation.json`: 27 documents |
| Existing plan `--dry-run` | Verified | `plan-validation.json`, `plan-previews.log`: 10 plans / 20 jobs |
| Installed artifact bytes | Verified locally | `final-artifact-hashes.json`: all 4 files match expected hashes; not deployment attestation |
| Historical raw preservation | Verified | `historical-preservation.json`: all 67 raw JSON files match merged main |
| Qwen3 corrected runtime controls | Verified operationally | `rerun-qwen3/operations.json`: all 18 argv comparisons match for each process before inference |
| Catalog reproducibility | Verified | `catalog-reproducibility.json`: identical bytes on repeat export, 43 profiles, 20 reference profiles, 12 exclusions |
| Native tool history and recovery after batch failure | Verified in diagnostic | `wire-analysis.json`, `wire-native.json`: correlated IDs, unsupported two-search batch, subsequent READY |
| Experimental cleanup / production availability | Verified | `final-host-state.json`: original bytes restored, experimental units stopped, production PID 1272 and health retained |
| Python compilation / JS syntax / source-config-report whitespace check | Verified | Executed after helper corrections; no source errors; verbatim raw `.log` output excluded from style checks, see `whitespace-check.json` |
| All 20 benchmark jobs successfully scored | Failed / unsupported | 17 completed suite paths; 3 thinking advanced ADAPTER_FAILUREs. Three completed 4B advanced paths stop at gates; B1–B8 unmeasured |
| Exact reasoning-token split / first reasoning TTFT | Unavailable | Native usage lacks split counts; pinned provider omits reasoning deltas; raw diagnostic SSE preserved |
| Cold model loading, energy, throttling, concurrent-load capacity | Not verified | Warm-cache sequential baseline only |
| Independently verified running deployment identity | Not verified | Catalog remains provenance-limited; hashes/argv/HTTP observations do not become trusted attestation |

The initial eight Qwen3 attempts remain immutable and excluded for documented
operator provenance mismatch. The reference cohort contains their eight actual
v2 replacements, not rewritten scores. Raw artifacts, generated summaries and
the evaluation index distinguish all 28 attempts. Benchmark quality failures,
output constraints and adapter failures are separate from passing software checks.
