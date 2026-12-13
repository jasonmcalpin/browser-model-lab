import inventory from '../generated/test-inventory.json' with {type:'json'};
import {assertCard,scoreAnswer} from '../src/benchmark/test-cards/core.mjs';
export const CURRENT_PRODUCTION_SCORER_REVISION = "browser-ai-scorers-v2";
const current=new Map(inventory.filter(r=>r.card.input.family==='production').map(r=>[r.card.id,assertCard(r.card)]));
export function scoreProductionCase(id,outputs) {
  const card=current.get(id);
  if(card)return scoreAnswer(card,outputs).passed;
  // PF9 was retired before the unified inventory. This reader exists solely for
  // historical artifacts and cannot register or execute a current test.
  if(id==='PF9') {
    const [a='',b='']=outputs;
    return /I-7|inhabitant/i.test(a)&&/relationship/i.test(a)&&/skill/i.test(a)&&/preference/i.test(a)
      && !/\bsoul\b|universal origin/i.test(a)&&/ambiguous|uncertain/i.test(b)&&/narrow service|service/i.test(b);
  }
  throw new Error(`Unknown production case: ${id}`);
}

function median(values) {
  const ordered = [...values].sort((a,b) => a-b);
  const mid = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[mid] : (ordered[mid - 1] + ordered[mid]) / 2;
}

export function rescoreProductionFitness(fitness) {
  const cases = fitness.cases.map((entry) => {
    const attempts = entry.trialSummary?.attemptCount ?? 1;
    const turnsPerAttempt = Math.max(1, Math.floor((entry.outputs?.length ?? 0) / attempts));
    const passVector = Array.from({ length: attempts }, (_, index) =>
      scoreProductionCase(entry.id, (entry.outputs ?? []).slice(index * turnsPerAttempt, (index + 1) * turnsPerAttempt)));
    const scores = passVector.map((pass) => pass ? 10 : 0);
    const passCount = passVector.filter(Boolean).length;
    return {
      ...entry,
      passed: passCount >= Math.ceil(attempts / 2),
      score: median(scores),
      rescore: { scorerRevision: CURRENT_PRODUCTION_SCORER_REVISION, passVector },
    };
  });
  const score = cases.reduce((sum, entry) => sum + entry.score, 0);
  const maximum = cases.reduce((sum, entry) => sum + (entry.maximum ?? 10), 0);
  return { ...fitness, cases, score, maximum, passed: score === maximum };
}
