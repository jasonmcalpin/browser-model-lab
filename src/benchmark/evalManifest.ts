import testInventory from "../../generated/test-inventory.json";
import executionPolicy from "./executionPolicy";
import caseFixture from "../../generated/test-definitions/src/benchmark/fixtures/cases.json";
import evaluationPolicy, { evaluationDefinition } from "./evaluationPolicy";
import packageMetadata from "../../package.json";
import type { BenchmarkReasoningBudget, EvalCaseDescriptor, EvalManifest } from "./types";

export const BROWSER_AI_SCORER_REVISION = evaluationPolicy.scorerRevision;
export const BROWSER_AI_COMPATIBILITY_SPEC = "docs/reference/BROWSER-AI-MODEL-COMPATIBILITY-SPECS.md";

export const BROWSER_AI_CASES = caseFixture as readonly EvalCaseDescriptor[];

export function buildEvalManifest(input: {
  readonly purpose?: "qualification" | "discovery";
  readonly selectedCases?: readonly string[];
  readonly benchmarkRevision: string;
  readonly candidateIds: readonly string[];
  readonly selectedTests: readonly string[];
  readonly reasoningBudgets: readonly BenchmarkReasoningBudget[];
}): EvalManifest {
  return {
    testCards: testInventory.filter(({card,canonical})=>canonical&&card.input.kind==="legacy"&&typeof card.input.family==="string"&&card.input.family!=="reasoning" && (input.selectedTests.includes("all") || input.selectedTests.includes(card.input.family) || input.selectedTests.includes("advanced")&&card.input.family==="diagnostic")).map(entry=>({id:entry.card.id,revision:entry.card.revision,digest:entry.digest,definition:entry.card})),
    manifestVersion: 1, purpose: input.purpose ?? "qualification",
    selectedCases: input.selectedCases ?? (input.selectedTests.some(test => test === "advanced" || test === "all") ? Object.keys(evaluationPolicy.caseMaxima) : []),
    executionPolicy, measurementRevision: "separate-preflight-events-provider-v1",
    evaluationRevision: evaluationPolicy.revision,
    evaluationDefinition,
    executionDependency: packageMetadata.dependencies.arcanai,
    benchmarkRevision: input.benchmarkRevision,
    scorerRevision: BROWSER_AI_SCORER_REVISION,
    compatibilitySpec: BROWSER_AI_COMPATIBILITY_SPEC,
    candidateIds: input.candidateIds,
    selectedTests: input.selectedTests,
    reasoningBudgets: input.reasoningBudgets,
    trialPolicy: evaluationPolicy.trialPolicy as import("./types").EvalManifest["trialPolicy"],
    cases: BROWSER_AI_CASES.map(entry => ({ ...entry, fixtureRevision: (evaluationPolicy.cases as Record<string, { revision: number }>)[entry.id]?.revision ?? entry.fixtureRevision ?? 1 })),
  };
}
