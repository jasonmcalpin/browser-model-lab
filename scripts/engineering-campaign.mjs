import { readCardFilesSync } from "arcanai/node/cards";
import { loadModelCardInventory } from "./model-card-inventory.mjs";
/** Freeze/check campaign inputs using the established plan, card and repository-bound loaders. */
import { readFileSync, writeFileSync, realpathSync } from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readBoundedJson } from "./test-card-selection.mjs";
import { loadTestSelection } from "./test-card-selection.mjs";
import {
  readEvaluationPlan,
  expandEvaluationPlan,
} from "./evaluation-plan-lib.mjs";
const sha = (data) => createHash("sha256").update(data).digest("hex");
function content(root, file) {
  if (
    path.isAbsolute(file) ||
    file.split(/[\\/]/).some((p) => p === ".." || p === "")
  )
    throw Error("Unsafe frozen input path");
  const resolved = realpathSync(path.join(root, file));
  if (!resolved.startsWith(realpathSync(root) + path.sep))
    throw Error("Frozen input escapes repository");
  return readFileSync(resolved);
}
const modelSources = (root, directory) =>
  readCardFilesSync({ root, path: directory })
    .map((f) => path.relative(root, f.path).replaceAll("\\", "/"))
    .sort();
export function checkEngineeringCampaign(root, filename, planId) {
  const manifest = readBoundedJson(root, filename);
  if (
    manifest.schemaVersion !== 1 ||
    typeof manifest.revision !== "string" || !manifest.revision.trim() ||
    !manifest.files ||
    !Array.isArray(manifest.plans)
  )
    throw Error("Invalid engineering campaign manifest");
  if (planId && !manifest.plans.some((p) => p.id === planId))
    throw Error("Plan outside frozen engineering campaign");
  for (const [file, digest] of Object.entries(manifest.files))
    if (sha(content(root, file)) !== digest)
      throw Error("Frozen engineering input changed: " + file);
  for (const plan of manifest.plans) {
    if (plan.inventorySources) {
      const current = loadTestSelection(plan.tests, { root })
        .inventory.map((f) => f.source)
        .sort();
      if (JSON.stringify(current) !== JSON.stringify(plan.inventorySources))
        throw Error("Frozen test inventory membership changed: " + plan.id);
    }
    if (
      plan.modelSources &&
      JSON.stringify(modelSources(root, plan.cardsDir)) !==
        JSON.stringify(plan.modelSources)
    )
      throw Error("Frozen model inventory membership changed: " + plan.id);
  }
  return { ...manifest, manifestDigest: sha(content(root, filename)) };
}
/** Explicitly associated diagnostic campaigns are distinct from reference selection. */
export function engineeringCampaigns(root, filename = "experiments/engineering-lab/campaign.json") {
  const definition = readBoundedJson(root, filename);
  const campaigns = [
    { filename, kind: "reference", definition },
    ...(definition.diagnosticCampaigns ?? []).map((filename) => ({
      filename,
      kind: "diagnostic",
      definition: readBoundedJson(root, filename),
    })),
  ];
  const ids = new Set();
  for (const c of campaigns) {
    if (
      typeof c.definition.revision !== "string" ||
      !Array.isArray(c.definition.groups)
    )
      throw Error("Invalid engineering campaign definition");
    for (const group of c.definition.groups) {
      if (!Array.isArray(group.plans) || !group.plans.length)
        throw Error("Campaign requires explicit plans");
      for (const id of group.plans) {
        if (ids.has(id)) throw Error("Duplicate campaign plan identity");
        ids.add(id);
      }
    }
  }
  return campaigns;
}
export function freezeEngineeringCampaign(root, output, guidelinesRoot, definitionFile) {
  const campaigns = engineeringCampaigns(root, definitionFile),
    campaign = campaigns[0].definition;
  const listed = spawnSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard"],
    { cwd: root, encoding: "utf8" },
  );
  if (listed.status !== 0) throw Error("Cannot inventory source");
  const files = new Set(
    listed.stdout
      .trim()
      .split("\n")
      .filter(
        (f) =>
          /^(src\/|scripts\/|schemas\/|gauntlets\/|test-cards\/|generated\/test-|experiments\/engineering-lab\/reference\/|experiments\/engineering-lab\/[^/]+\.mjs$)/.test(
            f,
          ) && /\.(ts|tsx|mts|cts|json|mjs)$/.test(f),
      ),
  );
  for (const file of [
    "experiments/mini-comparison/operate.py",
    "package.json",
    "pnpm-lock.yaml",
    "vite.config.ts",
    campaigns[0].filename,
  ])
    files.add(file);
  for (const c of campaigns) files.add(c.filename);
  for (const file of campaign.additionalFrozenInputs ?? []) files.add(file);
  const plans = [];
  for (const source of campaigns)
    for (const group of source.definition.groups)
      for (const id of group.plans) {
        const file = "plans/" + id + ".json",
          plan = readEvaluationPlan(root, file);
        files.add(file);
        if (plan.execution.runtimeConfig) files.add(plan.execution.runtimeConfig);
        const models = modelSources(root, plan.cardsDir);
        for (const source of models) files.add(source);
        files.add(plan.tests.guidance);
        const { selection, inventory } = loadTestSelection(plan.tests, {
          root,
        });
        const sources = inventory.map((f) => f.source).sort();
        for (const source of sources) files.add(source);
        plans.push({
          id,
          cardsDir: plan.cardsDir,
          inventorySources: sources,
          modelSources: models,
          campaignRevision: source.definition.revision,
          campaignKind: source.kind,
          path: file,
          digest: sha(content(root, file)),
          jobs: expandEvaluationPlan(
            plan,
            loadModelCardInventory(root, plan.cardsDir).candidateIds,
          ).jobs,
          tests: plan.tests,
        });
        const guidance = selection.engineeringGuidance;
        for (const source of guidance?.sources ?? []) {
          const result = spawnSync(
            "git",
            ["show", source.revision + ":" + source.path],
            { cwd: guidelinesRoot, encoding: "utf8" },
          );
          if (
            result.status !== 0 ||
            result.stdout !== source.content ||
            sha(result.stdout) !== source.sha256
          )
            throw Error(
              "Guidance does not match frozen upstream Git object: " +
                source.path,
            );
        }
      }
  const revision = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).stdout.trim();
  const manifest = {
    schemaVersion: 1,
    revision: campaign.revision,
    implementationRevision: revision,
    executionDependency: readBoundedJson(root, "package.json").dependencies
      .arcanai,
    statisticalDesign: campaign.researchUnits,
    associatedCampaigns: campaigns.map((c) => ({
      path: c.filename,
      kind: c.kind,
      revision: c.definition.revision,
      researchUnits: c.definition.researchUnits,
    })),
    plans,
    files: Object.fromEntries(
      [...files].sort().map((f) => [f, sha(content(root, f))]),
    ),
  };
  if (
    path.isAbsolute(output) ||
    output.split(/[\\/]/).includes("..") ||
    !output.endsWith(".json") ||
    !realpathSync(path.dirname(path.resolve(root, output))).startsWith(
      realpathSync(root) + path.sep,
    )
  )
    throw Error("Unsafe campaign publication path");
  writeFileSync(
    path.join(root, output),
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: "wx" },
  );
  return manifest;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const root = path.resolve(import.meta.dirname, "..");
  const args = process.argv.slice(2);
  let definitionFile;
  const campaignIndex = args.indexOf("--campaign");
  if (campaignIndex !== -1) {
    if (!args[campaignIndex + 1]) throw Error("--campaign requires a repository-relative definition");
    definitionFile = args[campaignIndex + 1];
    args.splice(campaignIndex, 2);
  }
  const manifests = new Set(
    engineeringCampaigns(root, definitionFile).flatMap((c) =>
      c.definition.groups.flatMap((g) =>
        g.plans.map(
          (id) =>
            readEvaluationPlan(root, "plans/" + id + ".json").tests?.freeze,
        ),
      ),
    ),
  );
  if (manifests.size !== 1 || typeof [...manifests][0] !== "string")
    throw Error("Campaign plans must select one common freeze manifest");
  const filename = [...manifests][0];
  if (args[0] === "--write" && args[1] === "--guidelines" && args.length === 3)
    console.log(
      JSON.stringify({
        plans: freezeEngineeringCampaign(root, filename, args[2], definitionFile).plans.map(
          (p) => p.id,
        ),
      }),
    );
  else if (args.join(" ") === "--check")
    console.log(
      JSON.stringify({
        status: "verified",
        plans: checkEngineeringCampaign(root, filename).plans.map((p) => p.id),
      }),
    );
  else
    throw Error(
      "Use [--campaign <definition>] --write --guidelines <authorized engineering-guidelines checkout> | --check",
    );
}
