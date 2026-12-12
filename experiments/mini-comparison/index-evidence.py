"""Index retained artifacts and their existing scores; never rescore evidence."""
import json,pathlib,hashlib,statistics,argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output-directory",default="docs/benchmarks/verification/mini-comparison-2026-12-11")
parser.add_argument("--evaluation-revision")
parser.add_argument("--scorer-revision")
parser.add_argument("--planned-jobs",type=int,default=20)
parser.add_argument("--planned-extended",type=int,default=0)
options=parser.parse_args()
root=pathlib.Path(__file__).resolve().parents[2];exclusions={x['artifact']:x for x in json.loads((root/'catalog/evidence-exclusions.json').read_text())['exclusions']};out=root/options.output_directory;rows=[]
for p in sorted((root/'docs/benchmarks/runs').glob('*20261211*.json')):
 r=json.loads(p.read_text());
 if options.evaluation_revision and r.get('manifest',{}).get('evaluationRevision')!=options.evaluation_revision:continue
 if options.scorer_revision and r.get('manifest',{}).get('scorerRevision')!=options.scorer_revision:continue
 c=r['candidates'][0];generations={}
 def visit(x):
  if isinstance(x,dict):
   response=x.get('providerResponse');usage=x.get('contextUsage');metrics=x.get('metrics')
   if isinstance(response,dict) and usage is not None and metrics is not None:
    generations[response['executionId']]={'usage':usage,'metrics':metrics,'finishReason':response.get('finishReason'),'visibleCharacters':len(response.get('text','')),'reasoningCharacters':len(response.get('reasoning','')),'reportedUsage':response.get('usage',{})}
   for v in x.values():visit(v)
  elif isinstance(x,list):
   for v in x:visit(v)
 visit(c)
 budgets=c['advancedAgent']['budgets'];pf=c.get('productionFitness')
 row={'artifact':str(p.relative_to(root)),'inferenceArtifact':r.get('rescoreEvidence',{}).get('sourceArtifact',str(p.relative_to(root))),'exclusion':exclusions.get(str(p.relative_to(root))),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'schema':r['schemaVersion'],'evaluationRevision':r['manifest'].get('evaluationRevision'),'scorerRevision':r['manifest'].get('scorerRevision'),'purpose':r['manifest'].get('purpose','qualification'),'executionDependency':r['manifest'].get('executionDependency'),'configurationId':r['environment']['externalRuntime']['configurationId'],'candidateId':c['candidateId'],'benchmarkRevision':r['benchmarkRevision'],'settings':r['settings'],'validity':c['validity'],'failureCount':len(c['failures']),'compatibility':c['compatibilityQualification'],'production':{k:pf.get(k) for k in ['score','maximum','passed','validity','medianTtftMs','modelMs','endToEndMs','totalGeneratedTokens']} if pf else None,'advanced':{k:{'qualityStatus':b['qualityStatus'],'validity':b['validity'],'score':sum(x['score'] for x in b['scores']) if b['scores'] else None,'caseScores':{x['id']:x['score'] for x in b['scores']},'status':b['status'],'completionStatus':b.get('completionStatus'),'caseStatus':b.get('caseStatus'),'failureLocation':b.get('failureLocation'),'failure':b.get('failure'),'failureAttribution':b.get('failureAttribution'),'gates':b.get('gates'),'t1Passed':b.get('t1',{}).get('passed'),'t2Score':b.get('t2',{}).get('score'),'g1Passed':c['advancedAgent']['g1']['passed']} for k,b in budgets.items()},'recordedGenerationCoverage':{'note':'Deduplicated execution IDs in retained generation events; excludes requests without stored events, not a full request count','count':len(generations),'inputTokens':sum(x['usage']['inputTokens'] for x in generations.values()),'outputTokens':sum(x['usage']['outputTokens'] for x in generations.values()),'tokenLimitGenerations':sum(x['metrics']['termination']=='TOKEN_LIMIT' for x in generations.values()),'emptyVisibleTokenLimits':sum(x['metrics']['termination']=='TOKEN_LIMIT' and not x['visibleCharacters'] for x in generations.values()),'reasoningTokenCount':None,'visibleTokenCount':None},'diagnosticRoles':c['diagnostics']['roles']}
 def distribution(values):
  values=[v for v in values if isinstance(v,(int,float))]
  return {'count':len(values),'minimum':min(values),'median':statistics.median(values),'maximum':max(values),'sum':sum(values)} if values else None
 def generation_stats(values):
  return {'count':len(values),'inputTokens':sum(x['usage'].get('inputTokens',0) for x in values),'outputTokens':sum(x['usage'].get('outputTokens',0) for x in values),
   'reasoningTokens':distribution([x['reportedUsage'].get('reasoningTokens') for x in values]),'visibleOutputTokens':distribution([x['reportedUsage'].get('visibleOutputTokens') for x in values]),
   'reasoningCharacters':sum(x['reasoningCharacters'] for x in values),'visibleCharacters':sum(x['visibleCharacters'] for x in values),
   'tokenLimits':sum(x['metrics']['termination']=='TOKEN_LIMIT' for x in values),'emptyVisibleTokenLimits':sum(x['metrics']['termination']=='TOKEN_LIMIT' and not x['visibleCharacters'] for x in values),
   'maximumPreparedInput':max((x['usage'].get('inputTokens',0) for x in values),default=None),'maximumTotalConsumed':max((x['usage'].get('totalConsumed',0) for x in values),default=None),
   'measurements':{key:distribution([x['metrics'].get(key) for x in values]) for key in ['generatedTokens','generationMs','tokensPerSecond','requestPreparationMs','preflightMs','requestInclusiveMs','requestInclusiveTokensPerSecond','firstReasoningMs','firstVisibleMs','firstToolCallMs']}}
 row['generationStatistics']=generation_stats(list(generations.values()))
 row['scoredGenerationStatistics']=generation_stats([generations[entry['result']['providerResponse']['executionId']] for result in budgets.values() for entry in result.get('evidence',[]) if entry.get('caseId','').startswith('B') and entry.get('result',{}).get('providerResponse',{}).get('executionId') in generations])
 row['cases']={}
 for budget,result in budgets.items():
  for case_id in result.get('rawOutputs',{}):
   values=[]
   for entry in result.get('evidence',[]):
    if entry.get('caseId')==case_id and entry.get('result',{}).get('providerResponse',{}).get('executionId') in generations:
     values.append(generations[entry['result']['providerResponse']['executionId']])
   score=next((score for score in result.get('scores',[]) if score['id']==case_id),None)
   row['cases'][case_id]={'score':score['score'] if score else None,'maximum':score['maximum'] if score else None,'statistics':generation_stats(values)}
 rows.append(row)
