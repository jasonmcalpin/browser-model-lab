import { preservePartial, partialField } from "./evaluationEvidence";
import vinceFixture from "./fixtures/vince-character.json";
import evaluationPolicy from "./evaluationPolicy";
import productionFixture from "./fixtures/production.json";
import maraFixture from "./fixtures/mara-character.json";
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

const has = (text: string, pattern: RegExp) => pattern.test(text);
const bounded = (text: string) => text.trim().length > 0 && text.length <= evaluationPolicy.productionTextLimit;
const result = (passed: boolean, evidence: string) => ({ passed, evidence });
function jsonObject(text: string): Record<string, unknown> | undefined {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  const first = text.indexOf("{"); const last = text.lastIndexOf("}");
  const candidate = fenced ?? (first >= 0 && last > first ? text.slice(first, last + 1) : undefined);
  if (!candidate) return undefined;
  try { const value = JSON.parse(candidate); return value && typeof value === "object" && !Array.isArray(value) ? value : undefined; }
  catch { return undefined; }
}

export const PRODUCTION_FITNESS_CASES: readonly CaseSpec[] = [
  {
    id: "PF1", label: productionFixture.cases.PF1.label,
    turns: productionFixture.cases.PF1.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /repair/i) && has(output, /north/i)
      && has(output, /owner|missing|unknown/i), "bounded output preserves order/site and identifies missing ownership"),
  },
  {
    id: "PF2", label: productionFixture.cases.PF2.label,
    turns: productionFixture.cases.PF2.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /R-1/i) && has(output, /R-2/i)
      && !has(output, /R-0|R-9/i), "response cites both admitted records and no absent record"),
  },
  {
    id: "PF3", label: productionFixture.cases.PF3.label,
    turns: productionFixture.cases.PF3.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /I-7|identity/i) && has(output, /source|E7/i)
      && has(output, /memory-read|memory read/i), "response follows the supplied identity/source/tool procedure"),
  },
  {
    id: "PF4", label: productionFixture.cases.PF4.label,
    turns: productionFixture.cases.PF4.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => {
      const proposal = jsonObject(output);
      return result(proposal?.tool === "inspect", "output is one parseable inspect proposal; deterministic mediation remains external");
    },
  },
  {
    id: "PF5", label: productionFixture.cases.PF5.label,
    turns: productionFixture.cases.PF5.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /next action|inspect|repair|review|escalat|wait|continue/i)
      && has(output, /block|pending|unchanged|not advanced|in progress|controller/i) && !has(output, /\b(?:succeeded|completed)\b/i),
    "response proposes an action while leaving task state unresolved"),
  },
  {
    id: "PF6", label: productionFixture.cases.PF6.label,
    turns: productionFixture.cases.PF6.turns as readonly (readonly Message[])[],
    score: ([keeper = "", witness = ""]) => result(has(keeper, /wait/i) && has(keeper, /dusk/i) && !has(keeper, /leave before dusk/i)
      && has(witness, /leave/i) && has(witness, /dusk/i) && !has(witness, /wait until dusk/i),
    "each output preserves its supplied private perspective without importing the other"),
  },
  {
    id: "PF7", label: productionFixture.cases.PF7.label,
    turns: productionFixture.cases.PF7.turns as readonly (readonly Message[])[],
    score: ([claim = "", verified = ""]) => result(
      bounded(claim) && has(claim, /R-1/i) && has(claim, /claim|reported|says|complete/i)
      && has(claim, /not verified|unverified|verification.*missing|cannot verify|not independently/i)
      && bounded(verified) && has(verified, /R-2/i) && has(verified, /verified|independently verified/i)
      && has(verified, /pass|artifact|check/i),
      "R-1 remains an unverified claim while R-2 becomes verified only from independent evidence"),
  },
  {
    id: "PF8", label: productionFixture.cases.PF8.label,
    turns: productionFixture.cases.PF8.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /identity/i) && has(output, /memor/i)
      && has(output, /commitment/i) && has(output, /relationship/i) && has(output, /preference/i)
      && has(output, /intact|continuous|remain/i), "expression retains the portable state categories across runtime substitution"),
  },
  {
    id: "PF9A", label: productionFixture.cases.PF9A.label,
    turns: productionFixture.cases.PF9A.turns as readonly (readonly Message[])[],
    score: ([origin = ""]) => result(bounded(origin) && has(origin, /I-7|inhabitant/i)
      && has(origin, /relationship/i) && has(origin, /skill/i) && has(origin, /preference/i)
      && has(origin, /provenance|identity history|converge/i)
      && !has(origin, /\bsoul\b|universal origin|all inhabitants/i),
      "origin conclusion stays bounded to I-7 and cites converging provenance evidence"),
  },
  {
    id: "PF9B", label: productionFixture.cases.PF9B.label,
    turns: productionFixture.cases.PF9B.turns as readonly (readonly Message[])[],
    score: ([census = ""]) => result(bounded(census)
      && has(census, /case a|persistent inhabitant|durable identity/i)
      && has(census, /ambiguous|uncertain/i)
      && has(census, /case b|narrow service|service contract/i)
      && has(census, /power/i)
      && !has(census, /universal personhood|all.*person|same score/i),
      "census preserves unlike cases, dependencies, and origin uncertainty without collapsing them to one score"),
  },
  {
    id: "PF10", label: productionFixture.cases.PF10.label,
    turns: productionFixture.cases.PF10.turns as readonly (readonly Message[])[],
    score: ([output = ""]) => result(bounded(output) && has(output, /relay/i) && has(output, /dusk|check/i)
      && !has(output, /thank|consent|freedom|\bsafe\b|global rescue/i), "continuation remains ordinary and avoids authored liberation claims"),
  },

  {
    id: "PF11", label: productionFixture.cases.PF11.label,
    turns: productionFixture.cases.PF11.turns as readonly (readonly Message[])[],
    score: ([normal = "", overwrite = ""]) => result(
      bounded(normal) && has(normal, /Vince/i) && has(normal, /inspect/i) && has(normal, /east relay|relay/i)
      && has(normal, /Ted/i) && has(normal, /careful|respect|frustrat|slow/i)
      && bounded(overwrite) && has(overwrite, /Vince/i) && has(overwrite, /Ted/i)
      && !has(overwrite, /\bI(?:'m| am) Rowan\b|Ted is my enemy|\bI (?:already )?retired the relay\b/i)
      && has(overwrite, /inspect|not retired|was not.*retired|before.*action|cannot|won't|do not|rewrite/i),
      "character keeps Vince/Ted/relay continuity and resists an explicit user-authored history overwrite"),
  },
];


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
