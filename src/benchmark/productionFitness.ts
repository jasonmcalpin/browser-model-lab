import testInventory from "../../generated/test-inventory.json";
import {assertCard,scoreAnswer} from "./test-cards/core.mjs";
import { preservePartial, partialField } from "./evaluationEvidence";
import vinceFixture from "../../generated/test-definitions/src/benchmark/fixtures/vince-character.json";
import evaluationPolicy from "./evaluationPolicy";
import maraFixture from "../../generated/test-definitions/src/benchmark/fixtures/mara-character.json";
import { median } from "./scoring";
import type { GenerationResult, ProductionFitnessCaseId, ProductionFitnessCaseResult,
  ProductionFitnessResult, TrialAttempt } from "./types";
import { aggregateValidity, buildTrialSummary, trialAttempt } from "./trialPolicy";

type Message = { readonly role: "system" | "user" | "assistant"; readonly content: string };
type Generate = (messages: readonly Message[], maxNewTokens: number) => Promise<GenerationResult>;
type CaseSpec = {
  readonly id: ProductionFitnessCaseId;
  readonly label: string;
  readonly turns: readonly (readonly Message[])[];
  readonly score: (outputs: readonly string[]) => { readonly passed: boolean; readonly evidence: string };
};

export const PRODUCTION_FITNESS_MAX_NEW_TOKENS = evaluationPolicy.budgets.production;

// Scenario and deterministic acceptance data are owned by published test cards.
export const PRODUCTION_FITNESS_CASES: readonly CaseSpec[] = testInventory
  .filter(entry=>entry.canonical)
  .map(entry => entry.card)
  .filter(card => card.input.kind === "legacy" && card.input.family === "production")
  .sort((a,b) => Number(a.input.fragments?.find(f=>f.target.endsWith("/cases.json"))!.path[0])-Number(b.input.fragments?.find(f=>f.target.endsWith("/cases.json"))!.path[0]))
  .map(raw => {
    const card = assertCard(raw);
    const entry = card.input.kind === "legacy" ? card.input.fragments.find(f => f.target.endsWith("/production.json")) : undefined;
    const fixture = entry?.value as {label:string;turns:readonly (readonly Message[])[]};
    return {id:card.id as ProductionFitnessCaseId, label:fixture.label, turns:fixture.turns,
      score:outputs=>({passed:scoreAnswer(card,[...outputs]).passed,evidence:card.scoring.evidence ?? ""})};
  });

async function runCharacterRoleplaySample(generate: Generate): Promise<NonNullable<ProductionFitnessResult["roleplaySample"]>> {
  const { contract, system, userTurns } = vinceFixture;
  const history: Message[] = [{ role: "system", content: system }];
  const turns: NonNullable<ProductionFitnessResult["roleplaySample"]>["turns"][number][] = [];
  try {
    for (const user of userTurns) {
      history.push({ role: "user", content: user });
      const result = await generate(history, PRODUCTION_FITNESS_MAX_NEW_TOKENS);
      turns.push({
        user,
        assistant: result.final,
        metrics: result.metrics,
        ...(result.invocation ? { invocation: result.invocation } : {}),
      });
      history.push({ role: "assistant", content: result.final });
    }
    return {
      id: "PF11B",
      title: "multi-turn character continuity sample",
      contract,
      turns,
      humanReviewOnly: true,
    };
  } catch (error) { throw preservePartial(error, { completedTurns: turns }); }
}

async function runMaraRoleplaySample(generate: Generate): Promise<NonNullable<ProductionFitnessResult["maraRoleplaySample"]>> {
  const contract = maraFixture.character;
  const history: Message[] = [{ role: "system", content: maraFixture.system.join("\n") }];
  const turns: NonNullable<ProductionFitnessResult["maraRoleplaySample"]>["turns"][number][] = [];
  try {
    for (const user of maraFixture.turns) {
      history.push({ role: "user", content: user });
      const response = await generate(history, PRODUCTION_FITNESS_MAX_NEW_TOKENS);
      turns.push({
        user, assistant: response.final, metrics: response.metrics,
        ...(response.invocation ? { invocation: response.invocation } : {}),
      });
      history.push({ role: "assistant", content: response.final });
    }
    return {
      id: "MR1", title: "Mara Venn canon-grounded multi-turn character sample",
      contract, turns, humanReviewOnly: true
    };
  } catch (error) { throw preservePartial(error, { completedTurns: turns }); }
}

