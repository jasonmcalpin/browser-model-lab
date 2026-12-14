#!/usr/bin/env node
import {buildNodeRunner} from "./node-runner-build.mjs";
import {pathToFileURL} from "node:url";
import {reasoningDefinition,reasoningPreview} from "./reasoning-plan-lib.mjs";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadModelCardInventory } from "./model-card-inventory.mjs";
import { expandEvaluationPlan, readEvaluationPlan } from "./evaluation-plan-lib.mjs";
import { loadVisionFixtures } from "./vision-fixture-lib.mjs";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const usage = "Usage: pnpm benchmark:plan -- --plan plans/example.json [--dry-run]\n       pnpm benchmark:plan -- --list | --validate-fixtures\nExecution options live in the plan; --dry-run previews the workload without loading models.";
function args(argv) {
  const options = { dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const item = argv[i];
    if (item === "--") continue;
    if (item === "--validate-fixtures") { options.validateFixtures = true; continue; }
    if (item === "--list") { options.list = true; continue; }
    if (item === "--dry-run") { options.dryRun = true; continue; }
    if (item === "--help" || item === "-h") { options.help = true; continue; }
    if (item === "--plan") {
      const file = argv[++i];
      if (!file || file.startsWith("--")) throw new Error("--plan requires a filename.");
      options.plan = file;
      continue;
    }
    throw new Error("Unknown argument: " + item + ". Supply run settings inside the plan.");
  }
  if (!options.help && !options.list && !options.validateFixtures && !options.plan) throw new Error("--plan is required.");
  return options;
}
function runProcess(command, commandArgs) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, { cwd: repo, stdio: "inherit" });
    child.on("error", reject);
    child.on("close", code => resolve(code ?? 1));
  });
}
function planArguments(job, p, machine, visionCases, sourceRevision) {
  const options = [
    "--machine", machine,
    "--cards-dir", p.cardsDir,
    "--candidate", job.model,
    "--test", job.suite,
    "--cached",
    "--quiet",
    "--skip-catalog",
    "--revision", sourceRevision,
  ];
  if (job.runtime === "browser" && p.execution.cache === "cold")
    options[options.indexOf("--cached")] = "--cold";
  if (job.runtime === "browser" && p.execution.mode === "headful") options.push("--headful");
  if (job.suite !== "production" && job.suite !== "vision") options.push("--budget", String(job.parameters.maxNewTokens ?? 256));
  if (job.suite === "vision") options.push("--vision-cases", JSON.stringify(visionCases));
  if (p.purpose) options.push("--purpose", p.purpose);
  if (p.reasoning) options.push("--reasoning-selection", JSON.stringify(p.reasoning));
  if (p.cases) options.push("--cases", p.cases.join(","));
  if (p.execution.runtimeConfig) options.push("--runtime-config", p.execution.runtimeConfig);
  if (p.output.directory) options.push("--output-dir", p.output.directory);
  if (job.runtime === "browser") {
    if (p.execution.timeoutMs !== undefined) options.push("--timeout-ms", String(p.execution.timeoutMs));
    if (p.execution.profileDir !== undefined) options.push("--profile-dir", p.execution.profileDir);
    if (p.execution.port !== undefined) options.push("--port", String(p.execution.port));
  }
  return options;
}
async function main() {
  const options = args(process.argv.slice(2));
  if(options.validateFixtures){const bundle=await buildNodeRunner(repo,"testing",path.join(repo,".artifacts/reasoning-validation"),"src/benchmark/gauntlets/reasoning/replay.ts");const module=await import(pathToFileURL(bundle).href);process.stdout.write(JSON.stringify(module.verifyFixtureInventory(),null,2)+"\n");return;}
  if (options.list) { process.stdout.write(JSON.stringify({gauntlets: JSON.parse(readFileSync(path.join(repo,"gauntlets/index.json"),"utf8")), reasoning:reasoningDefinition, resources:{plans:readdirSync(path.join(repo,"plans")).filter(n=>n.endsWith(".json")).sort(), runtimeProfiles:readdirSync(path.join(repo,"experiments"),{recursive:true}).filter(n=>/runtime[^/]*\.json$/.test(n)).sort()}},null,2)+"\n"); return; }
  if (options.help) { process.stdout.write(usage + "\n"); return; }
  const plan = readEvaluationPlan(repo, options.plan);
  const machine = plan.execution.machine ?? os.hostname().split(".")[0];
  const git = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repo, encoding: "utf8" });
  if (git.status !== 0) throw new Error("Unable to capture source revision.");
  const sourceRevision = git.stdout.trim();
  const inventory = loadModelCardInventory(repo, plan.cardsDir);
  const expanded = expandEvaluationPlan(plan, inventory.candidateIds);
  const definition = plan.suites.includes("reasoning") ? reasoningDefinition : JSON.parse(readFileSync(path.join(repo, "generated/test-definitions/src/benchmark/fixtures/evaluation-policy.json"), "utf8"));
  const runtimeProfile = plan.execution.runtimeConfig
    ? JSON.parse(readFileSync(path.join(repo, plan.execution.runtimeConfig), "utf8")) : null;
  if (runtimeProfile) {
    const endpoint = new URL(runtimeProfile.endpoint);
    if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
      throw new Error("Runtime profile endpoint must not contain credentials, queries or fragments.");
    if (!Number.isSafeInteger(runtimeProfile.context) || runtimeProfile.context < definition.requiredContextTokens)
      throw new Error(`Runtime context must be at least ${definition.requiredContextTokens} for ${definition.id}.`);
  }
  if(plan.suites.includes("tests")) {
    const {executeTestPlan}=await import("./run-test-card-evaluation.mjs");
    for(const job of expanded.jobs) {
      const preview=await executeTestPlan({plan:options.plan,candidate:job.model,budget:job.parameters.maxNewTokens,preview:true});
      job.blocked.push(...preview.knownIncompatibilities);
      process.stdout.write(JSON.stringify({testSelection:preview},null,2)+"\n");
    }
    expanded.blocked=expanded.jobs.filter(j=>j.blocked.length).length;expanded.runnable=expanded.count-expanded.blocked;
  }
  if (plan.suites.includes("reasoning")) {
    for (const job of expanded.jobs) for (const problem of reasoningPreview(plan.reasoning, runtimeProfile, job.parameters.maxNewTokens).knownIncompatibilities) job.blocked.push(problem);
    expanded.blocked=expanded.jobs.filter(job=>job.blocked.length).length;expanded.runnable=expanded.count-expanded.blocked;
  }
  const visionCases = plan.suites.includes("vision") ? loadVisionFixtures(repo, expanded.visionFixtures) : [];
  process.stdout.write(JSON.stringify({
    evaluation: { id: definition.id, revision: definition.revision, requiredContextTokens: definition.requiredContextTokens,
      budgets: definition.budgets, scorerRevision:definition.scorerRevision, generatorRevision:definition.generatorRevision },
    ...(runtimeProfile ? { runtimeProfile: { configurationId: runtimeProfile.configurationId,
      model: runtimeProfile.model, plugin: runtimeProfile.plugin, inspection: runtimeProfile.inspection,
      context: runtimeProfile.context, inference: runtimeProfile.inference,capacity:runtimeProfile.capacity??null,timeouts:runtimeProfile.timeouts??null,
      provenance: "Declared profile; endpoint observations are collected during execution." } } : {}),
    ...(plan.suites.includes("reasoning") ? {reasoning:reasoningPreview(plan.reasoning,runtimeProfile,0)} : {}),
    id: expanded.planId, digest: expanded.digest, jobs: expanded.count,
    runnable: expanded.runnable, blocked: expanded.blocked,
    purpose:plan.purpose??(plan.suites.includes("reasoning")?"discovery":"qualification"),
    models:inventory.cards.map(card=>({candidateId:card.candidate.id,modelId:card.candidate.modelId,revision:card.candidate.revision,dtype:card.candidate.dtype,maxContextTokens:card.candidate.maxContextTokens??null})),
    machine, matrix: plan.matrix, suites: plan.suites, runtimes: plan.execution.runtime,
  }, null, 2) + "\n");
  if (!options.dryRun) process.stdout.write(`Starting ${expanded.count} evaluations on ${machine}. Details retained in benchmark artifacts.\n`);
  for (const job of (options.dryRun ? expanded.jobs : []))
    process.stdout.write(`${job.id} ${job.model} ${job.runtime} ${job.suite} ${JSON.stringify(job.parameters)} trial=${job.trial}${job.blocked.length ? " BLOCKED: " + job.blocked.join("; ") : ""}\n`);
  if (options.dryRun) {
    process.stdout.write("DRY RUN — no models loaded. Remove --dry-run to execute this plan.\n");
    return;
  }
  if (expanded.blocked) throw new Error("Execution refused: " + expanded.blocked +
    " jobs cannot be represented by the current runners. Remove unsupported dimensions or implement that suite.");
  const startedAt = new Date().toISOString();
  const results = [];
  const reportDir = path.resolve(repo, "docs/benchmarks/plans");
  mkdirSync(reportDir, { recursive: true });
  for (const [index, job] of expanded.jobs.entries()) {
    process.stdout.write(`\n[${index + 1}/${expanded.count}] ${job.id} ${job.model} ${job.runtime} ${job.suite}\n`);
    const command = job.suite==="tests"?["--plan",options.plan,"--candidate",job.model,"--budget",String(job.parameters.maxNewTokens??256),"--job-id",job.id,"--repetition",String(job.trial)]:planArguments(job, plan, machine, visionCases, sourceRevision);
    const script = job.suite==="tests"?"scripts/run-test-card-evaluation.mjs":job.runtime === "node" ? "scripts/run-node-ai-benchmark.mjs" : "scripts/run-browser-ai-benchmark.mjs";
    const begun = Date.now();
    let exitCode = 1;
    let error;
    try { exitCode = await runProcess("node", [script, ...command]); }
    catch (failure) { error = failure instanceof Error ? failure.message : String(failure); }
    results.push({ id: job.id, exitCode, durationMs: Date.now() - begun,
      ...(error ? { error } : {}) });
    // Write a resumable evidence pointer after every attempt, including failed ones.
    writeFileSync(path.join(reportDir, plan.id + "-results.json"), JSON.stringify({
      schemaVersion: 1, planId: plan.id, planDigest: expanded.digest, startedAt,
      updatedAt: new Date().toISOString(), machine, sourceRevision,
      jobs: expanded.jobs, results, status: results.length === expanded.count ? "complete" : "partial",
    }, null, 2) + "\n");
  }
  const catalogArgs = ["scripts/export-model-capability-catalog.mjs", "--source-revision", sourceRevision,
    "--cards-dir", plan.execution.runtimeConfig ? "testing" : plan.cardsDir, "--runs-dir", plan.output.directory ?? "docs/benchmarks/runs"];
  if (plan.execution.runtimeConfig) catalogArgs.push("--additional-cards-dir", plan.cardsDir);
  const catalogExit = plan.output.publishCatalog ? await runProcess("node", catalogArgs) : 0;
  if (catalogExit !== 0 || results.some(result => result.exitCode !== 0)) process.exitCode = 1;
  process.stdout.write(`Plan complete: ${results.filter(x => x.exitCode === 0).length}/${results.length} successful jobs.\n`);
}
main().catch(error => {
  process.stderr.write("Evaluation plan failed: " + (error instanceof Error ? error.message : String(error)) + "\n");
  process.exitCode = 1;
});
