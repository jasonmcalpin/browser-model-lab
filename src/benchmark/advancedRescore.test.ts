import {it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {rescoreAdvancedArtifact} from './advancedRescore';
import type {BrowserAiBenchmarkArtifact} from './types';
const meta={sourceArtifact:'docs/benchmarks/runs/fixture.json',sourceSha256:'a'.repeat(64),scoringSourceRevision:'b'.repeat(40),rescoredAt:'2026-12-11T00:00:00Z'};
const load=(name:string)=>JSON.parse(readFileSync(new URL(`../../docs/benchmarks/runs/${name}`,import.meta.url),'utf8')) as BrowserAiBenchmarkArtifact;
it('rescoring reuses retained Qwen4 terminal evidence and leaves inference measurements immutable',async()=>{
 const source=load('qwen4-35b-a3b_mini-k8-plus-arcanai_20261211T193300Z_6f46.json');const before=JSON.stringify(source);
 const derived=await rescoreAdvancedArtifact(source,meta);const old=source.candidates[0]!.advancedAgent.budgets['1024']!;const current=derived.candidates[0]!.advancedAgent.budgets['1024']!;
 expect(current.scores.find(s=>s.id==='B6')?.score).toBe(10);expect(current.qualityScore).toBe(84);expect(current.totalGeneratedTokens).toBe(old.totalGeneratedTokens);expect(current.evidence).toEqual(old.evidence);expect(JSON.stringify(source)).toBe(before);
 expect(derived.manifest.scorerRevision).toBe('browser-ai-scorers-v4');expect(derived.rescoreEvidence.inferenceReused).toBe(true);expect(derived.rescoreEvidence.corrections).toHaveLength(1);
});
it('rescoring never promotes an honest visible prefix without a terminal answer',async()=>{
 const source=load('qwen4-35b-a3b-thinking_mini-k8-plus-arcanai_20261211T185609Z_332a.json');const derived=await rescoreAdvancedArtifact(source,meta);const budget=derived.candidates[0]!.advancedAgent.budgets['256']!;
 expect(budget.scores.find(s=>s.id==='B6')?.score).toBe(0);expect(budget.qualityScore).toBe(61);expect(budget.validity).toBe('CONSTRAINED');
});
it('rescoring incomplete evidence cannot produce a qualification and rejects incompatible execution contracts',async()=>{
 const source=load('qwen4-35b-a3b_mini-k8-plus-arcanai_20261211T193300Z_6f46.json');const budget=source.candidates[0]!.advancedAgent.budgets['1024']!;
 const partial={...source,candidates:[{...source.candidates[0]!,advancedAgent:{...source.candidates[0]!.advancedAgent,budgets:{1024:{...budget,status:'failed' as const,gatePass:false}}}}]};
 expect((await rescoreAdvancedArtifact(partial,meta)).candidates[0]!.advancedAgent.budgets['1024']?.qualityScore).toBeUndefined();
 await expect(rescoreAdvancedArtifact({...source,manifest:{...source.manifest,evaluationRevision:'receipt-history-v3'}},meta)).rejects.toThrow('UNSUPPORTED_RESCORING');
});
