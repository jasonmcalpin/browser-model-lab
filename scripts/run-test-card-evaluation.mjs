#!/usr/bin/env node
import {checkEngineeringCampaign} from "./engineering-campaign.mjs";
import {
  readFileSync,
  mkdirSync,
  openSync,
  writeSync,
  fsyncSync,
  closeSync,
  writeFileSync,
} from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import os from "node:os";
import { buildNodeRunner } from "./node-runner-build.mjs";
import { loadModelCardInventory } from "./model-card-inventory.mjs";
import { readEvaluationPlan } from "./evaluation-plan-lib.mjs";
import { loadTestSelection, readBoundedJson } from "./test-card-selection.mjs";
import { repositoryRoot } from "./test-card-inventory.mjs";
/** Execute one effective condition; benchmark:plan owns complete matrices and repetitions. */
export async function executeTestPlan({
  plan: filename,
  candidate = "all",
  budget,
  preview = false,
  jobId,
  repetition,
}) {
  const plan = readEvaluationPlan(repositoryRoot, filename);
  if((jobId===undefined)!==(repetition===undefined)||jobId!==undefined&&(!/^[a-f0-9]{16}$/.test(jobId)||!Number.isSafeInteger(Number(repetition))||Number(repetition)<1||Number(repetition)>100))throw new Error("Invalid execution job/repetition identity");
  const executionJob=jobId?{id:jobId,repetition:Number(repetition)}:undefined;
  if (plan.suites.length !== 1 || plan.suites[0] !== "tests")
    throw new Error("Test-card runner requires the tests suite");
  let frozenError,frozenCampaign;try{if(plan.tests.freeze)frozenCampaign=checkEngineeringCampaign(repositoryRoot,plan.tests.freeze,plan.id);}catch(error){if(!preview)throw error;frozenError=error.message;}
  const { selection } = loadTestSelection(plan.tests);
  const models = loadModelCardInventory(repositoryRoot, plan.cardsDir);
  const runtime = plan.execution.runtimeConfig
    ? readBoundedJson(repositoryRoot, plan.execution.runtimeConfig)
    : undefined;
  const source = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: repositoryRoot,
    encoding: "utf8",
  }).stdout.trim();
  const bundle = await buildNodeRunner(
    repositoryRoot,
    plan.cardsDir,
    resolve(repositoryRoot, ".artifacts/test-card-runner"),
  );
  const runner = await import(pathToFileURL(bundle).href + "?v=" + Date.now());
  const conditions = {
    selection,
    budget: Number(budget ?? plan.matrix?.maxNewTokens?.[0] ?? 256),
    purpose: plan.purpose ?? "diagnostic",
    runtime: runtime ? "external" : "node",
    ...(runtime ? { externalRuntime: runtime } : {}),
  };
  const effective = await runner.previewTestRun(conditions);
  if(frozenError)effective.knownIncompatibilities.push(frozenError);
  if (preview) return effective;
  if (effective.knownIncompatibilities.length)
    throw new Error(
      "UNSUPPORTED_EVALUATION: " + effective.knownIncompatibilities.join("; "),
    );
  const directory = resolve(
    repositoryRoot,
    plan.output.directory ?? "docs/benchmarks/runs",
  );
  mkdirSync(directory, { recursive: true });
  const name =
    "test-collection-" +
    new Date().toISOString().replaceAll(/[:.]/g, "-") +
    "-" +
    process.pid;
  const journalPath = resolve(directory, name + ".jsonl"),
    journal = openSync(journalPath, "wx"),
    abort = new AbortController();
  const append = (entry) => {
    writeSync(
      journal,
      JSON.stringify({ recordedAt: new Date().toISOString(), ...entry }) + "\n",
    );
    fsyncSync(journal);
  };
  const cancel = () => abort.abort();
  process.on("SIGINT", cancel);
  process.on("SIGTERM", cancel);
  let artifact;
  try {
    append({ event: "run-start", ...(frozenCampaign?{engineeringCampaign:frozenCampaign}:{}),plan, sourceRevision: source, effective, ...(executionJob?{executionJob}:{}) });
    artifact = await runner.runNodeTestCollection({
      ...conditions,
      cards: models.cards,
      candidate,
      machine: plan.execution.machine ?? os.hostname(),
      benchmarkRevision: source,
      signal: abort.signal,
      onEvidence: append,
      progress: console.log,
    });
    artifact.plan = { id: plan.id, definition: plan, ...(frozenCampaign?{engineeringCampaign:frozenCampaign}:{}), ...(executionJob?{executionJob}:{}) };
    artifact.evidenceJournal = {
      path: journalPath.replace(repositoryRoot + "/", ""),
      publication: "append-only durable prefix",
    };
  } catch (error) {
    append({ event: "run-failed", message: error.message });
    throw error;
  } finally {
    closeSync(journal);
    process.off("SIGINT", cancel);
    process.off("SIGTERM", cancel);
  }
  const file = resolve(directory, name + ".json");
  writeFileSync(file, JSON.stringify(artifact, null, 2) + "\n", { flag: "wx" });
  const lines = [
    "# Test collection observation",
    "",
    `Purpose: ${artifact.purpose}. Runtime: ${artifact.runtime}. Output allocation: ${artifact.budget}.`,
    "",
    "| Model | Test | Variant | Completion | Passed |",
    "| --- | --- | --- | --- | --- |",
  ];
  for (const c of artifact.candidates)
    for (const o of c.observations)
      lines.push(
        `| ${c.candidateId} | ${o.testId}@${o.testRevision} | ${o.variant} | ${o.completionStatus} | ${o.passed ?? "unmeasured"} |`,
      );
  writeFileSync(file.replace(/\.json$/, ".md"), lines.join("\n") + "\n", {
    flag: "wx",
  });
  console.log("Evidence: " + file);
  return artifact;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const args = process.argv.slice(2),
    options = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--") continue;
    if (a === "--dry-run") {
      options.preview = true;
      continue;
    }
    if (!["--plan", "--candidate", "--budget", "--job-id", "--repetition"].includes(a) || !args[i + 1])
      throw new Error("Unknown or incomplete argument " + a);
    options[a === "--job-id" ? "jobId" : a.slice(2)] = args[++i];
  }
  executeTestPlan(options)
    .then((value) => {
      if (options.preview) console.log(JSON.stringify(value, null, 2));
    })
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}
