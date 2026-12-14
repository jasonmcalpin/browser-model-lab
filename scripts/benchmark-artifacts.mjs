import {existsSync,readFileSync,readdirSync} from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";

export function loadArtifacts(root, directory) {
  const dir = path.resolve(root, directory);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith(".json")).sort().map((name) => {
    const bytes = readFileSync(path.join(dir, name));
    return {artifact: JSON.parse(bytes.toString("utf8")), sha256: createHash("sha256").update(bytes).digest("hex"),
      ref: path.relative(root, path.join(dir, name)).replaceAll(path.sep, "/")};
  });
}
