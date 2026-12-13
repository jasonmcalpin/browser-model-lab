import policy from "../gauntlets/test-collection-policy.json" with { type: "json" };
import { readFileSync, readdirSync, realpathSync, lstatSync } from "node:fs";
import { resolve, relative, isAbsolute, join } from "node:path";
import { createHash } from "node:crypto";
import {
  assertCard,
  validateCollection,
  canonical,
  key,
} from "../src/benchmark/test-cards/core.mjs";
export const repositoryRoot = resolve(import.meta.dirname, "..");
export const hash = (value) =>
  createHash("sha256").update(canonical(value)).digest("hex");
function bounded(root, path) {
  if (typeof path !== "string" || path.split(/[\\/]/).includes(".."))
    throw new Error("Test selection cannot contain parent traversal");
  const target = resolve(root, path),
    rel = relative(root, target);
  if (rel.startsWith("..") || isAbsolute(rel))
    throw new Error("Test selection is outside the authorized root");
  const real = realpathSync(target),
    rr = relative(realpathSync(root), real);
  if (rr.startsWith("..") || isAbsolute(rr))
    throw new Error(
      "Test selection escapes the authorized root through a symbolic link",
    );
  if (lstatSync(target).isSymbolicLink())
    throw new Error("Symbolic test selections are not supported");
  return target;
}
export function readTestCards({
  root = repositoryRoot,
  path = "test-cards/builtin",
  published = true,
} = {}) {
  const selected = bounded(root, path),
    files = [],
    maximumFiles = policy.limits.maxCollectionCards;
  let bytes = 0;
  function visit(file, depth = 0) {
    if (depth > 16)
      throw new Error("Test folder exceeds maximum nesting depth 16");
    const stat = lstatSync(file);
    if (stat.isSymbolicLink())
      throw new Error(
        `Symbolic links are not permitted in a test collection: ${relative(root, file)}`,
      );
    if (stat.isDirectory())
      for (const name of readdirSync(file).sort())
        visit(join(file, name), depth + 1);
    else if (stat.isFile() && file.endsWith(".json")) {
      bytes += stat.size;
      if (
        stat.size > policy.limits.maxCardBytes ||
        bytes > policy.limits.maxCollectionBytes ||
        files.length >= maximumFiles
      )
        throw new Error("Test collection exceeds bounded file/byte limits");
      let values;
      try {
        const parsed = JSON.parse(readFileSync(file, "utf8"));
        values = (Array.isArray(parsed) ? parsed : [parsed]).map(assertCard);
      } catch (e) {
        throw new Error(`${relative(root, file)}: ${e.message}`);
      }
      if (files.length + values.length > maximumFiles)
        throw new Error("Test collection exceeds maximum cards");
      for (const card of values)
        files.push({
          source: relative(root, file).replaceAll("\\", "/"),
          card,
          digest: hash(card),
          trust: "custom",
        });
    }
  }
  visit(selected);
  if (!files.length)
    throw new Error("Selected test collection contains no cards");
  const errors = validateCollection(files.map((f) => f.card));
  if (errors.length) throw new Error(errors.join("; "));
  const lockPath = resolve(repositoryRoot, "test-cards/published.json");
  if (published && lstatSafe(lockPath)) {
    const lock = JSON.parse(readFileSync(lockPath, "utf8"));
    for (const f of files) {
      const known = lock[key(f.card)];
      if (known && known !== f.digest)
        throw new Error(
          `Published definition conflict ${key(f.card)}: increment the revision or use a new draft identity`,
        );
      // Trust comes from host-owned location and lock, never card claims.
      if (
        known === f.digest &&
        resolve(root, f.source).startsWith(
          resolve(repositoryRoot, "test-cards/builtin") + "/",
        )
      )
        f.trust = "builtin";
    }
  }
  return files;
}
function lstatSafe(path) {
  try {
    return lstatSync(path);
  } catch {
    return undefined;
  }
}
export function legacyDefinitions(cards, resources) {
  const values = Object.fromEntries(
    Object.entries(resources.targets).map(([p, t]) => [
      p,
      structuredClone(t.base),
    ]),
  );
  const ownedBindings = new Map();
  for (const { card } of cards)
    if (card.input.kind === "legacy")
      for (const f of card.input.fragments) {
        const binding = f.target + ":" + f.path.join("/");
        if (ownedBindings.has(binding))
          throw new Error(
            `Conflicting active definition binding ${binding}: ${ownedBindings.get(binding)} and ${key(card)}`,
          );
        ownedBindings.set(binding, key(card));
        if (!Object.hasOwn(values, f.target))
          throw new Error(`Unknown compatibility target ${f.target}`);
        if (
          f.path.some((k) =>
            ["__proto__", "prototype", "constructor"].includes(k),
          )
        )
          throw new Error("Unsafe compatibility path");
        if (!f.path.length) values[f.target] = structuredClone(f.value);
        else {
          let target = values[f.target];
          for (const part of f.path.slice(0, -1)) target = target[part];
          target[f.path.at(-1)] = structuredClone(f.value);
        }
      }
  // These compatibility fields are projections, never a second scoring authority.
  for (const [target, definition] of Object.entries(resources.targets))
    if (definition.derivedScoring === "test-card-maxima-and-rule-points-v1") {
      const policy = values[target],
        byId = new Map(cards.map((r) => [r.card.id, r.card]));
      policy.caseMaxima = Object.fromEntries(
        Object.keys(definition.order.caseMaxima).map((id) => {
          const card = byId.get(id);
          if (!card) throw new Error("Missing canonical scored card " + id);
          return [id, card.scoring.maximum];
        }),
      );
      policy.weights = Object.fromEntries(
        Object.keys(definition.order.weights).map((id) => [
          id,
          byId.get(id).scoring.rules.map((r) => r.points),
        ]),
      );
      const production = cards
        .map((r) => r.card)
        .filter(
          (c) => c.input.kind === "legacy" && c.input.family === "production",
        );
      const scales = new Set(production.map((c) => c.scoring.maximum));
      if (scales.size !== 1)
        throw new Error(
          "The preserved production contract requires uniform case maxima; use a separate gauntlet for another scale",
        );
      policy.productionPointsPerCase = production[0].scoring.maximum;
      policy.productionMaximum = production.reduce(
        (sum, c) => sum + c.scoring.maximum,
        0,
      );
    }
  function ordered(value, shape) {
    if (Array.isArray(value))
      return value.map((v, i) => ordered(v, shape?.[i]));
    if (value && typeof value === "object")
      return Object.fromEntries(
        Object.keys(shape ?? value).map((k) => [
          k,
          ordered(value[k], shape?.[k]),
        ]),
      );
    return value;
  }
  return Object.fromEntries(
    Object.entries(values).map(([p, v]) => [
      p,
      ordered(v, resources.targets[p].order),
    ]),
  );
}
