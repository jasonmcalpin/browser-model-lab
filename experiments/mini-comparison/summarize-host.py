#!/usr/bin/env python3
"""Project retained operator samples and llama.cpp timing logs; never score models."""
import json,pathlib,re,statistics
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'docs/benchmarks/verification/mini-comparison-2026-12-11'
result={}
def fields(s):return {m[0]:int(m[1]) for m in re.findall(r'^([^ :]+):\s+(\d+)',s,re.M)}
for p in sorted(OUT.glob('telemetry-*.jsonl')):
    key=p.stem.removeprefix('telemetry-');rows=[json.loads(s) for s in p.read_text().splitlines()];rss=[];hwm=[];read=[];write=[];temps={};available=[];swap=[]
    for r in rows:
        m=fields(r['meminfo']);available.append(m['MemAvailable']*1024);swap.append((m['SwapTotal']-m['SwapFree'])*1024)
        st=fields(r.get('status',''));io=fields(r.get('io',''))
        if 'VmRSS' in st:rss.append(st['VmRSS']*1024)
        if 'VmHWM' in st:hwm.append(st['VmHWM']*1024)
        if 'read_bytes' in io:read.append(io['read_bytes'])
        if 'write_bytes' in io:write.append(io['write_bytes'])
        for sensor,value in r['thermal'].items():temps[sensor]=max(value,temps.get(sensor,value))
    log=OUT/f'server-{key}.log';timings=[];prompt=[]
    if log.exists():
        for line in log.read_text().splitlines():
            m=re.search(r'(?<!prompt )eval time =\s+([\d.]+) ms /\s+(\d+) tokens .*?,\s+([\d.]+) tokens per second',line)
            if m:timings.append({'milliseconds':float(m[1]),'tokens':int(m[2]),'serverTokensPerSecond':float(m[3])})
            m=re.search(r'prompt eval time =\s+([\d.]+) ms /\s+(\d+) tokens',line)
            if m:prompt.append({'milliseconds':float(m[1]),'tokens':int(m[2])})
    result[key]={'samples':len(rows),'samplingSeconds':2,'first':rows[0]['time'],'last':rows[-1]['time'],'peakSampledRssBytes':max(rss,default=0),'maximumObservedVmHwmBytes':max(hwm,default=0),'minimumAvailableBytes':min(available),'swapBytes':{'first':swap[0],'maximum':max(swap),'last':swap[-1]},'peakTemperatureMilliCelsiusBySensor':temps,'processReadBytesMaximum':max(read,default=0),'processWriteBytesMaximum':max(write,default=0),'serverDecodeRequests':len(timings),'medianServerDecodeTokensPerSecond':statistics.median(x['serverTokensPerSecond'] for x in timings) if timings else None,'serverPromptEvaluationMilliseconds':sum(x['milliseconds'] for x in prompt),'serverDecodeMilliseconds':sum(x['milliseconds'] for x in timings)}
(OUT/'host-summary.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
