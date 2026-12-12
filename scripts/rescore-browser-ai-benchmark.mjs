#!/usr/bin/env node
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { CURRENT_PRODUCTION_SCORER_REVISION, rescoreProductionFitness } from "./browser-ai-rescore-lib.mjs";
import { buildNodeRunner } from "./node-runner-build.mjs";
import { formatBrowserAiSummary } from "./browser-ai-benchmark-cli-lib.mjs";

const args = process.argv.slice(2).filter(arg => arg !== "--");
const reasoning = args.includes("--reasoning");
const advanced = args.includes("--advanced"), verify = args.includes("--verify");
const sources = args.filter(arg => !["--advanced", "--verify", "--reasoning"].includes(arg));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
async function main() {
  if(reasoning){
    if(!verify||advanced||!sources.length)throw new Error("Use --reasoning --verify <artifact.json> to replay the recorded current reasoning contract without inference");
    const bundle=await buildNodeRunner(root,"testing",path.join(root,".artifacts/reasoning-replay"),"src/benchmark/gauntlets/reasoning/replay.ts");
    const {verifyReasoningArtifact}=await import(pathToFileURL(bundle).href);
    for(const source of sources){const artifact=JSON.parse(readFileSync(path.resolve(source),"utf8"));process.stdout.write(JSON.stringify({artifact:source,...verifyReasoningArtifact(artifact)})+"\n");}return;
  }
  if (!sources.length || (!advanced && verify)) throw new Error("Usage: pnpm benchmark:browser-ai:rescore -- [--advanced [--verify]] <artifact.json> [artifact.json ...]");
  let rescoreAdvancedArtifact;
  if (advanced) {
    const bundle = await buildNodeRunner(root, "testing", path.join(root, ".artifacts/advanced-rescore"), "src/benchmark/advancedRescore.ts");
    ({rescoreAdvancedArtifact} = await import(pathToFileURL(bundle).href));
  }
  const revision = spawnSync("git", ["rev-parse", "HEAD"], {cwd: root, encoding: "utf8"});
  if (advanced && revision.status !== 0) throw new Error("Unable to establish scoring source revision");
  const policy = JSON.parse(readFileSync(path.join(root, "src/benchmark/fixtures/evaluation-policy.json"), "utf8"));
  for (const source of sources) {
    const sourcePath = path.resolve(source), bytes = readFileSync(sourcePath);
    const artifact = JSON.parse(bytes.toString("utf8")), parsed = path.parse(sourcePath);
    if (advanced) {
      const destination = path.join(parsed.dir, `${parsed.name}.advanced-rescored-${policy.scorerRevision}.json`);
      const digest = createHash("sha256").update(bytes).digest("hex");
      let existing;
      if (existsSync(destination)) {
        existing = JSON.parse(readFileSync(destination, "utf8"));
        if (existing.rescoreEvidence?.sourceSha256 !== digest || existing.rescoreRevision !== policy.scorerRevision)
          throw new Error("Existing derived artifact has a different source digest or scorer contract");
      }
      if (verify && !existing) throw new Error("No derived artifact exists for verification: " + destination);
      const evidence = existing ? {
        sourceArtifact: existing.rescoreEvidence.sourceArtifact, sourceSha256: digest,
        scoringSourceRevision: existing.rescoreEvidence.scoringSourceRevision, rescoredAt: existing.rescoredAt,
      } : {
        sourceArtifact: path.relative(root, sourcePath).replaceAll(path.sep, "/"), sourceSha256: digest,
        scoringSourceRevision: revision.stdout.trim(), rescoredAt: new Date().toISOString(),
      };
      const derived = await rescoreAdvancedArtifact(artifact, evidence);
      const serialized = JSON.stringify(derived, null, 2) + "\n";
      if (existing) {
        if (serialized !== readFileSync(destination, "utf8")) throw new Error("Deterministic rescoring differs from retained artifact; inspect/version the contract");
        process.stdout.write(`Verified existing rescored artifact: ${path.relative(root, destination)}\n`);
      } else {
        writeFileSync(destination, serialized, {flag: "wx"});
        writeFileSync(destination.replace(/\.json$/, ".md"), formatBrowserAiSummary(derived, {machine: derived.machine, commit: derived.benchmarkRevision}), {flag: "wx"});
        process.stdout.write(`Rescored artifact: ${path.relative(root, destination)}\n`);
      }
    } else {
      const candidates = artifact.candidates.map(candidate => candidate.productionFitness
        ? {...candidate, productionFitness: rescoreProductionFitness(candidate.productionFitness)} : candidate);
      const derived = {...artifact, candidates, derivedFrom: path.basename(sourcePath), rescoredAt: new Date().toISOString(),
        rescoreRevision: CURRENT_PRODUCTION_SCORER_REVISION, originalManifest: artifact.manifest ?? null};
      let destination = path.join(parsed.dir, `${parsed.name}.rescored.json`);
      for (let suffix = 2; existsSync(destination); suffix++) destination = path.join(parsed.dir, `${parsed.name}.rescored-${suffix}.json`);
      writeFileSync(destination, JSON.stringify(derived, null, 2) + "\n", {flag: "wx"});
      process.stdout.write(`Rescored artifact: ${destination}\n`);
    }
  }
}
main().catch(error => {process.stderr.write(`Unable to rescore artifact: ${error instanceof Error ? error.message : String(error)}\n`);process.exitCode = 1;});
