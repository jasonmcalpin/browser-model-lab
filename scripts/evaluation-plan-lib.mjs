import {validateReasoningSelection} from "./reasoning-plan-lib.mjs";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const evaluationPolicy = JSON.parse(readFileSync(new URL("../generated/test-definitions/src/benchmark/fixtures/evaluation-policy.json", import.meta.url), "utf8"));
const executionPolicy = JSON.parse(readFileSync(new URL("../src/benchmark/fixtures/execution-policy.json", import.meta.url), "utf8"));
const LIMIT = 500;
const DEFAULT_MATRIX = { maxNewTokens: [evaluationPolicy.budgets.reasoning[0]] };
const registry = JSON.parse(readFileSync(new URL("../gauntlets/index.json", import.meta.url), "utf8"));
const SUITES = new Set(registry.suites.map(suite => suite.id));
const RUNTIMES = new Set(["browser", "node"]);
const MODES = new Set(["headless", "headful"]);
const MEMORY = new Set(["rolling", "full", "recent", "none"]);
export const DEFAULT_VISION_FIXTURES = [
  "generated/test-definitions/fixtures/vision/table-text.json", "generated/test-definitions/fixtures/vision/table-reasoning.json",
];
function safeFixturePath(value) {
  return typeof value === "string" && value.endsWith(".json") && !path.isAbsolute(value)
    && value.split(/[\\/]/).every(part => part && part !== "." && part !== "..");
}
const acceptedFields = new Set(["maxNewTokens", "temperature", "memoryStrategy"]);
const fail = (message) => { throw new Error("Invalid evaluation plan: " + message); };

