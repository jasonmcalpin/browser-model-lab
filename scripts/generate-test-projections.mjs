import { resolveGauntlet, key } from "../src/benchmark/test-cards/core.mjs";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import {
  readTestCards,
  legacyDefinitions,
  repositoryRoot,
  hash,
} from "./test-card-inventory.mjs";
const check = process.argv.includes("--check");
const cards = readTestCards(),
  resources = JSON.parse(
    readFileSync(
      resolve(repositoryRoot, "gauntlets/compatibility-resources.json"),
      "utf8",
    ),
  );
const registry = JSON.parse(
  readFileSync(resolve(repositoryRoot, "gauntlets/index.json"), "utf8"),
);
const referenced = new Set();
for (const path of [
  ...new Set(registry.suites.map((s) => s.composition).filter(Boolean)),
]) {
  const gauntlet = JSON.parse(
    readFileSync(resolve(repositoryRoot, path), "utf8"),
  );
  for (const entry of await resolveGauntlet(
    gauntlet,
    cards.map((c) => c.card),
  ))
    referenced.add(key(entry.card));
}
const projections = legacyDefinitions(
  cards.filter((c) => referenced.has(key(c.card))),
  resources,
);
let changed = false;
for (const [path, value] of Object.entries(projections)) {
  const target = resolve(repositoryRoot, "generated/test-definitions", path),
    content = JSON.stringify(value, null, 2) + "\n";
  if (check) {
    if (readFileSync(target, "utf8") !== content) {
      console.error(`Stale generated projection: ${path}`);
      changed = true;
    }
  } else {
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
}
const manifest =
  JSON.stringify(
    cards.map(({ source, card, digest, trust }) => ({
      source,
      card,
      digest,
      trust,
      canonical: referenced.has(key(card)),
    })),
    null,
    2,
  ) + "\n";
const target = resolve(repositoryRoot, "generated/test-inventory.json");
if (check) {
  if (readFileSync(target, "utf8") !== manifest) {
    console.error("Stale generated test inventory");
    changed = true;
  }
} else writeFileSync(target, manifest);
if (changed) process.exitCode = 1;
else
  console.log(
    `${cards.length} test cards; ${Object.keys(projections).length} compatible definition projections ${check ? "verified" : "generated"}.`,
  );
