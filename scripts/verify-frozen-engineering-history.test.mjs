import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, readdirSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { checkEngineeringCampaign } from "./engineering-campaign.mjs";
import { verifyFrozenEngineeringHistory } from "./verify-frozen-engineering-history.mjs";

function fixture(run) {
  const root = mkdtempSync(path.join(tmpdir(), "bml-history-test-"));
  const temporary = mkdtempSync(path.join(tmpdir(), "bml-history-output-"));
  const git = (...args) => execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false",
    "-c", "user.name=BML test", "-c", "user.email=bml@example.invalid", ...args], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  const hash = data => createHash("sha256").update(data).digest("hex");
  try {
    git("init"); mkdirSync(path.join(root, "models"));
    writeFileSync(path.join(root, "package.json"), '{"dependency":"recorded"}\n');
    const card = '{"schemaVersion":4,"candidate":{"id":"fixture","compatibilityProfile":{}}}\n';
    writeFileSync(path.join(root, "models/card.json"), card);
    git("add", "."); git("commit", "-m", "Recorded source");
    const manifest = { schemaVersion: 1, revision: "history-fixture", implementationRevision: git("rev-parse", "HEAD"),
      files: { "package.json": hash('{"dependency":"recorded"}\n'), "models/card.json": hash(card) },
      plans: [{ id: "fixture", cardsDir: "models", modelSources: ["models/card.json"] }] };
    const publish = () => writeFileSync(path.join(root, "freeze.json"), JSON.stringify(manifest));
    publish(); run({ root, temporary, git, manifest, publish });
    assert.deepEqual(readdirSync(temporary), [], "verification must clean up its snapshots");
  } finally { rmSync(root, { recursive: true, force: true }); rmSync(temporary, { recursive: true, force: true }); }
}

test("historical source verifies after a working-tree dependency change; execution stays strict", () => fixture(({ root, temporary, manifest }) => {
  writeFileSync(path.join(root, "package.json"), '{"dependency":"new"}\n');
  assert.throws(() => checkEngineeringCampaign(root, "freeze.json"), /Frozen engineering input changed/);
  const result = verifyFrozenEngineeringHistory(root, "freeze.json", temporary);
  assert.equal(result.implementationRevision, manifest.implementationRevision);
  assert.equal(result.files, 2); assert.equal(result.status, "verified");
}));

test("historical verification rejects changed hashes and missing or mutable revisions", () => fixture(({ root, temporary, manifest, publish }) => {
  manifest.files["package.json"] = "0".repeat(64); publish();
  assert.throws(() => verifyFrozenEngineeringHistory(root, "freeze.json", temporary), /Frozen engineering input changed/);
  manifest.implementationRevision = "f".repeat(40); publish();
  assert.throws(() => verifyFrozenEngineeringHistory(root, "freeze.json", temporary), /git failed/);
  manifest.implementationRevision = "main"; publish();
  assert.throws(() => verifyFrozenEngineeringHistory(root, "freeze.json", temporary), /immutable implementation commit/);
  assert.throws(() => verifyFrozenEngineeringHistory(root, "../freeze.json", temporary), /traversal/);
}));

test("historical inventory membership is checked, including unexpected source cards", () => fixture(({ root, temporary, manifest, publish, git }) => {
  writeFileSync(path.join(root, "models/extra.json"), '{"schemaVersion":4,"candidate":{"id":"extra"}}');
  git("add", "models/extra.json"); git("commit", "-m", "Extra model inventory");
  manifest.implementationRevision = git("rev-parse", "HEAD"); publish();
  assert.throws(() => verifyFrozenEngineeringHistory(root, "freeze.json", temporary), /model inventory membership changed/);
}));

test("test inventory uses historical builtins only and rejects extra historical tests", () => fixture(({ root, temporary, manifest, publish, git }) => {
  const card = JSON.parse(readFileSync(new URL("../test-cards/collections/authoring-examples/example-exact.json", import.meta.url), "utf8"));
  mkdirSync(path.join(root, "test-cards/builtin"), { recursive: true });
  const bytes = JSON.stringify(card);
  writeFileSync(path.join(root, "test-cards/builtin/example.json"), bytes);
  git("add", "test-cards"); git("commit", "-m", "Historical test inventory");
  manifest.implementationRevision = git("rev-parse", "HEAD");
  manifest.files["test-cards/builtin/example.json"] = createHash("sha256").update(bytes).digest("hex");
  manifest.plans[0].tests = { folder: "test-cards/builtin" };
  manifest.plans[0].inventorySources = ["test-cards/builtin/example.json"]; publish();
  assert.equal(verifyFrozenEngineeringHistory(root, "freeze.json", temporary).status, "verified");
  card.id = "unexpected-historical-test";
  writeFileSync(path.join(root, "test-cards/builtin/extra.json"), JSON.stringify(card));
  git("add", "test-cards"); git("commit", "-m", "Unexpected test membership");
  manifest.implementationRevision = git("rev-parse", "HEAD"); publish();
  assert.throws(() => verifyFrozenEngineeringHistory(root, "freeze.json", temporary), /test inventory membership changed/);
}));

test("historical symlinks cannot redirect manifest publication outside the snapshot", () => fixture(({ root, temporary, manifest, publish, git }) => {
  symlinkSync(temporary, path.join(root, "escape"));
  git("add", "escape"); git("commit", "-m", "External symlink");
  manifest.implementationRevision = git("rev-parse", "HEAD"); publish();
  rmSync(path.join(root, "escape")); mkdirSync(path.join(root, "escape"));
  writeFileSync(path.join(root, "escape/manifest.json"), JSON.stringify(manifest));
  assert.throws(() => verifyFrozenEngineeringHistory(root, "escape/manifest.json", temporary), /escapes snapshot/);
}));