(out/'evaluation-index.json').write_text(json.dumps({'plannedJobs':options.planned_jobs,'plannedExtendedConditions':options.planned_extended,'recordedAttempts':len(rows),'referenceJobs':sum(x['exclusion'] is None for x in rows),'supersededAttempts':sum(x['exclusion'] is not None for x in rows),'referenceCompletedSuiteJobs':sum(x['exclusion'] is None and (bool(x['production']) or any(b['status']=='complete' for b in x['advanced'].values())) for x in rows),'referenceFailedSuiteJobs':sum(x['exclusion'] is None and any(b['status']=='failed' for b in x['advanced'].values()) for x in rows),'referenceGatedAdvancedJobs':sum(x['exclusion'] is None and any(b['status']=='complete' and b['score'] is None for b in x['advanced'].values()) for x in rows),'referenceFullAdvancedJobs':sum(x['exclusion'] is None and x['purpose']=='qualification' and any(b['status']=='complete' and len(b['caseScores'])==8 for b in x['advanced'].values()) for x in rows),'completedDiscoveryJobs':sum(x['exclusion'] is None and x['purpose']=='discovery' and all(b['status']=='complete' for b in x['advanced'].values()) for x in rows),'artifacts':rows},indent=2)+'\n')
print(json.dumps([{'configuration':r['configurationId'],'purpose':r['purpose'],'advanced':{k:{'score':b['score'],'status':b['status'],'completionStatus':b['completionStatus']} for k,b in r['advanced'].items()}} for r in rows],indent=2))
