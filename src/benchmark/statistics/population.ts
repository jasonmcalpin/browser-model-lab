import {generateFixtureFromDefinition,definition} from '../gauntlets/reasoning/fixtures';
import {validateFixture} from '../gauntlets/reasoning/validation';
import {referenceAnswer,scoreReasoning} from '../gauntlets/reasoning/validators';
import type {CaseDefinition} from '../gauntlets/reasoning/domain';
import {assertCard,type TestCard} from '../test-cards/core.mjs';

/** Existing finite schedule generator. Canonical structure excludes cosmetic IDs. */
export function scheduleFrame(card:TestCard,seeds:readonly number[]) {
  assertCard(card);
  if(card.input.kind!=='legacy'||card.input.family!=='reasoning')throw Error('Population requires a finite reasoning card');
  const base=card.input.fragments.find(f=>f.target==='gauntlets/advanced-reasoning/cases.json')?.value as CaseDefinition;
  if(base?.validator!=='schedule'||base.dependencies.length)throw Error('Population supports independent schedule definitions only');
  const seen=new Set<string>();
  return seeds.flatMap(seed=>{
    const fixture=generateFixtureFromDefinition(base,{id:'reference',seed,partition:'reference'});
    const p=fixture.problem.schedule!;
    const structure=JSON.stringify({capacity:p.capacity,horizon:p.horizon,tasks:p.tasks.map(t=>({duration:t.duration,release:t.release,deadline:t.deadline,resources:t.resources.map(r=>p.resources.indexOf(r)),after:t.after.map(id=>p.tasks.findIndex(t=>t.id===id))}))});
    if(seen.has(structure))return [];seen.add(structure);
    return [{seed,structure,fixture}];
  });
}
/** Freeze a generated fixture as the existing driver's reference snapshot. */
export function populationCard(base:TestCard,fixture:ReturnType<typeof scheduleFrame>[number]['fixture'],id:string,population:string) {
  const card=structuredClone(base);card.id=id;card.revision=1;card.publication='draft';card.partition='diagnostic';
  card.purposes=['discovery','diagnostic'];card.title=`${base.title}: ${id}`;card.tags=[...card.tags,'population'];
  card.description=`Generated ${population} sample; ${base.description}`;
  card.provenance={source:population};
  if(card.input.kind!=='legacy')throw Error('Expected finite input');
  const c=card.input.fragments.find(f=>f.target==='gauntlets/advanced-reasoning/cases.json')!.value as CaseDefinition;
  c.id=id;c.revision=1;
  const f=structuredClone(fixture);f.caseId=id;f.caseRevision=1;f.id=`${id}.r1.reference.${f.seed}`;
  card.input.fragments.find(x=>x.target==='gauntlets/advanced-reasoning/reference-fixtures.json')!.value=f;
  validateFixture(f,[c]);
  const witness=referenceAnswer(f),score=scoreReasoning(f,JSON.stringify(witness));
  if(!score.passed)throw Error('Population oracle witness failed existing validator');
  assertCard(card);return {card,fixture:f,generatorRevision:definition.generatorRevision};
}
