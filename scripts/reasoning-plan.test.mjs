import test from "node:test";
import assert from "node:assert/strict";
import {
  validateEvaluationPlan,
  expandEvaluationPlan,
} from "./evaluation-plan-lib.mjs";
import {
  reasoningPreview,
  validateReasoningSelection,
} from "./reasoning-plan-lib.mjs";
import {
  parseBrowserAiCliArgs,
  formatBrowserAiSummary,
} from "./browser-ai-benchmark-cli-lib.mjs";
const plan = {
  schemaVersion: 1,
  id: "reasoning-test",
  cardsDir: "testing",
  purpose: "discovery",
  execution: {
    runtime: ["node"],
    mode: "headless",
    cache: "reuse",
    trials: 1,
    maxJobs: 20,
    runtimeConfig: "experiments/extended-mini/runtime-qwen3-8b-ctx32768.json",
  },
  suites: ["reasoning"],
  reasoning: {
    categories: ["planning"],
    levels: [3, 4],
    variants: ["heldout"],
  },
  matrix: { maxNewTokens: [4096, 8192, 12288] },
  output: { retainTranscripts: true, publishCatalog: true },
};
test("plans select an independent reasoning gauntlet with declarative budgets and cases", () => {
  assert.equal(validateEvaluationPlan(plan), plan);
  const expanded = expandEvaluationPlan(plan, ["test-model"]);
  assert.equal(expanded.count, 3);
  assert.equal(expanded.blocked, 0);
  assert.deepEqual(expanded.jobs[0].reasoning, plan.reasoning);
  assert.equal(expanded.jobs[0].suite, "reasoning");
  assert.throws(() => validateReasoningSelection({ levels: [7] }), /Invalid/);
  assert.throws(() => validateReasoningSelection({ cases: ["B1"] }), /Invalid/);
});
test("preview reports incompatible contexts without runtime access", () => {
  const p = {
    context: 8192,
    inspection: "llama-cpp",
    capacity: {
      maxOutputTokens: 7168,
      requestAllowanceMs: 120000,
      minimumTokensPerSecond: 4,
    },
    timeouts: { totalMs: 3600000 },
  };
  assert.match(
    reasoningPreview(
      { categories: ["long-context"], levels: [4], inputTokens: 24576 },
      p,
      2048,
    ).knownIncompatibilities.join(" "),
    /input target/,
  );
  assert.match(
    reasoningPreview(
      { categories: ["long-context"] },
      null,
      512,
    ).knownIncompatibilities.join(" "),
    /exact prepared-input/,
  );
});
test("CLI accepts reasoning selection while preserving production and advanced identifiers", () => {
  const inventory = { candidateIds: ["test-model"] };
  const parsed = parseBrowserAiCliArgs(
    [
      "--test",
      "reasoning",
      "--budget",
      "6000",
      "--reasoning-selection",
      JSON.stringify(plan.reasoning),
    ],
    {},
    inventory,
  );
  assert.equal(parsed.budget, "6000");
  assert.deepEqual(parsed.reasoningSelection, plan.reasoning);
  for (const name of ["production", "advanced"])
    assert.equal(
      parseBrowserAiCliArgs(["--test", name], {}, inventory).test,
      name,
    );
  assert.throws(
    () =>
      parseBrowserAiCliArgs(
        ["--test", "advanced", "--reasoning-selection", "{}"],
        {},
        inventory,
      ),
    /requires/,
  );
});
test("reasoning summaries label missing observations rather than inventing zero scores", () => {
  const output = formatBrowserAiSummary({
    suite: "advanced-reasoning",
    machine: "test",
    manifest: {
      evaluationRevision: "reasoning-v1",
      scorerRevision: "reasoning-scorers-v1",
      purpose: "discovery",
    },
    candidates: [
      {
        candidateId: "model",
        reasoningGauntlet: {
          observations: [
            {
              fixture: { caseId: "AR-1-1", variant: "heldout", difficulty: 1 },
              budget: 1024,
              completionStatus: "unexecuted-prerequisite-failure",
            },
          ],
        },
      },
    ],
  });
  assert.match(output, /unmeasured/);
  assert.match(output, /Discovery/);
});
