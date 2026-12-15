#!/usr/bin/env node
/** Explicit operator recovery. Captures abandoned project state into the existing evidence journal directory before deletion. */
import path from "node:path";
import { pathToFileURL } from "node:url";
import { buildNodeRunner } from "./node-runner-build.mjs";
const root = path.resolve(import.meta.dirname, "..");
if (process.argv.slice(2).join(" ") !== "--recover")
  throw Error("Usage: node scripts/engineering-workspaces.mjs --recover");
const bundle = await buildNodeRunner(
  root,
  "testing",
  path.join(root, ".artifacts/engineering-recovery"),
);
const { EngineeringWorkspace, recoverIsolation } = await import(pathToFileURL(bundle).href);
await recoverIsolation(path.join(root, "docs/benchmarks/runs"));
console.log(
  JSON.stringify(
    await EngineeringWorkspace.recoverAbandoned(
      path.join(root, "docs/benchmarks/runs"),
    ),
    null,
    2,
  ),
);
