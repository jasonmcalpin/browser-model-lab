#!/usr/bin/env node
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  readdirSync,
  existsSync,
  realpathSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { spawnSync } from "node:child_process";
import { readTestCards, repositoryRoot } from "./test-card-inventory.mjs";
import { readBoundedJson, loadTestSelection } from "./test-card-selection.mjs";
import {
  assertCard,
  key,
  validateCollection,
  resolveGauntlet,
  scoreAnswer,
  assertPublishedIdentity,
} from "../src/benchmark/test-cards/core.mjs";
const usage = `Usage: pnpm benchmark:tests -- <command> [options]
  list [--folder test-cards/builtin] [--category name] [--difficulty 1]
  inspect --id PF1 [--folder path]
  validate --file path.json | --folder path
  new --from PF1 --id my-test --output test-cards/collections/mine/my-test.json
  score --file path.json --answer 'example answer'
  gauntlets [--file gauntlets/collections/production.json] [--folder custom]
  docs [--check] [--folder custom --output docs/CUSTOM.generated.md]
  preview --plan plans/my-tests.json
  run --plan plans/my-tests.json
An explicit --root authorizes reading a selected directory outside this repository.
Discovery never activates a collection. Plans select IDs/categories/levels or a gauntlet.`;
function argumentsFor(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--") continue;
    if (a === "--check") {
      options.check = true;
      continue;
    }
    if (
      ![
        "--folder",
        "--id",
        "--file",
        "--from",
        "--output",
        "--answer",
        "--category",
        "--difficulty",
        "--plan",
        "--candidate",
        "--budget",
        "--root",
      ].includes(a) ||
      !argv[i + 1] ||
      argv[i + 1].startsWith("--")
    )
      throw new Error("Unknown or incomplete argument " + a);
    options[a.slice(2)] = argv[++i];
  }
  return options;
}
async function main() {
  const argv = process.argv.slice(2).filter((a) => a !== "--"),
    command = argv.shift();
  if (!command || command === "--help") {
    console.log(usage);
    return;
  }
  const o = argumentsFor(argv),
    root = o.root ? resolve(o.root) : repositoryRoot;
  if (command === "docs") {
    if (o.root)
      throw new Error(
        "Documentation selects repository-contained folders; --root is supported by inventory inspection/authoring commands",
      );
    const child = spawnSync(
      process.execPath,
      [
        "scripts/generate-testing-docs.mjs",
        ...(o.check ? ["--check"] : []),
        ...(o.folder ? ["--folder", o.folder] : []),
        ...(o.output ? ["--output", o.output] : []),
      ],
      { cwd: repositoryRoot, stdio: "inherit" },
    );
    process.exitCode = child.status ?? 1;
    return;
  }
  if (command === "run" || command === "preview") {
    if (Object.keys(o).some((k) => k !== "plan"))
      throw new Error(
        "Run/preview conditions belong in the evaluation plan; use --plan only",
      );
    const child = spawnSync(
      process.execPath,
      [
        "scripts/run-evaluation-plan.mjs",
        "--plan",
        o.plan ?? "",
        ...(command === "preview" ? ["--dry-run"] : []),
      ],
      { cwd: repositoryRoot, stdio: "inherit" },
    );
    process.exitCode = child.status ?? 1;
    return;
  }
  if (command === "validate" && o.file) {
    const value = readBoundedJson(root, o.file);
    const values = (Array.isArray(value) ? value : [value]).map(assertCard);
    for (const card of values) await assertPublishedIdentity(card);
    const issues = validateCollection(values);
    if (issues.length) throw new Error(issues.join("; "));
    console.log(
      `${values.map(key).join(", ")} valid (draft/custom; validation does not confer benchmark trust)`,
    );
    return;
  }
  if (command === "score") {
    const card = assertCard(readBoundedJson(root, o.file));
    console.log(JSON.stringify(scoreAnswer(card, o.answer ?? ""), null, 2));
    return;
  }
  if (command === "gauntlets") {
    if (!o.file) {
      for (const f of readdirSync(
        resolve(repositoryRoot, "gauntlets/collections"),
      ).sort())
        console.log("gauntlets/collections/" + f);
      return;
    }
    const { selection } = loadTestSelection(
      { folder: o.folder, gauntlet: o.file },
      { root },
    );
    const refs = await resolveGauntlet(selection.gauntlet, selection.cards);
    console.log(
      `${selection.gauntlet.id}@${selection.gauntlet.revision}: ${refs.length} resolved tests`,
    );
    return;
  }
  const rows = readTestCards({ root, path: o.folder ?? "test-cards/builtin" });
  if (command === "validate") {
    const issues = validateCollection(rows.map((r) => r.card));
    if (issues.length) throw new Error(issues.join("; "));
    console.log(`${rows.length} valid cards; dependencies resolved`);
    return;
  }
  if (command === "list") {
    console.log(
      rows
        .filter(
          (r) =>
            (!o.category || r.card.categories.includes(o.category)) &&
            (!o.difficulty || r.card.difficulty === Number(o.difficulty)),
        )
        .map(
          (r) =>
            `${key(r.card)}\t${r.card.title}\t${r.card.categories.join(",")}\tL${r.card.difficulty}\t${r.card.status}/${r.card.partition}\t${r.source}`,
        )
        .join("\n"),
    );
    return;
  }
  const requested = o.id ?? o.from,
    matches = rows.filter(
      (r) => r.card.id === requested || key(r.card) === requested,
    );
  if (command === "new") {
    const found = rows.filter(
      (r) => r.card.id === o.from || key(r.card) === o.from,
    );
    if (found.length !== 1)
      throw new Error(
        "Template identity is missing or ambiguous; specify identity@revision",
      );
    const c = structuredClone(found[0].card);
    c.id = o.id;
    c.revision = 1;
    c.publication = "draft";
    c.partition = "development";
    c.purposes = ["diagnostic", "discovery"];
    assertCard(c);
    if (
      !o.output ||
      o.output.split(/[\\/]/).includes("..") ||
      !resolve(root, o.output).startsWith(root + "/")
    )
      throw new Error("Output must be inside the authorized root");
    const target = resolve(root, o.output);
    let ancestor = dirname(target);
    while (!existsSync(ancestor)) ancestor = dirname(ancestor);
    const real = realpathSync(ancestor),
      authorized = realpathSync(root);
    if (real !== authorized && !real.startsWith(authorized + "/"))
      throw new Error("Output parent escapes authorized root");
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, JSON.stringify(c, null, 2) + "\n", { flag: "wx" });
    console.log("Created draft " + target);
    return;
  }
  if (command === "inspect") {
    if (matches.length !== 1)
      throw new Error(
        "Test identity is missing or ambiguous; specify identity@revision",
      );
    console.log(JSON.stringify(matches[0], null, 2));
    return;
  }
  throw new Error("Unknown command " + command + "\n" + usage);
}
main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
