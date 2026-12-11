#!/usr/bin/env python3
"""Project retained operator samples and llama.cpp timing logs; never score models."""
import json,pathlib,re,statistics,sys,gzip,os
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'docs/benchmarks/verification/mini-comparison-2026-12-11')
result={}
def fields(s):return {m[0]:int(m[1]) for m in re.findall(r'^([^ :]+):\s+(\d+)',s,re.M)}
for p in sorted(OUT.glob('telemetry-*.jsonl')):
    key=p.stem.removeprefix('telemetry-');rows=[json.loads(s) for s in p.read_text().splitlines()];sources=[str(p.relative_to(ROOT))]
    for launch in (OUT/'qwen4-launches').glob('launch-*.json'):
        config=json.loads(launch.read_text())
        launch_key='qwen4-cpu' if config['profile']=='cpu' else 'qwen4-thinking' if config['config']['inference']['thinking'] else 'qwen4-hybrid'
        telemetry=launch.with_name(launch.name.replace('launch-','telemetry-')).with_suffix('.jsonl.gz')
        allocated=config.get('config',{}).get('context')
        if (key==launch_key or key==f'{launch_key}-ctx{allocated}') and telemetry.exists():
            with gzip.open(telemetry,'rt') as f:rows.extend(json.loads(line) for line in f)
            sources.append(str(telemetry.relative_to(ROOT)))
    rows.sort(key=lambda row:row['time'])
    rss=[];hwm=[];process_swap=[];read=[];write=[];temps={};available=[];swap=[]
    for r in rows:
        m=fields(r.get('meminfo',''));available.append(m['MemAvailable']*1024 if m else r['availableBytes'])
        if m:swap.append((m['SwapTotal']-m['SwapFree'])*1024)
        st=fields(r.get('status',''));io=fields(r.get('io',''))
        if 'VmRSS' in st:rss.append(st['VmRSS']*1024)
        if 'VmHWM' in st:hwm.append(st['VmHWM']*1024)
        if 'VmSwap' in st:process_swap.append(st['VmSwap']*1024)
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
    disk=[];paging=[]
    for row in rows:
        device=next((line.split() for line in row.get('diskstats','').splitlines() if len(line.split())>13 and line.split()[2]=='nvme0n1'),None)
        if device:disk.append({'readBytes':int(device[5])*512,'writtenBytes':int(device[9])*512,'ioMilliseconds':int(device[12])})
        counters=dict(line.split()[:2] for line in row.get('vmstat','').splitlines() if len(line.split())==2)
        if 'pswpin' in counters:paging.append({k:int(counters[k])*os.sysconf('SC_PAGE_SIZE') for k in ['pswpin','pswpout']})
    difference=lambda samples:{k:samples[-1][k]-samples[0][k] for k in samples[0]} if len(samples)>1 else None
    result[key]={'hostSsdActivity':difference(disk),'hostSwapActivityBytes':difference(paging),'sources':sources,'samples':len(rows),'samplingSecondsPerMonitor':2,'swapSampling':'operator post-readiness samples only; existing launcher captures loading memory/thermal/process data','first':rows[0]['time'],'last':rows[-1]['time'],'peakSampledProcessSwapBytes':max(process_swap,default=0),'peakSampledRssBytes':max(rss,default=0),'maximumObservedVmHwmBytes':max(hwm,default=0),'minimumAvailableBytes':min(available),'swapBytes':{'first':swap[0],'maximum':max(swap),'last':swap[-1]},'peakTemperatureMilliCelsiusBySensor':temps,'processReadBytesMaximum':max(read,default=0),'processWriteBytesMaximum':max(write,default=0),'serverDecodeRequests':len(timings),'medianServerDecodeTokensPerSecond':statistics.median(x['serverTokensPerSecond'] for x in timings) if timings else None,'serverPromptEvaluationMilliseconds':sum(x['milliseconds'] for x in prompt),'serverDecodeMilliseconds':sum(x['milliseconds'] for x in timings)}
(OUT/'host-summary.json').write_text(json.dumps(result,indent=2)+'\n')
print(json.dumps(result,indent=2))
