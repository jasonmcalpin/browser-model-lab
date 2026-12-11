> Current integrity, configuration and provenance contract: [benchmark integrity correction](BENCHMARK-INTEGRITY.md). Historical examples retain their original evaluation conditions.

# Local llama.cpp evaluation

The Node runner can evaluate an explicitly configured loopback llama.cpp service through ArcanAI's existing `openai-compatible` provider plugin. BML owns its runtime-client integration, benchmark fixtures, scoring, evidence and catalog projection. It does not implement inference, HTTP generation transport, SSE parsing, or a model-specific tool parser.

The ArcanAI dependency is pinned to `89f555320a485d6db1089070fb1aec3831813c83`. Browser and existing Node Transformers.js execution remain the defaults. Node SSR builds use the same host-selected Vite model-card manifest as the browser.

## Configuration

External model cards use schema version 4 (`schemas/external-model-card.schema.json`) and live in explicitly selected experiment directories. Version 3 browser cards retain their existing contract. A version 4 card declares model identity/revision/quantization, an external backend (`cpu`, `vulkan`, or `hybrid`), and a declarative compatibility profile with runtime kind `external`. Endpoints and credentials do not belong in cards. External cards cannot be loaded by the Transformers.js model loader.

Operator-owned runtime JSON files declare `endpoint`, deployment `model`, `engine: "llama-cpp"`, exact 40-character `engineVersion` commit, `accelerator`, `context: 4096`, `configurationId`, and effective `inference` settings. Optional `hardware` records measurement provenance. The operator must configure the service to match this declaration; discovery verifies the model ID, not all server launch settings. The Mini launcher consumes these same profiles to keep launch settings consistent. Runtime configuration files belong outside the selected cards directory.

Only `http://127.0.0.1:<port>/v1/` is accepted. Credentials, URL queries/fragments and redirects are rejected. Remote/hosted endpoints require a separately reviewed extension. No external service is installed or started by BML.

```sh
pnpm benchmark:plan -- --plan plans/mini-qwen4-cpu-production.json --dry-run
pnpm benchmark:plan -- --plan plans/mini-qwen4-cpu-production.json
pnpm benchmark:plan -- --plan plans/mini-qwen4-cpu-advanced.json
```

Plans select `execution.runtime: ["node"]` and `execution.runtimeConfig` (a repository-relative JSON path). Direct CLI execution accepts `--runtime-config <file>`. External execution requires ArcanAI. Qwen4 model data and CPU, hybrid, Vulkan, and speculative profiles are under `experiments/qwen4-mini/`; each has production and advanced plans. The production cap remains 256 tokens. Advanced plans retain 256/512/768 budgets and existing fixture trial policies. Scorers and semantic tasks are unchanged.

## Evidence and compatibility limits

External artifacts use schema version 15. Historical version 13/14 files are not rewritten. Artifacts identify llama.cpp, its exact commit, effective settings, hardware and accelerator, without claiming a Transformers.js inference engine. Catalog profile identity includes the runtime configuration and a digest of context/inference settings, separating offload/speculation changes even when a configuration ID is reused.

A nonempty terminal assistant response with provider finish reason `stop` maps to BML’s final turn when no tool call was produced. Token-limit output does not become a completed final turn.

Native tool calls and their receipt IDs survive multi-turn BML tool execution. Canonical JSON tool turns already accepted by BML are projected into provider history with adapter-owned call IDs; original provider output is retained. ArcanAI owns provider tool parsing; BML projects the normalized result onto its canonical tool turn. Native provider results are retained alongside normalized tool evidence. Transport errors, malformed provider responses, unsupported controls and timeouts fail as infrastructure/adapter problems rather than being scored as incorrect answers. Existing BML failure records use their `runtime` class plus an explicit `RESOURCE_FAILURE` or `ADAPTER_FAILURE` message. Model output that successfully reaches a scorer retains the existing model-failure classification.

This integration is text-only and supports one tool call per benchmark turn. External profiles must preserve roles and use native tool schemas. Provider controls are limited to the plugin's supported temperature, top-p, token limit and native tool schemas. Unsupported extra sampling controls fail visibly. The transport enforces a 180-second total deadline and a 90-second idle deadline per request. Request reasoning overrides cannot conflict with the server profile. This experiment disables thinking in the server template; reasoning tasks therefore measure that execution profile, not unrestricted thinking mode.

Initialization and reload timings measure endpoint discovery, not model loading or cache eviction. Streaming TTFT observes the first text/reasoning/tool event; a tool-only response can expose its event only after complete parsing. Token throughput uses provider output-token usage over BML request duration, including prompt processing. Model RAM, GPU memory, SSD and thermal diagnostics belong to operational evidence; missing measurements remain unknown. No vision, long-context, concurrent load, cold model-load, or consumer integration qualification is implied.

The existing catalog materializer accepts `--additional-cards-dir` to include an experiment's declarations while preserving the normal browser inventory. External plans use this automatically. A manual refresh is:

```sh
pnpm benchmark:catalog:materialize -- --additional-cards-dir experiments/qwen4-mini/cpu
```

Raw run artifacts remain authoritative. A healthy endpoint, passing adapter tests, or a completed benchmark command does not establish model quality or production readiness; inspect the recorded validity, failures, scores and coverage.

Known invalid runs are listed by exact artifact path, failure classification and evidence-backed reason in `catalog/evidence-exclusions.json`. The catalog generator reports these exclusions and omits them from model qualification; raw artifacts are never edited. This records integration failures, not alternative model scoring criteria.
