import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTestCards, hash } from './test-card-inventory.mjs';
import { scoreAnswer, preview, resolveGauntlet, validateCard } from '../src/benchmark/test-cards/core.mjs';
const read = p => JSON.parse(readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const cards = readTestCards({path:'test-cards/collections/knowledge-curation'}).map(f=>f.card);
const examples = read('experiments/knowledge-curation/validation/answers.json');
const gauntlet = read('gauntlets/collections/knowledge-curation.json');
for (const example of examples) test(`${example.id}: independently authored valid, alternative and invalid answers`, () => {
  const card=cards.find(c=>c.id===example.id);
  const encode=answers=>answers.map(a=>JSON.stringify(a));
  assert.equal(scoreAnswer(card,encode(example.answers)).score,card.scoring.maximum);
  // Reordered sets/object fields and different free labels are valid alternatives.
  const alternative=structuredClone(example.answers);
  function reorder(v) {
    if(Array.isArray(v)) return v.map(reorder); // Tuple order carries relational meaning.
    if(v&&typeof v==='object') return Object.fromEntries(Object.entries(v).reverse().map(([k,x])=>[k,k==='label'?'An alternative concept name':reorder(x)]));
    return v;
  }
  for(const r of card.scoring.rules.filter(r=>['set','evidence'].includes(r.primitive))){
    let parent=alternative[r.turn??alternative.length-1];
    for(const key of r.path.slice(0,-1)) parent=parent[key];
    parent[r.path.at(-1)].reverse();
  }
  assert.equal(scoreAnswer(card,encode(alternative.map(reorder))).score,card.scoring.maximum);
  const invalid=scoreAnswer(card,encode(example.invalid));
  assert.equal(invalid.passed,false);
  assert.equal(invalid.components.find(c=>c.description===example.fails)?.passed,false,example.fails);
  assert.ok(invalid.score<card.scoring.maximum);
  if(card.scoring.rules.some(r=>r.primitive==='evidence')){
    const invented=structuredClone(example.answers),r=card.scoring.rules.find(r=>r.primitive==='evidence');
    let parent=invented[r.turn??invented.length-1];
    for(const k of r.path.slice(0,-1))parent=parent[k];
    parent[r.path.at(-1)].push('NONEXISTENT-SOURCE');
    assert.equal(scoreAnswer(card,encode(invented)).score,0,'Invented required proof must be critical');
  }
  const malformed=scoreAnswer(card,example.answers.map(()=>'{invalid'));
  assert.equal(malformed.score,0);
});
test('knowledge curation composition pins all independent cards and preserves discovery scope',async()=>{
  const selected=await resolveGauntlet(gauntlet,cards);
  assert.equal(selected.length,16);
  assert.equal(cards.filter(c=>c.partition==='held-out').length,4);
  assert.ok(selected.every(s=>s.required&&s.digest===hash(s.card)));
  assert.deepEqual([...new Set(cards.map(c=>c.difficulty))].sort(),[1,2,3,4]);
  for(const c of cards){
    assert.equal(c.input.kind,'conversation');assert.deepEqual(c.dependencies,[]);assert.deepEqual(c.requirements.tools,[]);
    const modelInput=JSON.stringify(preview(c));
    assert.ok(!modelInput.includes('"primitive":')&&!modelInput.includes('"critical":'));
    assert.ok(c.purposes.includes('discovery'));
  }
});
test('unsupported author executable behavior remains rejected by existing schema',()=>{
  const bad=structuredClone(cards[0]);bad.scoring.rules[0].primitive='execute-javascript';
  assert.ok(validateCard(bad).length>0);
});
