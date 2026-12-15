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
export function checkEngineeringCampaign(root, filename, planId) {
  const manifest = readBoundedJson(root, filename);
  if (
    manifest.schemaVersion !== 1 ||
    manifest.revision !== "engineering-mini-reference-v1" ||
    !manifest.files ||
    !Array.isArray(manifest.plans)
  )
    throw Error("Invalid engineering campaign manifest");
  if (planId && !manifest.plans.some((p) => p.id === planId))
    throw Error("Plan outside frozen engineering campaign");
  for (const [file, digest] of Object.entries(manifest.files))
    if (sha(content(root, file)) !== digest)
      throw Error("Frozen engineering input changed: " + file);
  return { ...manifest, manifestDigest: sha(content(root, filename)) };
}
export function freezeEngineeringCampaign(root, output, guidelinesRoot) {
  const campaign = readBoundedJson(
    root,
    "experiments/engineering-lab/campaign.json",
  );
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
          ) && /\.(ts|tsx|json|mjs)$/.test(f),
      ),
  );
  for (const file of [
    "experiments/mini-comparison/operate.py",
    "package.json",
    "pnpm-lock.yaml",
    "vite.config.ts",
    "experiments/engineering-lab/campaign.json",
  ])
    files.add(file);
  const plans = [];
  for (const group of campaign.groups)
    for (const id of group.plans) {
      const file = "plans/" + id + ".json",
        plan = readEvaluationPlan(root, file);
      files.add(file);
      files.add(plan.execution.runtimeConfig);
      files.add(plan.cardsDir + "/model.json");
      files.add(plan.tests.guidance);
      const { selection } = loadTestSelection(plan.tests, { root });
      plans.push({
        id,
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
    plans,
    files: Object.fromEntries(
      [...files].sort().map((f) => [f, sha(content(root, f))]),
    ),
  };
  writeFileSync(
    path.join(root, output),
    JSON.stringify(manifest, null, 2) + "\n",
    { flag: "wx" },
  );
  return manifest;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const root = path.resolve(import.meta.dirname, ".."),
    filename = "experiments/engineering-lab/reference-manifest.json";
  const args = process.argv.slice(2);
  if (args[0] === "--write" && args[1] === "--guidelines" && args.length === 3)
    console.log(
      JSON.stringify({
        plans: freezeEngineeringCampaign(root, filename, args[2]).plans.map(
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
      "Use --write --guidelines <authorized engineering-guidelines checkout> | --check",
    );
}
