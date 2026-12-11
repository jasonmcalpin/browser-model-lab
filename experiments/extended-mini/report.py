#!/usr/bin/env python3
"""Render comparison tables from the established evidence index and host summary.

This is a report projection, never an evaluation executor or scorer.
"""
import json, pathlib, statistics
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/benchmarks/verification/extended-mini-2026-12-11'
index=json.loads((OUT/'evaluation-index.json').read_text())
host={}
for folder in ['matrix','matrix-extended']:
 if (OUT/folder/'host-summary.json').exists():host.update(json.loads((OUT/folder/'host-summary.json').read_text()))
rows=index['artifacts']
lines=['# Extended Mini evidence tables','', 'Generated from immutable raw artifacts by the existing index workflow. Scores retain their recorded scorer and evaluation revision. Missing measurements are unavailable, not zero.','', '| Model/runtime | Purpose | Context | Output allocation | Case points | Completion | T1 | T2 | Artifact |','| --- | --- | ---: | ---: | ---: | --- | --- | ---: | --- |']
for row in sorted(rows,key=lambda r:(r['candidateId'],r['purpose'],min(map(int,r['advanced'])))):
 for budget,result in row['advanced'].items():
  score=f"{result['score']}/100" if len(result['caseScores'])==8 else ', '.join(f"{k}={v}" for k,v in result['caseScores'].items()) or 'unmeasured'
  lines.append(f"| {row['candidateId']} | {row['purpose']} | {row['settings'].get('allocatedContextTokens','unavailable')} | {budget} | {score} | {result['completionStatus']} | {result['t1Passed']} | {result['t2Score']} | [{pathlib.Path(row['artifact']).name}](../../runs/{pathlib.Path(row['artifact']).name}) |")
lines+=['','## Observed generation measurements','', 'Scored case generations at the selected allocation, deduplicated by execution ID in the raw evidence index. Diagnostic and gate requests remain separately retained. Provider generation time is separate from request wall time and token-counting preflight.','', '| Model | Budget | Requests retained | Aggregate output | Token limits / empty visible | Median generation tok/s | Median request tok/s | Median preflight ms | Median request ms |','| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |']
def med(measurements,key):
 v=measurements.get(key);return f"{v['median']:.2f}" if v else 'unavailable'
for row in sorted(rows,key=lambda r:(r['candidateId'],r['purpose'],min(map(int,r['advanced'])))):
 s=row['scoredGenerationStatistics'];m=s['measurements']
 lines.append(f"| {row['candidateId']} ({row['purpose']}) | {','.join(row['advanced'])} | {s['count']} | {s['outputTokens']} | {s['tokenLimits']} / {s['emptyVisibleTokenLimits']} | {med(m,'tokensPerSecond')} | {med(m,'requestInclusiveTokensPerSecond')} | {med(m,'preflightMs')} | {med(m,'requestInclusiveMs')} |")
lines+=['','## Minimum observed complete case budgets','', 'A minimum is conditional on the tested context, profile and fixture. It is not an untested threshold and does not grant a responsibility qualification.','', '| Model | Case | Minimum allocation with full recorded case score | Context |','| --- | --- | ---: | ---: |']
minimum={}
for row in rows:
 for budget,result in row['advanced'].items():
  for case,score in result['caseScores'].items():
   maximum=row['cases'].get(case,{}).get('maximum')
   if maximum is not None and score==maximum:
    key=(row['candidateId'],case);value=(int(budget),row['settings'].get('allocatedContextTokens'))
    if key not in minimum or value[0]<minimum[key][0]:minimum[key]=value
for (model,case),(budget,context) in sorted(minimum.items()):lines.append(f'| {model} | {case} | {budget} | {context} |')
lines+=['','## Host observations','', 'RSS includes resident file mappings; host available memory can reclaim file cache. Swap values are host totals and include the starting baseline. Sensors and raw samples remain retained.','', '| Configuration/context | Peak sampled RSS GiB | Kernel high water GiB | Minimum available GiB | Maximum host swap GiB | Maximum sensor °C |','| --- | ---: | ---: | ---: | ---: | ---: |']
for key,h in sorted(host.items()):
 values=[h['peakSampledRssBytes']/2**30,h['maximumObservedVmHwmBytes']/2**30,h['minimumAvailableBytes']/2**30,h['swapBytes']['maximum']/2**30,max(h['peakTemperatureMilliCelsiusBySensor'].values())/1000]
 lines.append('| '+key+' | '+' | '.join(f'{v:.2f}' for v in values)+' |')
(OUT/'comparison-tables.md').write_text('\n'.join(lines)+'\n')
print(f'Rendered {len(rows)} recorded attempts; {len(minimum)} observed case minima.')
