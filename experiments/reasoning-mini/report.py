#!/usr/bin/env python3
"""Project retained Advanced Reasoning evidence; never execute or rescore models."""
import argparse,collections,hashlib,json,pathlib,statistics
ROOT=pathlib.Path(__file__).resolve().parents[2]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--evidence-directory',default='docs/benchmarks/verification/advanced-reasoning-mini-2026-12-12')
args=parser.parse_args();OUT=ROOT/args.evidence_directory
manifest=json.loads((ROOT/'experiments/reasoning-mini/reference-manifest.json').read_text())
source=json.loads((OUT/'reference-source.json').read_text())
source_records=json.loads((OUT/'reference-source-revisions.json').read_text()) if (OUT/'reference-source-revisions.json').exists() else {'sources':[source]}
allowed_sources={entry['benchmarkRevision'] for entry in source_records['sources']}
active_scorer=json.loads((ROOT/'gauntlets/advanced-reasoning/definition.json').read_text())['scorerRevision']
def canonical(value):return json.dumps(value,sort_keys=True,separators=(',',':'))
planned={}
for plan in manifest['plans']:
    card=json.loads((ROOT/f"experiments/extended-mini/{plan['model']}/model.json").read_text())['candidate'];model=card['id']
    plan_data=json.loads((ROOT/f"plans/{plan['plan']}.json").read_text());profile=json.loads((ROOT/plan_data['execution']['runtimeConfig']).read_text())
    for budget in plan['budgets']:
        key=(model,profile['configurationId'],budget,canonical(plan['selection']))
        planned[key]={'model':model,'modelKey':plan['model'],'declaredModelRevision':card['revision'],'declaredQuantization':card['dtype'],'configuration':profile['configurationId'],'budget':budget,'selection':plan['selection'],'plan':plan['plan'],'phase':plan['phase'],'context':plan['context']}
rows=[];attempts=[];matched=collections.defaultdict(list);diagnostics=[]
descriptors=json.loads((ROOT/'gauntlets/advanced-reasoning/cases.json').read_text())
recovery=json.loads((OUT/'connection-recovery.json').read_text()) if (OUT/'connection-recovery.json').exists() else None
continuation=json.loads((ROOT/f"plans/{recovery['continuationPlan']}.json").read_text()) if recovery else None
continuation_profile=json.loads((ROOT/continuation['execution']['runtimeConfig']).read_text()) if continuation else None
def selected_ids(selection):
    return {c['id'] for c in descriptors if (not selection.get('cases') or c['id'] in selection['cases']) and (not selection.get('levels') or c['difficulty'] in selection['levels']) and (not selection.get('categories') or c['category'] in selection['categories'])}
def distribution(values):
    values=[v for v in values if isinstance(v,(int,float))]
    return {'count':len(values),'minimum':min(values),'median':statistics.median(values),'maximum':max(values),'sum':sum(values)} if values else None
def measurements(turns):
    results=[t['result'] for t in turns if t.get('result')]
    formats=[t['score']['answerFormat'] for t in turns if t.get('score',{}).get('answerFormat')]
    return {'invocationAttempts':len(turns),'completedGenerations':len(results),'failedOrUnavailableInvocations':sum(not t.get('result') for t in turns),'requests':len(results),'inputTokens':sum(r.get('contextUsage',{}).get('inputTokens',0) for r in results) if results else None,'outputTokens':sum(r['metrics'].get('generatedTokens',0) for r in results) if results else None,'usageScope':'Completed generation results only; additional failed invocation usage remains in failure evidence when exposed.',
        'answerFormats':dict(collections.Counter(f['selection'] for f in formats)) if formats else None,'strictJsonGenerations':sum(f['strictJson'] for f in formats) if formats else None,
        'firstGeneratedEventFromRequestMs':distribution([r['metrics']['firstTokenMs']+r['metrics']['requestPreparationMs'] for r in results if r['metrics'].get('firstTokenMs') is not None and r['metrics'].get('requestPreparationMs') is not None]),
        'reasoningTokenUsage':distribution([r['metrics'].get('reasoningTokens') for r in results]),'visibleTokenUsage':distribution([r['metrics'].get('visibleOutputTokens') for r in results]),
        'tokenLimits':sum(r['metrics']['termination']=='TOKEN_LIMIT' for r in results),'noVisibleAnswers':sum(not r['final'].strip() for r in results),
        'reasoningEventsObserved':sum((r['metrics'].get('firstReasoningMs') is not None or bool(r.get('providerResponse',{}).get('reasoning'))) for r in results),
        'preparedInput':distribution([r.get('contextUsage',{}).get('inputTokens') for r in results]),'generatedOutput':distribution([r['metrics'].get('generatedTokens') for r in results]),'promptProcessingMs':distribution([r['metrics'].get('providerTimings',{}).get('inputProcessingMs') for r in results]),'cachedInputTokens':distribution([r.get('providerResponse',{}).get('usage',{}).get('cachedInputTokens') for r in results]),'effectiveRequestDeadlineMs':distribution([r['metrics'].get('executionDeadline',{}).get('totalMs') for r in results]),
        'metrics':{key:distribution([r['metrics'].get(key) for r in results]) for key in ['generationMs','tokensPerSecond','preflightMs','requestPreparationMs','requestInclusiveMs','requestInclusiveTokensPerSecond','firstTokenMs','firstReasoningMs','firstVisibleMs','firstToolCallMs']}}
