#!/usr/bin/env node
import {createHash} from "node:crypto";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync, readFileSync, openSync, writeSync, fsyncSync, closeSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { buildNodeRunner } from "./node-runner-build.mjs";
import { browserAiArtifactBasename, cardsDirFromArgs, formatBrowserAiSummary,
  parseBrowserAiCliArgs, uniqueArtifactPath } from "./browser-ai-benchmark-cli-lib.mjs";
import { loadModelCardInventory } from "./model-card-inventory.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const usage = `Usage: pnpm benchmark:node-ai -- [options]

  --quiet                Suppress verbose summary; print compact result and evidence paths
  --skip-catalog         Defer catalog generation to plan orchestrator
  --revision <sha>      Source revision captured by plan orchestrator
  --machine <label>       Artifact machine label (default: hostname)
  --cards-dir <path>      Model-card folder (default: testing)
  --candidate <id|all>    Candidate selector within folder (default: all)
  --test <name>           production|advanced|reasoning|t1|t2|all
  --reasoning-selection <json>  Prefer declarative reasoning selection in plans
  --budget <value>        positive integer|all (constrained defaults)
  --cached                Reuse the Transformers.js/native cache (default)
  --runtime-config <file> Operator-selected loopback llama.cpp profile (Node only)
  --executor <mode>       native|arcanai (default arcanai; native available for regression comparison)
  --live-wikipedia        Add the unranked live smoke; requires one candidate
  --timeout-ms <number>   Reserved for parity with browser CLI
  --output-dir <path>     Run artifact directory

