#!/usr/bin/env node
/** Verify an immutable campaign against its recorded source, without executing it. */
import { mkdtempSync, mkdirSync, openSync, closeSync, existsSync, realpathSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { readCardFilesSync } from "arcanai/node/cards";
import { readBoundedJson } from "./test-card-selection.mjs";
import { readTestCards } from "./test-card-inventory.mjs";
import { key } from "../src/benchmark/test-cards/core.mjs";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");

export function verifyFrozenEngineeringHistory(root, filename, temporaryParent = tmpdir()) {
  if (typeof filename !== "string" || path.isAbsolute(filename)
    || filename.split(/[\\/]/).some(part => !part || part === ".."))
    throw Error("Manifest must be repository-relative without traversal");
  const manifest = readBoundedJson(root, filename);
  if (manifest.schemaVersion !== 1 || typeof manifest.revision !== "string" || !manifest.revision.trim()
    || !manifest.files || typeof manifest.files !== "object" || Array.isArray(manifest.files) || !Array.isArray(manifest.plans))
    throw Error("Invalid historical campaign manifest");
  const revision = manifest.implementationRevision;
  if (typeof revision !== "string" || !/^[a-f0-9]{40}$/.test(revision))
    throw Error("Historical verification requires an immutable implementation commit");
  const run = (args, options = {}) => {
    const result = spawnSync(args[0], args.slice(1), { cwd: root, encoding: "utf8", ...options });
    if (result.error || result.status !== 0)
      throw Error(result.error?.message ?? `${args[0]} failed: ${result.stderr?.trim()}`);
    return result;
  };
  // CI must fetch history explicitly; never substitute HEAD for missing source.
  run(["git", "cat-file", "-e", `${revision}^{commit}`]);
  const temporary = mkdtempSync(path.join(temporaryParent, "bml-frozen-history-"));
  try {
    const sourceDirectory = path.join(temporary, "source"), archive = path.join(temporary, "source.tar");
    mkdirSync(sourceDirectory);
    const snapshot = realpathSync(sourceDirectory);
    const fd = openSync(archive, "wx");
    try { run(["git", "archive", "--format=tar", revision], { stdio: ["ignore", fd, "pipe"] }); }
    finally { closeSync(fd); }
    run(["tar", "-xf", archive, "-C", snapshot]);
    const manifestBytes = readFileSync(path.resolve(root, filename));
    const destination = path.join(snapshot, filename);
    let existingParent = path.dirname(destination);
    while (!existsSync(existingParent)) existingParent = path.dirname(existingParent);
    const bounded = file => {
      const actual = realpathSync(file);
      if (actual !== snapshot && !actual.startsWith(snapshot + path.sep))
        throw Error("Historical manifest path escapes snapshot");
    };
    bounded(existingParent);
    if (existsSync(destination)) {
      bounded(destination);
      if (!readFileSync(destination).equals(manifestBytes))
        throw Error("Recorded source contains a different manifest");
    } else {
      // Freeze publication follows the source commit. Copy only the manifest;
      // every source byte and inventory membership is checked unchanged below.
      mkdirSync(path.dirname(destination), { recursive: true });
      writeFileSync(destination, manifestBytes, { flag: "wx" });
    }
    for (const [file, digest] of Object.entries(manifest.files)) {
      if (path.isAbsolute(file) || file.split(/[\\/]/).some(part => !part || part === ".."))
        throw Error("Unsafe frozen input path");
      const source = path.join(snapshot, file);
      bounded(source);
      if (sha(readFileSync(source)) !== digest) throw Error("Frozen engineering input changed: " + file);
    }
    // Resolve BOTH builtin and selected inventories from the historical source.
    // The execution selector intentionally adds current builtins for ad hoc roots;
    // using it here would mix today's inventory into an immutable source check.
    const historicalCards = folder => {
      const cards = readTestCards({ root: snapshot, path: folder, published: false });
      const lock = existsSync(path.join(snapshot, "test-cards/published.json"))
        ? readBoundedJson(snapshot, "test-cards/published.json") : {};
      for (const file of cards) {
        const known = lock[key(file.card)];
        if (known && known !== file.digest) throw Error("Historical published definition conflict: " + key(file.card));
      }
      return cards;
    };
    for (const plan of manifest.plans) {
      if (plan.inventorySources) {
        const builtin = historicalCards("test-cards/builtin");
        const selected = plan.tests.folder && plan.tests.folder !== "test-cards/builtin"
          ? historicalCards(plan.tests.folder) : [];
        const sources = [...builtin, ...selected].map(f => f.source).sort();
        if (JSON.stringify(sources) !== JSON.stringify(plan.inventorySources))
          throw Error("Frozen test inventory membership changed: " + plan.id);
      }
      if (plan.modelSources) {
        const sources = readCardFilesSync({ root: snapshot, path: plan.cardsDir })
          .map(f => path.relative(snapshot, f.path).replaceAll("\\", "/")).sort();
        if (JSON.stringify(sources) !== JSON.stringify(plan.modelSources))
          throw Error("Frozen model inventory membership changed: " + plan.id);
      }
    }
    return { status: "verified", implementationRevision: revision,
      manifestDigest: sha(manifestBytes), files: Object.keys(manifest.files).length,
      plans: manifest.plans.map(p => p.id) };
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length !== 2 || args[0] !== "--manifest")
    throw Error("Use --manifest <repository-relative immutable campaign manifest>");
  console.log(JSON.stringify(verifyFrozenEngineeringHistory(path.resolve(import.meta.dirname, ".."), args[1])));
}
