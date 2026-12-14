import { describe, expect, it } from "vitest";
import policy, { validateEvaluationPolicy } from "./evaluationPolicy";

describe("finite evaluation definition", () => {
  it("rejects corrupt receipt associations, score scales, and unbounded execution", () => {
    for (const corrupt of [
      (value: typeof policy) => { value.cases.B5.initialHistory[0]!.receipt.tool = "other"; },
      (value: typeof policy) => { value.weights.B3[0] = 99; },
      (value: typeof policy) => { value.toolMaxTurns = 1000000; },
      (value: typeof policy) => { value.productionMaximum = 0; },
    ]) {
      const value = structuredClone(policy); corrupt(value);
      expect(() => validateEvaluationPolicy(value)).toThrow("HARNESS_FAILURE");
    }
  });
});
