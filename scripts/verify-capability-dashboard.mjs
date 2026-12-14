#!/usr/bin/env node
/** Real browser workflow over the built catalog UI; never runs inference. */
import { createHash } from "node:crypto";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const output = resolve(
  root,
  process.argv[2] ?? ".artifacts/dashboard-verification",
);
if (!existsSync(resolve(root, "dist/index.html")))
  throw Error("Run pnpm build before dashboard verification.");
mkdirSync(output, { recursive: true });
const catalogBytes = readFileSync(
  resolve(root, "catalog/model-runtime-catalog.json"),
);
const proof = {
  dashboardRevision: execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
  }).trim(),
  catalogSha256: createHash("sha256").update(catalogBytes).digest("hex"),
  schemaVersion: 1,
  browser: null,
  checks: [],
  consoleErrors: [],
  sourceCatalogGenerator: JSON.parse(
    readFileSync(resolve(root, "catalog/model-runtime-catalog.json"), "utf8"),
  ).generatorVersion,
};
const check = (condition, label) => {
  if (!condition) throw Error(label);
  proof.checks.push(label);
};
const server = spawn(
  process.execPath,
  [
    "node_modules/vite/bin/vite.js",
    "preview",
    "--host",
    "127.0.0.1",
    "--port",
    "4176",
    "--strictPort",
  ],
  { cwd: root, stdio: ["ignore", "pipe", "pipe"] },
);
let logs = "",
  browser;
