#!/usr/bin/env node
import { readFileSync, statSync, realpathSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildNodeRunner } from "./node-runner-build.mjs";
const args = process.argv.slice(2),
  root = path.resolve(import.meta.dirname, "..");
if (args.length !== 2 || args[0] !== "--artifact")
  throw Error(
    "Use --artifact <repository-relative raw test-collection artifact>",
  );
const file = realpathSync(path.resolve(root, args[1]));
if (
  !file.startsWith(root + path.sep) ||
  statSync(file).size > 128 * 1024 * 1024
)
  throw Error("Artifact exceeds authorized path or size");
const bundle = await buildNodeRunner(
  root,
  "testing",
  path.join(root, ".artifacts/engineering-replay"),
);
const { replayEngineeringArtifact } = await import(pathToFileURL(bundle).href);
const result = await replayEngineeringArtifact(
  JSON.parse(readFileSync(file, "utf8")),
);
console.log(JSON.stringify(result, null, 2));
if (result.outcomes.some((o) => o.matched === false)) process.exitCode = 1;