documents={}
for path in sorted((ROOT/'docs/benchmarks/runs').glob('*.json')):
    content=path.read_bytes();artifact=json.loads(content)
    if artifact.get('suite')=='advanced-reasoning':documents[str(path.relative_to(ROOT))]={'path':path,'artifact':artifact,'sha256':hashlib.sha256(content).hexdigest()}
superseded={}
for ref,entry in documents.items():
    artifact=entry['artifact'];evidence=artifact.get('rescoreEvidence',{})
    if evidence.get('inferenceReused') and artifact['manifest']['scorerRevision']==active_scorer:
        original=documents.get(evidence['sourceArtifact'])
        if not original or original['sha256']!=evidence['sourceSha256'] or original['artifact']['manifest']!=artifact.get('originalManifest'):raise ValueError('Derived reasoning evidence lacks its immutable source: '+ref)
        superseded[evidence['sourceArtifact']]=ref
historical=[]
for ref,entry in documents.items():
    path=entry['path'];artifact=entry['artifact']
    if ref in superseded or artifact['manifest']['scorerRevision']!=active_scorer:
        historical.append({'artifact':ref,'sha256':entry['sha256'],'scorerRevision':artifact['manifest']['scorerRevision'],'supersededBy':superseded.get(ref)});continue
    if artifact.get('manifest',{}).get('benchmarkRevision') not in allowed_sources:
        diagnostics.append({'artifact':str(path.relative_to(ROOT)),'benchmarkRevision':artifact.get('benchmarkRevision'),'purpose':artifact.get('manifest',{}).get('purpose'),'selection':artifact.get('manifest',{}).get('reasoningSelection')});continue
    selection=artifact['manifest']['reasoningSelection'];profile=artifact['environment'].get('externalRuntime',{})
    for candidate in artifact['candidates']:
        for budget in artifact['settings']['reasoningBudgets']:
            key=(candidate['candidateId'],profile.get('configurationId'),budget,canonical(selection))
            if key not in planned:
                # Explicit crash recovery splits exactly one original job; preserve
                # both artifacts and account for their union without rerunning cases.
                recovered=artifact.get('recoveryEvidence')
                original=artifact['manifest']['reasoningSelection'].copy()
                if recovered:original=recovered['originalSelection']
                elif continuation and selection==continuation['reasoning'] and profile.get('configurationId')==continuation_profile['configurationId']:
                    original.pop('cases',None)
                else:continue
                original_key=(candidate['candidateId'],profile.get('configurationId'),budget,canonical(original))
                if original_key not in planned or not selected_ids(selection)<=selected_ids(original):continue
                key=original_key
            if candidate.get('revision')!=planned[key]['declaredModelRevision'] or candidate.get('dtype')!=planned[key]['declaredQuantization']:
                diagnostics.append({'artifact':ref,'reason':'Candidate revision or quantization differs from reference declaration'});continue
            observations=[o for o in candidate['reasoningGauntlet']['observations'] if o['budget']==budget]
            complete=all(o['completionStatus'] in ['correct-completion','completed-with-failed-cases'] for o in observations) and {o['fixture']['caseId'] for o in observations}==selected_ids(planned[key]['selection'])
            attempt={'artifact':str(path.relative_to(ROOT)),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'model':candidate['candidateId'],'configuration':profile.get('configurationId'),'context':profile.get('context'),'budget':budget,'plan':planned[key]['plan'],'phase':planned[key]['phase'],'complete':complete,'observations':len(observations),'qualification':candidate['reasoningGauntlet']['qualifications'].get(str(budget)),'measurements':measurements([t for o in observations for t in o['turns']])}
            attempt['scorerRevision']=artifact['manifest']['scorerRevision'];attempt['inferenceArtifact']=artifact.get('rescoreEvidence',{}).get('sourceArtifact',ref)
            attempt['declaredModelRevision']=candidate.get('revision');attempt['declaredQuantization']=candidate.get('dtype')
            attempt['executionSourceRevision']=artifact['manifest']['benchmarkRevision'];attempt['scoringSourceRevision']=artifact.get('rescoreEvidence',{}).get('scoringSourceRevision',artifact['manifest']['benchmarkRevision'])
            attempts.append(attempt);matched[key].append(attempt)
            for o in observations:
                trial=o.get('trialSummary');passed=bool(trial and trial['passCount']>=((trial['attemptCount']+1)//2) and o['completionStatus'] in ['correct-completion','completed-with-failed-cases'])
                rows.append({'artifact':str(path.relative_to(ROOT)),'model':candidate['candidateId'],'configuration':profile.get('configurationId'),'context':profile.get('context'),'plan':planned[key]['plan'],'phase':planned[key]['phase'],'category':o['fixture']['category'],'difficulty':o['fixture']['difficulty'],'caseId':o['fixture']['caseId'],'fixtureId':o['fixture']['id'],'variant':o['fixture']['variant'],'partition':o['fixture']['partition'],'generatorRevision':o['fixture']['generatorRevision'],'seed':o['fixture']['seed'],'materialization':o['fixture'].get('materialization'),'complexity':o['fixture']['characteristics'],'budget':budget,'inputTarget':o.get('inputTarget'),'completionStatus':o['completionStatus'],'complete':o['completionStatus'] in ['correct-completion','completed-with-failed-cases'],'passed':passed,'score':trial['medianScore'] if trial else None,'failure':o.get('failure'),'wallMs':o.get('wallMs'),'calibrationMs':sum(x['durationMs'] for x in o.get('calibration',[])),'trialAttemptCount':trial['attemptCount'] if trial else 0,'measurements':measurements(o['turns']),'turns':[{'trial':t['trial'],'stage':t['stage'],'classification':t.get('score',{}).get('classification'),'score':t.get('score',{}).get('score'),'passed':t.get('score',{}).get('passed'),'components':t.get('score',{}).get('components'),'critical':t.get('score',{}).get('critical'),'executionConditions':t.get('executionConditions',[]),'failure':t.get('failure')} for t in o['turns']]})
                rows[-1]['evidenceJournal']=artifact.get('evidenceJournal',{}).get('path')
                rows[-1]['wallMeasurement']='UTC journal boundaries; reconstructed, original monotonic case wall unavailable' if artifact.get('recoveryEvidence') else 'runtime monotonic case duration' if o.get('wallMs') is not None else 'unavailable'
                rows[-1]['scorerRevision']=artifact['manifest']['scorerRevision'];rows[-1]['inferenceArtifact']=attempt['inferenceArtifact']
                rows[-1]['declaredModelRevision']=candidate.get('revision');rows[-1]['declaredQuantization']=candidate.get('dtype')
                rows[-1]['executionSourceRevision']=attempt['executionSourceRevision'];rows[-1]['scoringSourceRevision']=attempt['scoringSourceRevision']
                for projected,turn in zip(rows[-1]['turns'],o['turns']):projected['answerFormat']=(turn.get('score') or {}).get('answerFormat')
                if artifact.get('rescoreEvidence',{}).get('inferenceReused'):
                    prior_candidate=next(c for c in documents[attempt['inferenceArtifact']]['artifact']['candidates'] if c['candidateId']==candidate['candidateId'])
                    prior=next(x for x in prior_candidate['reasoningGauntlet']['observations'] if x['fixture']['id']==o['fixture']['id'] and x['budget']==o['budget'])
                    rows[-1]['historicalScore']=(prior.get('trialSummary') or {}).get('medianScore')
                    rows[-1]['historicalScorerRevision']=artifact['originalManifest']['scorerRevision']
                    for projected,turn in zip(rows[-1]['turns'],o['turns']):
                        old=next(t for t in prior['turns'] if t['trial']==turn['trial'] and t['stage']==turn['stage'])
                        projected['historicalClassification']=(old.get('score') or {}).get('classification');projected['historicalScore']=(old.get('score') or {}).get('score')
resource_windows=[]
for path in sorted(OUT.glob('*/case-resource-summary.json')):
    resource_windows.extend({**window,'source':str(path.relative_to(ROOT))} for window in json.loads(path.read_text()))
for row in rows:
    row['sampledResources']=[window for window in resource_windows if window['journal']==row['evidenceJournal'] and window['fixtureId']==row['fixtureId'] and window['budget']==row['budget']]
    row['perCaseResourceMeasurement']='sampled-window' if row['sampledResources'] else 'unavailable; deployment-group evidence only'
completed_jobs=0
for key,condition in planned.items():
    covered=[r for r in rows if r['model']==condition['model'] and r['configuration']==condition['configuration'] and r['budget']==condition['budget'] and r['plan']==condition['plan'] and r['complete']]
    expected={(case,variant) for case in selected_ids(condition['selection']) for variant in condition['selection'].get('variants',['reference'])}
    if {(r['caseId'],r['variant']) for r in covered}>=expected:completed_jobs+=1
operational_failures=[]
for path in sorted(OUT.glob('*/operations.json')):
    operation=json.loads(path.read_text())
    for c in operation['configurations']:
        if c.get('failure') or c.get('resourceGuard'):
            operational_failures.append({'scope':path.parent.name,'modelKey':c['key'],'context':c.get('preflight',{}).get('context'),'failure':c.get('failure'),'resourceGuard':c.get('resourceGuard'),'source':str(path.relative_to(ROOT))})
unexecuted=[]
for key,condition in planned.items():
    if not matched[key]:unexecuted.append({**condition,'operationalEvidence':[f for f in operational_failures if f['modelKey']==condition['modelKey'] and f['context']==condition['context']]})
index={'activeScorerRevision':active_scorer,'plannedJobs':len(planned),'plannedCaseConditions':manifest['plannedCaseConditions'],'recordedAttempts':len(attempts),'completedJobs':completed_jobs,'completedCases':sum(r['complete'] for r in rows),'successfulCases':sum(r['passed'] for r in rows),'unexecutedJobs':unexecuted,'operationalFailures':operational_failures,'historicalScoringArtifacts':historical,'diagnosticOrOtherSourceArtifacts':diagnostics,'attempts':attempts,'observations':rows}
(OUT/'evaluation-index.json').write_text(json.dumps(index,indent=2)+'\n')
lines=['# Advanced Reasoning Mini evidence tables','',f"Scorer `{active_scorer}`. Planned {len(planned)} jobs / {manifest['plannedCaseConditions']} selected case conditions. Recorded {len(attempts)} scoring artifacts; {completed_jobs} complete reference conditions, including explicit recovered-prefix/continuation coverage. These are discovery observations, not an overall qualification. Historical/superseded scoring artifacts are listed separately in the evidence index and never duplicate inference measurements here.",'','## Capability by difficulty and output allocation','','| Model | Configuration | Category | Level | Case / variant | Context | Input target | Budget | Completed / measured | Successful | Mean recorded points |','| --- | --- | --- | ---: | --- | ---: | ---: | ---: | --- | ---: | ---: |']
groups=collections.defaultdict(list)
for r in rows:groups[r['model'],r['configuration'],r['category'],r['difficulty'],r['caseId']+'/'+r['variant'],r['context'],r['inputTarget'] or 0,r['budget']].append(r)
for key,values in sorted(groups.items()):
    measured=[r['score'] for r in values if r['complete'] and r['score'] is not None]
    lines.append('| '+' | '.join(map(str,key))+f" | {sum(r['complete'] for r in values)}/{len(values)} | {sum(r['passed'] for r in values)} | {statistics.mean(measured):.2f} |" if measured else '| '+' | '.join(map(str,key))+f" | {sum(r['complete'] for r in values)}/{len(values)} | unmeasured | unmeasured |")
lines+=['','## Minimum observed successful output allocation','','Conditional on the recorded fixture/variant and context. A selected minimum is not an untested threshold or a responsibility qualification. Missing success remains unestablished.','','| Model | Configuration | Category | Level | Case / variant | Context | Input target | Minimum successful budget |','| --- | --- | --- | ---: | --- | ---: | ---: | ---: |']
minimum={}
for r in rows:
    key=(r['model'],r['configuration'],r['category'],r['difficulty'],r['caseId']+'/'+r['variant'],r['context'],r['inputTarget'] or 0)
    if r['passed'] and (key not in minimum or r['budget']<minimum[key]):minimum[key]=r['budget']
for key,budget in sorted(minimum.items()):lines.append('| '+' | '.join(map(str,key))+f' | {budget} |')
lines+=['','## Operational measurements by job','','Generation throughput is provider-reported where available. Request-inclusive timing, calibration and preflight remain distinct. Output is aggregate generation, not an inferred visible/reasoning token split.','','| Model | Phase | Budget | Requests | Aggregate output | Token limits | Prepared input maximum | Median generation tok/s | Median request ms |','| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
def median(data,key):
    value=data['metrics'].get(key);return f"{value['median']:.2f}" if value else 'unavailable'
for a in attempts:
    m=a['measurements'];prepared=m['preparedInput']['maximum'] if m['preparedInput'] else 'unavailable';lines.append(f"| {a['model']} | {a['phase']} | {a['budget']} | {m['requests']} | {m['outputTokens'] if m['outputTokens'] is not None else 'unavailable'} | {m['tokenLimits']} | {prepared} | {median(m,'tokensPerSecond')} | {median(m,'requestInclusiveMs')} |")
lines+=['','## Failure distinctions','','Incorrect or partial solutions are case observations. Token exhaustion is an execution constraint; unavailable responses are not zero scores.','','| Kind | Recorded turns |','| --- | ---: |']
kinds=collections.Counter(t['classification'] or (t.get('failure') or {}).get('classification','unmeasured') for r in rows for t in r['turns'])
for kind,count in sorted(kinds.items()):lines.append(f'| {kind} | {count} |')
(OUT/'comparison-tables.md').write_text('\n'.join(lines)+'\n')
complexity=['# Reference fixture complexity','','These are declared measurable characteristics of the fixed reference fixtures; input targets do not replace actual prepared-input measurements.','','| Case | Category | Level | Characteristics |','| --- | --- | ---: | --- |']
for fixture in json.loads((ROOT/'gauntlets/advanced-reasoning/reference-fixtures.json').read_text()):
    complexity.append('| '+fixture['caseId']+' | '+fixture['category']+' | '+str(fixture['difficulty'])+' | '+', '.join(k+'='+str(v) for k,v in fixture['characteristics'].items())+' |')
(OUT/'fixture-complexity.md').write_text('\n'.join(complexity)+'\n')
operational=['# Per-case operational evidence','','Each row retains its category, difficulty, variant, budget and context condition. Request seconds sum the measured generation requests within that case; calibration and other harness overhead are separate in the evidence index. RSS and temperatures are sampled case windows, not exclusive resource ownership. Earlier untimestamped cases remain unavailable here and retain deployment-group measurements.','','| Model | Category / level | Case / variant | Budget | Context | Input target | Prepared maximum | Generated total | Request seconds | Sampled RSS GiB | CPU °C | GPU °C |','| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |']
def shown(value,divisor=1):return 'unavailable' if value is None else f'{value/divisor:.2f}'
for row in sorted(rows,key=lambda r:(r['model'],r['category'],r['difficulty'],r['variant'],r['budget'],r['inputTarget'] or 0)):
    metrics=row['measurements'];windows=row['sampledResources']
    peak=lambda key:max((w[key] for w in windows if w.get(key) is not None),default=None)
    temperature=lambda device:max((w.get('peakTemperatureCelsiusByDevice',{}).get(device) for w in windows if w.get('peakTemperatureCelsiusByDevice',{}).get(device) is not None),default=None)
    values=[row['model'],f"{row['category']} / {row['difficulty']}",f"{row['caseId']} / {row['variant']}",row['budget'],row['context'],row['inputTarget'] or 'default',metrics['preparedInput']['maximum'] if metrics['preparedInput'] else 'unavailable',metrics['outputTokens'] if metrics['outputTokens'] is not None else 'unavailable',shown((metrics['metrics'].get('requestInclusiveMs') or {}).get('sum'),1000),shown(peak('peakSampledRssBytes'),2**30),shown(temperature('k10temp')),shown(temperature('amdgpu'))]
    operational.append('| '+' | '.join(map(str,values))+' |')
(OUT/'case-operational-tables.md').write_text('\n'.join(operational)+'\n')
print(json.dumps({key:index[key] for key in ['plannedJobs','plannedCaseConditions','recordedAttempts','completedJobs','completedCases','successfulCases']}))
