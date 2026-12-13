#!/usr/bin/env node
/** Limited authoring integration, invoked under the existing Mini operator guards. */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { resolve, relative } from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { chromium } from "playwright-core";
import { repositoryRoot as root } from "./test-card-inventory.mjs";
import { executeTestPlan } from "./run-test-card-evaluation.mjs";
import { assertCard } from "../src/benchmark/test-cards/core.mjs";
const [modelFile, runtimeFile, resultFile] = process.argv.slice(2);
if (!modelFile || !runtimeFile || !resultFile)
  throw new Error(
    "Usage: verify-test-builder-live.mjs <model card> <runtime profile> <result JSON>",
  );
const proof = {
  schemaVersion: 1,
  sourceRevision: spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).stdout.trim(),
  startedAt: new Date().toISOString(),
  checks: [],
  artifacts: [],
};
const check = (condition, name) => {
  if (!condition) throw new Error("Verification failed: " + name);
  proof.checks.push(name);
};
const target = resolve(root, resultFile),
  folder = resolve(root, ".artifacts/test-builder-live-cards"),
  runDir = resolve(root, "docs/benchmarks/runs");
mkdirSync(folder, { recursive: true });
mkdirSync(runDir, { recursive: true });
const revision = proof.sourceRevision,
  server = spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      "--port",
      "4173",
      "--strictPort",
    ],
    {
      cwd: root,
      env: { ...process.env, VITE_BML_REVISION: revision },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
let logs = "";
server.stdout.on("data", (c) => {
  logs += c;
});
server.stderr.on("data", (c) => {
  logs += c;
});
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Vite failed: " + logs);
    try {
      const r = await fetch("http://127.0.0.1:4173/");
      if (r.ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 100));
    if (i === 99) throw new Error("Vite readiness timeout");
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:4173/", { waitUntil: "networkidle" });
  await page
    .getByRole("heading", { name: "Test Builder", exact: true })
    .waitFor();
  check(
    (await page.getByLabel("Search tests", { exact: true }).count()) === 1,
    "Test Builder renders in existing browser application",
  );
  const builder = page.locator("#test-builder");
  await builder.getByRole("button", { name: "New test", exact: true }).click();
  await builder
    .getByLabel("Test identity", { exact: true })
    .fill("builder-live-ready");
  await builder
    .getByLabel("Title", { exact: true })
    .fill("Browser authored ready test");
  const editor = builder.getByLabel("Declarative card JSON", { exact: true });
  const card = assertCard(JSON.parse(await editor.inputValue()));
  card.scoring.rules.push({
    primitive: "forbidden",
    values: ["ORACLE_ONLY_SECRET_MARKER"],
    points: 1,
    description: "Oracle separation sentinel",
  });
  await editor.fill(JSON.stringify(card, null, 2));
  check(
    !(await builder.getByTestId("model-visible-preview").innerText()).includes(
      "ORACLE_ONLY_SECRET_MARKER",
    ),
    "Scorer-only data is absent from model-visible preview",
  );
  await builder.getByLabel("Example answer", { exact: true }).fill("NO");
  await builder
    .getByRole("button", { name: "Check example answer", exact: true })
    .click();
  check(
    JSON.parse(await builder.getByTestId("manual-score").innerText()).passed ===
      false,
    "Manual negative answer is rejected without model loading",
  );
  await builder.getByLabel("Example answer", { exact: true }).fill("READY");
  await builder
    .getByRole("button", { name: "Check example answer", exact: true })
    .click();
  check(
    JSON.parse(await builder.getByTestId("manual-score").innerText()).passed ===
      true,
    "Manual positive answer is accepted without model loading",
  );
  await builder
    .getByRole("button", { name: "Add to collection", exact: true })
    .click();
  await builder
    .getByLabel("Search tests", { exact: true })
    .fill("builder-live-ready");
  await builder
    .getByLabel("Include builder-live-ready@1", { exact: true })
    .check();
  await builder
    .getByRole("button", { name: "Compose gauntlet", exact: true })
    .click();
  await builder
    .getByRole("button", { name: "Validate gauntlet", exact: true })
    .click();
  const downloadCard = page.waitForEvent("download");
  await builder
    .getByRole("button", { name: "Export card", exact: true })
    .click();
  const exported = await downloadCard;
  await exported.saveAs(resolve(folder, "builder-live-ready.json"));
  check(
    assertCard(
      JSON.parse(
        readFileSync(resolve(folder, "builder-live-ready.json"), "utf8"),
      ),
    ).id === "builder-live-ready",
    "Browser export uses the authoritative CLI-consumable card schema",
  );
  const exportGauntlet = page.waitForEvent("download");
  await builder
    .getByRole("button", { name: "Export gauntlet", exact: true })
    .click();
  await (
    await exportGauntlet
  ).saveAs(resolve(root, ".artifacts/test-builder-live-gauntlet.json"));
  const exportPlan = page.waitForEvent("download");
  await builder
    .getByRole("button", { name: "Export evaluation plan", exact: true })
    .click();
  const planFile = resolve(root, ".artifacts/test-builder-exported-plan.json");
  await (await exportPlan).saveAs(planFile);
  const plan = JSON.parse(readFileSync(planFile, "utf8"));
  plan.id = "test-builder-live";
  plan.cardsDir = relative(root, resolve(root, modelFile))
    .split("/")
    .slice(0, -1)
    .join("/");
  plan.tests.folder = relative(root, folder);
  plan.tests.gauntlet = ".artifacts/test-builder-live-gauntlet.json";
  plan.execution.runtimeConfig = relative(root, resolve(root, runtimeFile));
  plan.matrix.maxNewTokens = [256];
  const effectivePlan = resolve(
    root,
    ".artifacts/test-builder-effective-plan.json",
  );
  writeFileSync(effectivePlan, JSON.stringify(plan, null, 2) + "\n");
  const validate = spawnSync(
    process.execPath,
    [
      "scripts/test-cards.mjs",
      "validate",
      "--file",
      relative(root, resolve(folder, "builder-live-ready.json")),
    ],
    { cwd: root, encoding: "utf8" },
  );
  check(validate.status === 0, "CLI validates browser-created card");
  const preview = await executeTestPlan({
    plan: relative(root, effectivePlan),
    preview: true,
  });
  check(
    !preview.knownIncompatibilities.length,
    "Exported plan resolves references and previews without loading a model",
  );
  if (!process.argv.includes("--browser-only")) {
    const authored = await executeTestPlan({
      plan: relative(root, effectivePlan),
    });
    check(
      authored.candidates[0].testCollection.observations[0].passed === true,
      "Browser-created card executes successfully through existing Node runtime and collection engine",
    );
    proof.artifacts.push({
      kind: "node-builder-card",
      generatedAt: authored.generatedAt,
      plan: authored.plan,
    });
    const examples = await executeTestPlan({
      plan: "plans/authored-tests-example.json",
    });
    check(
      examples.candidates[0].testCollection.observations.length === 7,
      "Reference authoring collection executes built-in reuse plus six authored examples",
    );
    proof.artifacts.push({
      kind: "authoring-examples",
      generatedAt: examples.generatedAt,
      completionStatus: examples.candidates[0].completionStatus,
      observations: examples.candidates[0].testCollection.observations.map(
        (o) => ({
          testId: o.testId,
          completionStatus: o.completionStatus,
          passed: o.passed ?? null,
        }),
      ),
    });
  }
  await builder
    .getByLabel("Imported model execution card (optional JSON)", {
      exact: true,
    })
    .fill(readFileSync(resolve(root, modelFile), "utf8"));
  await builder
    .getByLabel("Operator-selected external runtime profile (optional JSON)", {
      exact: true,
    })
    .fill(readFileSync(resolve(root, runtimeFile), "utf8"));
  await builder.getByLabel("Output allocation", { exact: true }).fill("256");
  await builder
    .getByRole("button", { name: "Run diagnostic test", exact: true })
    .click();
  await builder.getByTestId("diagnostic-evidence").waitFor({ timeout: 180000 });
  const live = JSON.parse(
    await builder.getByTestId("diagnostic-evidence").innerText(),
  );
  check(
    live.candidates[0].testCollection.observations[0].passed === true,
    "Browser-created card executes successfully through the browser and existing ArcanAI external client",
  );
  check(
    live.environment.host === "browser" &&
      !/^node\//i.test(live.environment.userAgent),
    "External browser runtime records the actual browser host",
  );
  check(
    live.candidates[0].structuredOutput ===
      live.candidates[0].candidate.structuredOutput,
    "Flattened protocol metadata agrees with retained model snapshot",
  );
  check(
    live.candidates[0].qualification.canonical === false,
    "Diagnostic completion does not grant canonical qualification",
  );
  const file =
    "test-builder-browser-" +
    new Date().toISOString().replaceAll(/[:.]/g, "-") +
    ".json";
  writeFileSync(resolve(runDir, file), JSON.stringify(live, null, 2) + "\n", {
    flag: "wx",
  });
  proof.artifacts.push({
    kind: "browser-diagnostic",
    file: "docs/benchmarks/runs/" + file,
  });
  await page.screenshot({
    path: resolve(root, ".artifacts/test-builder-live.png"),
    fullPage: false,
  });
  const original = await editor.inputValue();
  await editor.fill('{"schemaVersion":1,"arbitraryJavaScript":"alert(1)"}');
  check(
    await builder
      .getByRole("button", { name: "Export card", exact: true })
      .isDisabled(),
    "Invalid imported/editable definitions cannot be exported as valid cards",
  );
  await editor.fill(original);
  check(errors.length === 0, "Browser has no uncaught application exceptions");
  proof.browserVersion = browser.version();
  proof.completionStatus = "verified";
} catch (error) {
  proof.completionStatus = "failed";
  proof.failure = error.stack ?? error.message;
  throw error;
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
  await new Promise((r) => {
    if (server.exitCode !== null) r();
    else server.once("close", r);
  });
  mkdirSync(resolve(target, ".."), { recursive: true });
  writeFileSync(
    target,
    JSON.stringify(
      { ...proof, finishedAt: new Date().toISOString() },
      null,
      2,
    ) + "\n",
    { flag: "wx" },
  );
  writeFileSync(resolve(root, ".artifacts/test-builder-vite.log"), logs);
}
