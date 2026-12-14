import path from "node:path";
import { build } from "vite";

export async function buildNodeRunner(root, cardsDir, outDir = path.resolve(root, ".artifacts/node-ai-runner"), entry = "src/benchmark/nodeBenchmarkMain.ts") {
  const previous = process.env.BML_CARDS_DIR;
  process.env.BML_CARDS_DIR = cardsDir;
  try { await build({
    configFile: path.resolve(root, "vite.config.ts"),
    logLevel: "error",
    build: {
      ssr: path.resolve(root, entry),
      outDir,
      emptyOutDir: true,
      target: "node22",
      rollupOptions: { output: { entryFileNames: "node-benchmark.mjs" } },
    },
  }); } finally {
    if (previous === undefined) delete process.env.BML_CARDS_DIR;
    else process.env.BML_CARDS_DIR = previous;
  }
  return path.join(outDir, "node-benchmark.mjs");
}