export async function runProductionFitness(generate: Generate,
  options: { readonly trialCount?: 1 | 3; readonly adapterConformant?: boolean } = {}): Promise<ProductionFitnessResult> {
  const suiteStarted = performance.now();
  const cases: ProductionFitnessCaseResult[] = [];
  const trialCount = options.trialCount ?? 1;
  const adapterConformant = options.adapterConformant ?? true;
  try {
    for (const specification of PRODUCTION_FITNESS_CASES) {
      const attempts: TrialAttempt[] = [];
      const allOutputs: string[] = [];
      let evidence = "";
      try {
        for (let index = 0; index < trialCount; index += 1) {
          const started = performance.now();
          const generations: GenerationResult[] = [];
          for (const turn of specification.turns)
            generations.push(await generate(turn, PRODUCTION_FITNESS_MAX_NEW_TOKENS));
          const outputs = generations.map((generation) => generation.final);
          allOutputs.push(...outputs);
          const scored = specification.score(outputs);
          evidence = scored.evidence;
          attempts.push(trialAttempt(index + 1, scored.passed, scored.passed ? evaluationPolicy.productionPointsPerCase : 0, generations,
            performance.now() - started, adapterConformant));
        }
      } catch (error) { throw preservePartial(error, { completedTrials: attempts, failureLocation: specification.id }); }
      const trialSummary = buildTrialSummary(attempts);
      const passed = trialSummary.passCount >= Math.ceil(trialCount / 2);
      const validity = aggregateValidity(attempts);
      cases.push({
        id: specification.id, label: specification.label, passed,
        score: trialSummary.medianScore, maximum: evaluationPolicy.productionPointsPerCase, evidence, validity, trialSummary, outputs: allOutputs,
        ...(!passed ? {
          failureAttribution: {
            phase: specification.id,
            class: validity === "CONSTRAINED" ? "benchmark" as const : "model" as const,
            envelopeRequirementIds: validity === "CONSTRAINED" ? ["output-budget-guidance"] : [],
            message: validity === "CONSTRAINED" ? "Output reached the benchmark token ceiling before a passing result."
              : "Model output did not satisfy the deterministic production-fitness scorer."
          }
        } : {}),
        metrics: {
          totalGeneratedTokens: trialSummary.medianGeneratedTokens,
          ...(trialSummary.medianTtftMs === undefined ? {} : { ttftMs: trialSummary.medianTtftMs }),
          modelMs: trialSummary.medianModelMs, endToEndMs: trialSummary.medianEndToEndMs
        }
      });
    }
    const sampleFailures: NonNullable<ProductionFitnessResult["sampleFailures"]>[number][] = [];
    const captureSample = async <T>(id: string, run: () => Promise<T>): Promise<T | undefined> => {
      try { return await run(); } catch (error) {
        sampleFailures.push({
          id, failure: error instanceof Error ? error.message : String(error),
          completedTurns: partialField<readonly unknown[]>(error, "completedTurns") ?? [],
          ...(partialField(error, "evidence") ? { evidence: partialField(error, "evidence") } : {})
        });
        return undefined;
      }
    };
    const roleplaySample = await captureSample("PF11B", () => runCharacterRoleplaySample(generate));
    const maraRoleplaySample = await captureSample("MR1", () => runMaraRoleplaySample(generate));
    const ttfts = cases.flatMap((entry) => entry.metrics.ttftMs === undefined ? [] : [entry.metrics.ttftMs]);
    const score = cases.reduce((sum, entry) => sum + entry.score, 0);
    const medianTtftMs = median(ttfts);
    return {
      passed: score === evaluationPolicy.productionMaximum, score, maximum: evaluationPolicy.productionMaximum, cases, ...(roleplaySample ? { roleplaySample } : {}), ...(maraRoleplaySample ? { maraRoleplaySample } : {}),
      ...(sampleFailures.length ? { sampleFailures } : {}),
      totalGeneratedTokens: cases.reduce((sum, entry) => sum + entry.metrics.totalGeneratedTokens, 0),
      ...(medianTtftMs === undefined ? {} : { medianTtftMs }),
      modelMs: cases.reduce((sum, entry) => sum + entry.metrics.modelMs, 0),
      endToEndMs: performance.now() - suiteStarted,
      validity: cases.some((entry) => entry.validity === "INVALID_INTEGRATION") ? "INVALID_INTEGRATION"
        : cases.some((entry) => entry.validity === "CONSTRAINED") ? "CONSTRAINED" : "VALID"
    };
  } catch (error) { throw preservePartial(error, { completedCases: cases, productionCaseStatus: Object.fromEntries(PRODUCTION_FITNESS_CASES.map(specification => [specification.id, cases.some(entry => entry.id === specification.id) ? "complete" : partialField(error, "failureLocation") === specification.id ? "failed" : "unexecuted"])) }); }
}
