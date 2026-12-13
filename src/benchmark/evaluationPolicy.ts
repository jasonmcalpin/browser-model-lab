import vince from "../../generated/test-definitions/src/benchmark/fixtures/vince-character.json";
import mara from "../../generated/test-definitions/src/benchmark/fixtures/mara-character.json";
import cases from "../../generated/test-definitions/src/benchmark/fixtures/cases.json";
import policy from "../../generated/test-definitions/src/benchmark/fixtures/evaluation-policy.json";
import production from "../../generated/test-definitions/src/benchmark/fixtures/production.json";
import diagnostic from "../../generated/test-definitions/src/benchmark/fixtures/diagnostic.json";
import advanced from "../../generated/test-definitions/src/benchmark/fixtures/advanced.json";
import technical from "../../generated/test-definitions/src/benchmark/fixtures/technical.json";
import diagnosis from "./fixtures/diagnosis.json";
import tools from "./fixtures/tools.json";

const fail = (message: string): never => { throw new Error(`HARNESS_FAILURE: invalid evaluation definition: ${message}`); };
const positive = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value > 0;

/** Finite policy contract; prompt data never supplies executable scorers or expressions. */
export function validateEvaluationPolicy(value: typeof policy): void {
  if (value.schemaVersion !== 1 || !value.id || !value.revision || !value.scorerRevision) fail("identity and revision required");
  for (const key of ["requiredContextTokens", "toolMaxTurns", "compactTokenLimit", "productionTextLimit", "warmReadinessTrials"] as const)
    if (!positive(value[key])) fail(key);
  if (value.toolMaxTurns > 64 || value.warmReadinessTrials > 20
    || Object.values(value.budgets).flat().some(entry => !positive(entry))) fail("trusted execution limits");
  if (!positive(value.toolExecution.maxInvocations) || value.toolExecution.maxInvocations > 64
    || !positive(value.toolExecution.maxCallsPerBatch) || value.toolExecution.maxCallsPerBatch > 128) fail("tool execution policy");
  const dependencies = value.purposeDependencies as Record<string, readonly string[]>;
  for (const [id, required] of Object.entries(dependencies))
    if (!(id in value.caseMaxima) || !Array.isArray(required) || new Set(required).size !== required.length
      || required.some(dependency => !(dependency in value.caseMaxima) || dependency >= id)) fail("invalid case dependency order");
  for (const [key, fixture] of Object.entries(value.cases)) {
    if (!positive(fixture.revision) || !positive(fixture.maxToolInvocations) || fixture.maxToolInvocations > value.toolExecution.maxInvocations || !positive(fixture.maxTurns) || fixture.maxTurns > 64) fail(`${key} revision or turns`);
  }
  for (const id of ["B3", "B7"] as const)
    if (value.weights[id].reduce((sum, weight) => sum + weight, 0) !== value.caseMaxima[id]) fail(`${id} weights`);
  if (Object.keys(production.cases).length * value.productionPointsPerCase !== value.productionMaximum) fail("production scale");
  if (!value.budgets.reasoning.length || value.budgets.reasoning.some(entry => !positive(entry))) fail("reasoning budgets");
  for (const key of ["g1", "production", "diagnostic"] as const) if (!positive(value.budgets[key])) fail(key);
  if (value.trialPolicy.deterministic !== 1 || value.trialPolicy.sampled !== 3
    || value.trialPolicy.aggregation !== "median" || value.trialPolicy.passPolicy !== "majority") fail("unsupported trial primitives");
  if (!(value.roleThresholds.partial > 0 && value.roleThresholds.partial < value.roleThresholds.strong
    && value.roleThresholds.strong <= 1)) fail("role thresholds");
  for (const fixture of [value.cases.B5, value.cases.B6, ...value.cases.B3.scenarios]) {
    if (!fixture.task || fixture.tools.some(name => !(name in tools))) fail("tool scenario");
    for (const { call, receipt } of fixture.initialHistory)
      if (!call.tool || call.tool !== receipt.tool || !call.args || typeof receipt.ok !== "boolean") fail("initial call/receipt association");
  }
  for (const entry of Object.values(production.cases)) {
    if (!entry.label || !entry.turns.length) fail("production fixture");
    for (const turn of entry.turns) for (const message of turn)
      if (!["system", "user", "assistant"].includes(message.role) || typeof message.content !== "string") fail("message");
  }
  for (const text of [...Object.values(diagnostic.prompts), ...Object.values(advanced)])
    if (typeof text !== "string" || !text.trim()) fail("prompt");
}
validateEvaluationPolicy(policy);
export const evaluationDefinition = { policy, production, diagnostic, advanced, tools, technical, diagnosis, cases, vince, mara };
export default policy;
