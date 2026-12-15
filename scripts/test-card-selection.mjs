import {validateStructuredOutput} from "arcanai";
import { readFileSync, realpathSync } from "node:fs";
import { resolve, relative, isAbsolute } from "node:path";
import { readTestCards, repositoryRoot } from "./test-card-inventory.mjs";
export function readBoundedJson(root, path) {
  if (typeof path !== "string" || path.split(/[\\/]/).includes(".."))
    throw new Error("Parent traversal is forbidden");
  const file = realpathSync(resolve(root, path)),
    rel = relative(realpathSync(root), file);
  if (rel.startsWith("..") || isAbsolute(rel))
    throw new Error("JSON selection escapes authorized root");
  const content = readFileSync(file, "utf8");
  if (content.length > 4 * 1024 * 1024)
    throw new Error("Selected JSON exceeds 4 MiB");
  return JSON.parse(content);
}
export function loadTestSelection(settings, { root = repositoryRoot } = {}) {
  const builtin = readTestCards(),
    files = settings.folder
      ? readTestCards({ root, path: settings.folder })
      : [];
  const inventory =
    settings.folder === "test-cards/builtin" && root === repositoryRoot
      ? builtin
      : [...builtin, ...files];
  const selection = {
    cards: inventory.map((f) => f.card),
    ...Object.fromEntries(
      ["ids", "categories", "difficulties", "variants", "inputTokens"]
        .filter((k) => settings[k] !== undefined)
        .map((k) => [k, settings[k]]),
    ),
    ...(settings.guidance?{engineeringGuidance:readBoundedJson(root,settings.guidance)}:{}),
    ...(settings.structuredOutput?{structuredOutput:{mode:settings.structuredOutput.mode,schemas:Object.fromEntries(Object.entries(settings.structuredOutput.schemas).map(([id,path])=>{
      const schema=readBoundedJson(root,path);validateStructuredOutput({mode:settings.structuredOutput.mode,schema});return[id,schema];
    }))}}:{}),
    ...(settings.gauntlet
      ? { gauntlet: readBoundedJson(root, settings.gauntlet) }
      : {}),
  };
  return { selection, inventory };
}