Headless Node cold-cache clearing is not defined yet; --cold is rejected.
Vision qualification is skipped in the initial Node runner.
`;


function refreshModelRuntimeCatalog(commit, additionalCardsDir) {
  const script = path.resolve(root, "scripts/export-model-capability-catalog.mjs");
  const result = spawnSync(process.execPath, [script, "--source-revision", commit, ...(additionalCardsDir ? ["--additional-cards-dir", additionalCardsDir] : [])], {
    cwd: root, encoding: "utf8",
  });
  if (result.status !== 0)
    throw new Error(`Benchmark artifact was written, but model-runtime catalog materialization failed: ${result.stderr.trim()}`);
  if (result.stdout.trim()) process.stdout.write(`${result.stdout.trim()}\n`);
}

function gitCommit() {
  const result = spawnSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`Unable to resolve Git commit: ${result.stderr.trim()}`);
  return result.stdout.trim();
}

async function main() {
  const cliArgs = process.argv.slice(2);
  let externalRuntime;
  const externalIndex = cliArgs.indexOf("--runtime-config");
  if (externalIndex >= 0) {
    const filename = cliArgs[externalIndex + 1];
    if (!filename || filename.startsWith("--")) throw new Error("--runtime-config requires a file");
    externalRuntime = JSON.parse(readFileSync(path.resolve(root, filename), "utf8"));
    cliArgs.splice(externalIndex, 2);
  }
  let executor = "arcanai";
  const index = cliArgs.indexOf("--executor");
  if (index >= 0) {
    executor = cliArgs[index + 1];
    if (!["native", "arcanai"].includes(executor)) throw new Error("--executor must be native or arcanai.");
    cliArgs.splice(index, 2);
  }
  const cardsDir = cardsDirFromArgs(cliArgs, "testing");
  const inventory = loadModelCardInventory(root, cardsDir);
  const options = parseBrowserAiCliArgs(cliArgs, {
    machine: os.hostname().split(".")[0],
    outputDir: "docs/benchmarks/runs",
    cardsDir,
  }, inventory);
  if (options.help) { process.stdout.write(usage); return; }
  if (options.cacheMode === "cold") throw new Error("Headless Node cold-cache clearing is not defined yet. Use --cached.");
  if (options.headful) throw new Error("--headful is browser-only and is not valid for benchmark:node-ai.");
  if (options.profileDir !== ".artifacts/browser-ai-benchmark-profile")
    throw new Error("--profile-dir is browser-only and is not valid for benchmark:node-ai.");
  if (options.port !== 0) throw new Error("--port is browser-only and is not valid for benchmark:node-ai.");

  const commit = options.revision ?? gitCommit();
  const bundle = await buildNodeRunner(root, cardsDir);
  const { runNodeBenchmark } = await import(`${pathToFileURL(bundle).href}?v=${Date.now()}`);
  const abort=new AbortController();
  const cancel=()=>abort.abort();
  let journal;
  const journalDirectory=path.resolve(root,options.outputDir);
  let journalPath;
  if(options.test==="reasoning") {
    mkdirSync(journalDirectory,{recursive:true});
    journalPath=uniqueArtifactPath(journalDirectory,"reasoning-journal-"+Date.now()+"-"+process.pid+".jsonl",existsSync);
    journal=openSync(journalPath,"wx");
    writeSync(journal,JSON.stringify({recordedAt:new Date().toISOString(),event:"run-start",benchmarkRevision:commit,machine:options.machine,candidate:options.candidate,cardsDir,runtimeProfileDigest:externalRuntime?createHash("sha256").update(JSON.stringify(externalRuntime)).digest("hex"):null,reasoningSelection:options.reasoningSelection??{},purpose:options.purpose??"discovery",budget:options.budget})+"\n");fsyncSync(journal);
    process.on("SIGTERM",cancel);process.on("SIGINT",cancel);
  }
  let artifact;
  try { artifact = await runNodeBenchmark({
    cards: inventory.cards,
    ...(externalRuntime ? { externalRuntime } : {}),
    executor,
    purpose: options.purpose, selectedCases: options.selectedCases,
    reasoningSelection:options.reasoningSelection,signal:abort.signal,
    ...(journal===undefined?{}:{onEvidence:(entry)=>{writeSync(journal,JSON.stringify({recordedAt:new Date().toISOString(),...entry})+"\n");fsyncSync(journal);}}),
    candidate: options.candidate,
    test: options.test,
    budget: options.budget,
    machine: options.machine,
    benchmarkRevision: commit,
    liveWikipedia: options.liveWikipedia,
    progress: (message) => process.stdout.write(`  ${message}\n`),
  }); } catch(error) {
    if(journal!==undefined){writeSync(journal,JSON.stringify({recordedAt:new Date().toISOString(),event:"run-failed",message:error instanceof Error?error.message:String(error)})+"\n");fsyncSync(journal);}throw error;
  } finally {if(journal!==undefined)closeSync(journal);process.off("SIGTERM",cancel);process.off("SIGINT",cancel);}
  if(journalPath)artifact.evidenceJournal={path:path.relative(root,journalPath),publication:"append-only durable invocation/generation prefix"};

  const outputDir = path.resolve(root, options.outputDir);
  mkdirSync(outputDir, { recursive: true });
  const basename = browserAiArtifactBasename({ timestamp: new Date(), machine: `${options.machine}-${executor}`, commit,
    model: artifact.candidates.length === 1 ? artifact.candidates[0].candidateId : undefined });
  const artifactPath = uniqueArtifactPath(outputDir, basename, existsSync);
  writeFileSync(artifactPath, `${JSON.stringify(artifact, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  const summary = formatBrowserAiSummary(artifact, { machine: options.machine, commit });
  const summaryPath = artifactPath.replace(/\.json$/, ".md");
  writeFileSync(summaryPath, summary, { encoding: "utf8", flag: "wx" });
    if (!options.skipCatalog) refreshModelRuntimeCatalog(commit, externalRuntime ? cardsDir : undefined);
  if (options.quiet) {
    for (const candidate of artifact.candidates)
      process.stdout.write(`Result: ${candidate.candidateId} | ${candidate.validity ?? (candidate.reasoningGauntlet ? "reasoning evidence" : "unavailable")} | ${candidate.failures.length} failures\n`);
    process.stdout.write(`Artifact: ${path.relative(root, artifactPath)}\nSummary: ${path.relative(root, summaryPath)}\n`);
  } else process.stdout.write(`\n${summary}\nArtifact: ${path.relative(root, artifactPath)}\nSummary: ${path.relative(root, summaryPath)}\n`);
  if (artifact.candidates.some(candidate => candidate.reasoningGauntlet?.observations.some(o => o.failure || o.completionStatus.startsWith("unexecuted")) || candidate.validity === "RUNTIME_BLOCKED" || candidate.validity === "INVALID_INTEGRATION" || Object.values(candidate.advancedAgent?.budgets ?? {}).some(budget => budget.status === "failed"))) process.exitCode = 1;
}

main().catch((error) => {
  process.stderr.write(`Node AI benchmark failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});
