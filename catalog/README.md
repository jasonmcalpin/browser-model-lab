> Current integrity, configuration and provenance contract: [benchmark integrity correction](../docs/BENCHMARK-INTEGRITY.md). Historical examples retain their original evaluation conditions.

# Model Runtime Catalog

`model-runtime-catalog.json` is a generated materialized view over BML model cards and immutable benchmark artifacts.

Do not hand-edit the catalog.

Regenerate it with:

```sh
pnpm benchmark:catalog:materialize -- --additional-cards-dir experiments/mini-comparison/qwen3-4b
```

Successful browser and Node benchmark CLI runs normally regenerate it automatically.
Plans with `output.publishCatalog: false` deliberately leave this global view untouched.
After adding their raw artifacts, run the materialization command above before
`pnpm benchmark:catalog:check`; it uses the same card selection as CI.
This refreshes derived state only and does not rerun inference or rescore evidence.

The catalog contains one record per effective execution profile:

```text
model + revision
+ engine + engine version
+ host
+ accelerator
+ dtype
+ protocol profile
```

Machine/hardware is observation metadata rather than profile identity. Performance measurements remain grouped by machine.

Raw benchmark artifacts under `docs/benchmarks/runs/` remain authoritative evidence. Current model cards define the executable runtime/protocol configuration exposed by the catalog. If historical evidence was collected under an older configuration, the catalog marks that qualification `stale-config` until matching evidence exists.

The catalog is replaceable derived state intended for consumers that need the current qualification view without reading benchmark internals.