function object(value, name) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(name + " must be an object.");
  return value;
}
function onlyKeys(value, allowed, name) {
  for (const key of Object.keys(value)) if (!allowed.includes(key)) fail(name + " has unsupported key " + key);
}
function uniqueStrings(value, label, allowed) {
  if (!Array.isArray(value) || !value.length || value.some(x => typeof x !== "string" || !allowed.has(x)))
    fail(label + " must be a nonempty list of supported values.");
  if (new Set(value).size !== value.length) fail(label + " must not contain duplicates.");
  return value;
}
function integer(value, low, high, label) {
  if (!Number.isInteger(value) || value < low || value > high) fail(label + " must be an integer between " + low + " and " + high);
  return value;
}
function matrixValues(matrix, name, allowed) {
  const values = matrix[name];
  if (!Array.isArray(values) || !values.length || values.some(value => !allowed(value))) fail("matrix." + name + " has invalid values.");
  if (new Set(values.map(String)).size !== values.length) fail("matrix." + name + " duplicates values.");
  return values;
}
export function validateEvaluationPlan(value) {
  const p = object(value, "root");
  onlyKeys(p, ["schemaVersion", "id", "cardsDir", "execution", "suites", "matrix", "vision", "output", "purpose", "cases", "reasoning", "tests"], "root");
  if (p.schemaVersion !== 1 || !/^[a-z0-9][a-z0-9._-]{0,79}$/.test(p.id ?? ""))
    fail("schemaVersion must be 1 and id must be a safe stable identifier.");
  if (typeof p.cardsDir !== "string" || !p.cardsDir.trim() || path.isAbsolute(p.cardsDir)
    || p.cardsDir.split(/[\\/]/).includes("..")) fail("cardsDir must be repository relative.");
  if (p.purpose !== undefined && !["qualification", "discovery", ...(p.suites?.includes("tests")?["diagnostic"]:[])].includes(p.purpose)) fail("unsupported purpose");
  if (p.cases !== undefined) {
    uniqueStrings(p.cases, "cases", new Set(Object.keys(evaluationPolicy.caseMaxima)));
    if (p.purpose !== "discovery" || p.suites.some(suite => suite !== "advanced")) fail("case selections require advanced discovery");
  }
  if (p.reasoning !== undefined) {
    if (!p.suites.includes("reasoning") || p.suites.length !== 1) fail("reasoning selection requires only the reasoning suite");
    validateReasoningSelection(p.reasoning);
  }
  if(p.tests!==undefined) {
    if(p.suites.length!==1||p.suites[0]!=="tests")fail("test-card selections require only the tests suite");
    object(p.tests,"tests");onlyKeys(p.tests,["folder","gauntlet","ids","categories","difficulties","variants","inputTokens","structuredOutput","guidance","freeze"],"tests");
    if(p.tests.folder!==undefined && (typeof p.tests.folder!=="string"||path.isAbsolute(p.tests.folder)||p.tests.folder.split(/[\\/]/).includes("..")))fail("tests.folder must be repository-relative");
    if(p.tests.gauntlet!==undefined&&!safeFixturePath(p.tests.gauntlet))fail("tests.gauntlet must be repository-relative JSON");
    for(const k of ["ids","categories","variants"])if(p.tests[k]!==undefined&&(!Array.isArray(p.tests[k])||!p.tests[k].length||p.tests[k].some(v=>typeof v!=="string"||!v.trim())||new Set(p.tests[k]).size!==p.tests[k].length))fail("tests."+k+" must be unique nonempty strings");
    if(p.tests.difficulties!==undefined&&(!Array.isArray(p.tests.difficulties)||!p.tests.difficulties.length||p.tests.difficulties.some(v=>!Number.isInteger(v)||v<1||v>4)))fail("invalid test difficulties");
    if(p.tests.structuredOutput!==undefined){
      const c=object(p.tests.structuredOutput,"tests.structuredOutput");onlyKeys(c,["mode","schemas"],"tests.structuredOutput");
      if(typeof c.mode!=="string"||!c.mode.trim())fail("structuredOutput.mode must be explicit");
      object(c.schemas,"structuredOutput.schemas");
      if(!Object.keys(c.schemas).length||Object.entries(c.schemas).some(([id,p])=>!/^[-A-Za-z0-9._]+@[1-9][0-9]*$/.test(id)||!safeFixturePath(p)))fail("structured schemas require identity@revision and safe repository JSON paths");
    }
    if(p.tests.freeze!==undefined&&!safeFixturePath(p.tests.freeze))fail("tests.freeze requires safe repository JSON");
    if(p.tests.guidance!==undefined&&!safeFixturePath(p.tests.guidance))fail("tests.guidance requires safe repository JSON");
    if(p.tests.inputTokens!==undefined)integer(p.tests.inputTokens,128,262144,"tests.inputTokens");
    if(!p.tests.gauntlet&&!p.tests.ids?.length&&!p.tests.categories?.length&&!p.tests.difficulties?.length)fail("explicit test selection required; folder discovery does not activate tests");
  } else if(p.suites?.includes("tests"))fail("tests suite requires declarative tests selection");
  const exec = object(p.execution, "execution");
  onlyKeys(exec, ["runtime", "mode", "cache", "trials", "maxJobs", "machine", "timeoutMs", "profileDir", "port", "runtimeConfig"], "execution");
  uniqueStrings(exec.runtime, "execution.runtime", RUNTIMES);
  if (exec.runtimeConfig !== undefined && (typeof exec.runtimeConfig !== "string" || !safeFixturePath(exec.runtimeConfig) || exec.runtime.some(x => x !== "node")))
    fail("execution.runtimeConfig requires a repository-relative JSON file and node-only execution");
  if (!MODES.has(exec.mode)) fail("execution.mode must be headless or headful.");
  if (!["reuse", "cold"].includes(exec.cache)) fail("execution.cache must be reuse or cold.");
  integer(exec.trials, 1, 20, "execution.trials");
  integer(exec.maxJobs ?? LIMIT, 1, 5000, "execution.maxJobs");
  if (exec.machine !== undefined && (typeof exec.machine !== "string" || !/^[A-Za-z0-9._-]{1,80}$/.test(exec.machine)))
    fail("execution.machine must be a safe machine label.");
  if (exec.timeoutMs !== undefined) integer(exec.timeoutMs, 1, 86400000, "execution.timeoutMs");
  if (exec.port !== undefined) integer(exec.port, 0, 65535, "execution.port");
  if (exec.profileDir !== undefined && (typeof exec.profileDir !== "string" || !exec.profileDir
    || path.isAbsolute(exec.profileDir) || exec.profileDir.split(/[\\/]/).includes("..")))
    fail("execution.profileDir must be repository relative.");
  uniqueStrings(p.suites, "suites", SUITES);
  const matrix = object(p.matrix ?? DEFAULT_MATRIX, "matrix");
  if (!Object.keys(matrix).length) fail("matrix must contain at least one dimension.");
  for (const key of Object.keys(matrix)) {
    if (!acceptedFields.has(key)) fail("unsupported matrix axis " + key);
  }
  for (const key of Object.keys(matrix)) {
    if (key === "maxNewTokens") matrixValues(matrix, key, x => Number.isInteger(x) && x >= 1 && Number.isSafeInteger(x));
    else if (key === "temperature") matrixValues(matrix, key, x => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 2);
    else if (key === "memoryStrategy") matrixValues(matrix, key, x => MEMORY.has(x));
  }
  if (p.vision !== undefined) {
    const vision = object(p.vision, "vision");
    onlyKeys(vision, ["fixtures"], "vision");
    if (!Array.isArray(vision.fixtures) || !vision.fixtures.length || vision.fixtures.some(x => !safeFixturePath(x))
      || new Set(vision.fixtures).size !== vision.fixtures.length)
      fail("vision.fixtures must be unique repository-relative JSON fixture paths.");
    if (!p.suites.includes("vision")) fail("vision fixtures require the vision suite; add vision to suites.");
  }
  const output = object(p.output, "output");
  onlyKeys(output, ["retainTranscripts", "publishCatalog", "directory"], "output");
  if (typeof output.retainTranscripts !== "boolean" || typeof output.publishCatalog !== "boolean")
    fail("output flags must be boolean.");
  if (output.directory !== undefined && (typeof output.directory !== "string"
    || !output.directory.trim() || path.isAbsolute(output.directory)
    || output.directory.split(/[\\/]/).includes(".."))) fail("output.directory must be repository relative.");
  return p;
}
function combinations(matrix) {
  return Object.entries(matrix).reduce((all, [key, values]) =>
    all.flatMap(row => values.map(value => ({ ...row, [key]: value }))), [{}]);
}
export function expandEvaluationPlan(plan, candidateIds) {
  const p = validateEvaluationPlan(plan);
  const selected = [...candidateIds];
  if (!selected.length) fail("cardsDir contains no candidates.");
  if (new Set(selected).size !== selected.length) fail("cardsDir contains duplicate candidate identifiers.");
  const configs = combinations(p.matrix ?? DEFAULT_MATRIX);
  const count = selected.length * p.execution.runtime.length * p.suites.length * configs.length * p.execution.trials;
  if (count > (p.execution.maxJobs ?? LIMIT)) fail("expanded workload " + count + " exceeds maxJobs.");
  const jobs = [];
  for (const model of selected) for (const runtime of p.execution.runtime)
    for (const suite of p.suites) for (const parameters of configs)
      for (let trial = 1; trial <= p.execution.trials; trial++) {
        const unsupported = [];
        if (suite === "tests" && runtime !== "node") unsupported.push("test-card plan automation uses Node; interactive browser diagnostics are available in Test Builder");
        if (suite === "reasoning" && runtime !== "node") unsupported.push("reasoning currently requires Node execution");
        if (suite === "character") unsupported.push("dedicated character runner not yet implemented");
        if (suite === "vision" && runtime === "node") unsupported.push("node vision qualification is currently unsupported");
        if (suite === "vision" && "maxNewTokens" in parameters && parameters.maxNewTokens !== evaluationPolicy.budgets.production)
          unsupported.push("vision response cap belongs to each vision fixture, not the technical token matrix");
        if ("temperature" in parameters) unsupported.push("CLI temperature sweep requires request-scoped suite support");
        if ("memoryStrategy" in parameters) unsupported.push("memory strategy sweep requires character suite support");
        if (runtime === "node" && p.execution.mode === "headful") unsupported.push("node runtime cannot be headful");
        if (runtime === "node" && p.execution.cache === "cold") unsupported.push("node cold-cache reset unsupported");
        if (suite!=="tests" && p.output.publishCatalog === false) unsupported.push("current benchmark CLIs automatically refresh catalog");
        if (p.output.retainTranscripts === false) unsupported.push("current benchmark artifacts always retain raw transcripts");
        if (suite === "production" && "maxNewTokens" in parameters && parameters.maxNewTokens !== evaluationPolicy.budgets.production)
          unsupported.push("production suite output cap is fixed at 256; this axis does not change it");
        if (!["production", "character", "vision"].includes(suite) && "maxNewTokens" in parameters
          && parameters.maxNewTokens > executionPolicy.runtimes[p.execution.runtimeConfig ? "external" : runtime].scoredOutputTokens)
          unsupported.push("output allocation exceeds selected runtime execution policy");
        const job = { model, runtime, suite, parameters, trial, blocked: unsupported,
          ...(p.purpose ? { purpose: p.purpose } : {}), ...(p.cases ? { cases: p.cases } : {}), ...(p.reasoning ? {reasoning: p.reasoning} : {}), ...(p.tests ? {tests:p.tests} : {}) };
        jobs.push({ ...job, id: createHash("sha256").update(JSON.stringify(job)).digest("hex").slice(0, 16) });
      }
  return {
    planId: p.id, planVersion: 1,
    digest: createHash("sha256").update(JSON.stringify(p)).digest("hex"),
    cardsDir: p.cardsDir,
    visionFixtures: p.vision?.fixtures ?? DEFAULT_VISION_FIXTURES,
    count: jobs.length, runnable: jobs.filter(job => !job.blocked.length).length,
    blocked: jobs.filter(job => job.blocked.length).length,
    jobs,
  };
}
export function readEvaluationPlan(repoRoot, filename) {
  const absolute = path.resolve(repoRoot, filename);
  if (!absolute.startsWith(repoRoot + path.sep)) fail("plan must be inside the repository.");
  return validateEvaluationPlan(JSON.parse(readFileSync(absolute, "utf8")));
}