server.stdout.on("data", (data) => (logs += data));
server.stderr.on("data", (data) => (logs += data));
try {
  for (let n = 0; n < 100; n++) {
    if (server.exitCode !== null) throw Error("Preview exited: " + logs);
    try {
      if ((await fetch("http://127.0.0.1:4176/")).ok) break;
    } catch {}
    if (n === 99) throw Error("Preview readiness timeout");
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  proof.browser = browser.version();
  const page = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    }),
    requests = [];
  page.on("pageerror", (error) => proof.consoleErrors.push(error.message));
  page.on("request", (request) => requests.push(request.url()));
  await page.addInitScript(() => {
    window.__dashboardWorkerCount = 0;
    const original = window.Worker;
    window.Worker = class extends original {
      constructor(...args) {
        super(...args);
        window.__dashboardWorkerCount++;
      }
    };
  });
  const catalogResponse = page.waitForResponse((response) =>
    /\/assets\/model-runtime-catalog-[^/]+\.json$/.test(response.url()),
  );
  await page.goto("http://127.0.0.1:4176/?view=dashboard&autorun=1", {
    waitUntil: "networkidle",
  });
  await page
    .getByRole("heading", { name: "Model comparison & capability dashboard" })
    .waitFor();
  await page.getByTestId("observation-count").waitFor();
  check(
    createHash("sha256")
      .update(await (await catalogResponse).body())
      .digest("hex") === proof.catalogSha256,
    "Built UI serves the exact authoritative catalog bytes",
  );
  check(
    (await page
      .getByRole("heading", { name: "Test Builder", exact: true })
      .count()) === 0,
    "Dashboard does not mount evaluation or Test Builder view",
  );
  check(
    (await page.evaluate(() => window.__dashboardWorkerCount)) === 0,
    "Dashboard creates no inference workers even with autorun query",
  );
  check(
    requests.every(
      (url) =>
        !/(?:\.onnx|\.gguf|\/v1\/|\/api\/chat|benchmark-[^/]+\.js)/.test(url),
    ),
    "Read-only view does not load benchmark runtime code or inference endpoints",
  );
  check(
    requests.every((url) => new URL(url).origin === "http://127.0.0.1:4176"),
    "Dashboard makes no provider, model-download or third-party requests",
  );
  await page
    .getByLabel("Search model, test, revision or artifact")
    .fill("NO_SUCH_MODEL_CONDITION");
  check(
    (
      await page
        .getByRole("region", { name: "Recorded observations" })
        .innerText()
    ).includes("unmeasured coverage"),
    "Empty filters are unmeasured, not zero-scored",
  );
  await page
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await page
    .getByLabel("Evaluation family", { exact: true })
    .selectOption("advanced-reasoning");
  await page
    .getByText("Runtime, hardware and resource conditions", { exact: true })
    .click();
  await page
    .getByText("Purpose, qualification and historical evidence", {
      exact: true,
    })
    .click();
  await page
    .getByLabel("Scorer currency", { exact: true })
    .selectOption("current-scorer");
  await page
    .getByLabel("Output allocation", { exact: true })
    .selectOption("4096");
  await page
    .getByRole("region", { name: "Recorded observations" })
    .getByRole("checkbox")
    .first()
    .check();
  await page
    .getByLabel("Output allocation", { exact: true })
    .selectOption("8192");
  await page
    .getByRole("region", { name: "Recorded observations" })
    .getByRole("checkbox")
    .first()
    .check();
  const comparison = page.getByRole("region", { name: "Selected comparison" });
  check(
    (await comparison.innerText()).includes("Different output allocations."),
    "Cross-budget comparison exposes incompatible allocations",
  );
  check(
    (await comparison.getByRole("columnheader").count()) === 3,
    "Side-by-side comparison retains explicit observations across filter changes",
  );
  await comparison.screenshot({ path: resolve(output, "comparison.png") });
  await page
    .getByRole("region", { name: "Recorded observations" })
    .getByRole("button", { name: /Inspect evidence for/ })
    .first()
    .click();
  const details = page.getByRole("region", { name: "Evidence details" });
  await details.waitFor();
  check(
    await page
      .getByTestId("evidence-detail-focus")
      .evaluate((node) => document.activeElement === node),
    "Evidence inspection moves keyboard focus to details",
  );
  check(
    (await details.innerText()).includes("Unavailable in this catalog"),
    "Unmeasured operational resources are explicit",
  );
  const links = await details
    .locator("a")
    .evaluateAll((nodes) => nodes.map((node) => node.href));
  check(
    links.every((url) =>
      url.startsWith(
        "https://github.com/jasonmcalpin/browser-model-lab/blob/main/docs/benchmarks/runs/",
      ),
    ),
    "Evidence links stay in the authorized repository artifact directory",
  );
  await details
    .getByText(
      "Declared, observed, independently verified and unavailable provenance",
      { exact: true },
    )
    .click();
  check(
    (await details.innerText()).includes("independentlyVerified"),
    "Observed and independently verified provenance remain distinct",
  );
  const invalid = Buffer.from(JSON.stringify({ schemaVersion: 999 }));
  await page
    .getByLabel("Import capability catalog", { exact: true })
    .setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: invalid,
    });
  await page.getByRole("alert").waitFor();
  check(
    (await page.getByRole("alert").innerText()).includes(
      "Previous catalog remains visible",
    ),
    "Invalid import is actionable and preserves prior snapshot",
  );
  const fixture = JSON.parse(
    readFileSync(
      resolve(root, "src/benchmark/capability-dashboard/fixtures/catalog.json"),
      "utf8",
    ),
  );
  fixture.declaredModelsWithoutEvidence = [
    { modelId: "<img src=x onerror=alert(1)>", revision: "draft" },
  ];
  await page
    .getByLabel("Import capability catalog", { exact: true })
    .setInputFiles({
      name: "operator-catalog.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(fixture)),
    });
  await page
    .getByText("Declared models without evaluation evidence (1)", {
      exact: true,
    })
    .click();
  check(
    (await page.locator("img").count()) === 0,
    "Imported labels are escaped, not executable HTML",
  );
  check(
    (
      await page.getByRole("region", { name: "Catalog source" }).innerText()
    ).includes("not independently verified"),
    "Imported catalogs disclose their trust boundary",
  );
  await page
    .getByRole("button", { name: "Reload repository catalog", exact: true })
    .click();
  await page.waitForFunction(
    () =>
      !document.body.textContent.includes("Imported: operator-catalog.json"),
  );
  await page
    .getByRole("button", { name: "Reset filters", exact: true })
    .click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: resolve(output, "desktop.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(output, "mobile.png") });
  check(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
    "Mobile viewport contains overflow within scrollable evidence tables",
  );
  await page.getByLabel("Search model, test, revision or artifact").focus();
  await page.keyboard.press("Tab");
  check(
    await page
      .getByLabel("Model", { exact: true })
      .evaluate((node) => document.activeElement === node),
    "Keyboard navigation reaches labeled filter controls",
  );
  await page
    .getByRole("link", { name: "Evaluate & build tests", exact: true })
    .click();
  await page
    .getByRole("heading", { name: "Test Builder", exact: true })
    .waitFor();
  check(true, "Existing evaluation and authoring view remains reachable");
  await page
    .getByRole("link", { name: "Model comparison", exact: true })
    .click();
  await page.getByTestId("observation-count").waitFor();
  const asset = /\/assets\/model-runtime-catalog-[^/]+\.json$/;
  await page.route(asset, (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  await page.reload();
  await page.getByRole("alert").waitFor();
  check(
    (await page.getByRole("alert").innerText()).includes("503"),
    "Catalog fetch failure is visible",
  );
  await page.unroute(asset);
  await page
    .getByRole("button", { name: "Reload repository catalog", exact: true })
    .click();
  await page.getByTestId("observation-count").waitFor();
  check(true, "Catalog reload recovers after fetch failure");
  // Recorded WP4 conditions remain distinct from model declarations and scores.
  await page.getByRole("button", {name:"Reset filters",exact:true}).click();
  if (!(await page.getByLabel("Output contract",{exact:true}).isVisible()))
    await page.getByText("Runtime, hardware and resource conditions",{exact:true}).click();
  await page.getByLabel("Search model, test, revision or artifact").fill("KC-conflict");
  for (const mode of ["prompted-json","native-schema"]) {
    await page.getByLabel("Output contract",{exact:true}).selectOption(mode);
    const records=page.getByRole("region",{name:"Recorded observations"});
    check((await records.getByRole("checkbox").count())===1,mode+" has one distinct recorded case condition");
    await records.getByRole("checkbox").check();
  }
  check((await page.getByRole("region",{name:"Selected comparison"}).innerText()).includes("Different output contracts."),
    "Prompted and native observations expose output-contract comparability warning");
  await page.getByRole("region",{name:"Recorded observations"}).getByRole("button",{name:/Inspect evidence for/}).click();
  const structuredDetails=page.getByRole("region",{name:"Evidence details"});
  const structuredText=await structuredDetails.innerText();
  check(structuredText.includes("native-schema")&&structuredText.includes("provider-requested")&&structuredText.includes("Structure: valid"),
    "Evidence details separate native request, SDK structure assessment and semantic score");
  await structuredDetails.screenshot({path:resolve(output,"structured-output.png")});
  check(proof.consoleErrors.length === 0, "No browser application errors");
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
  await new Promise((resolve) => {
    if (server.exitCode !== null) return resolve();
    const timer = setTimeout(() => {
      server.kill("SIGKILL");
      resolve();
    }, 3000);
    server.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
  writeFileSync(
    resolve(output, "browser-verification.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
}
console.log(JSON.stringify(proof, null, 2));
