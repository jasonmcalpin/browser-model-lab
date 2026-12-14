import policy from "./fixtures/execution-policy.json";
export type ExecutionRuntime = keyof typeof policy.runtimes;
export function validateOutputBudget(budget: number, runtime: ExecutionRuntime, workload: "scored" | "character" = "scored"): void {
  const ceiling = workload === "character" ? policy.runtimes[runtime].characterOutputTokens : policy.runtimes[runtime].scoredOutputTokens;
  if (!Number.isSafeInteger(budget) || budget < 1 || budget > ceiling)
    throw new Error(`UNSUPPORTED_EVALUATION: output allocation ${budget} exceeds ${runtime} ${workload} policy (${ceiling})`);
}
export default policy;
