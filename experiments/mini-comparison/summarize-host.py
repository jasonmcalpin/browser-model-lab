#!/usr/bin/env python3
"""Project retained operator samples and llama.cpp timing logs; never score models."""
import json,pathlib,re,statistics,sys,gzip,os,datetime
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/(sys.argv[1] if len(sys.argv)>1 else 'docs/benchmarks/verification/mini-comparison-2026-12-11')
sensor_source=OUT.parent/'sensor-identities.json'
sensor_identities=json.loads(sensor_source.read_text()).get('sensors',{}) if sensor_source.exists() else {}
host_identity=OUT.parent/'host-identity.json'
collection_page_size=json.loads(host_identity.read_text())['pageSizeBytes'] if host_identity.exists() else os.sysconf('SC_PAGE_SIZE')
result={}
def fields(s):return {m[0]:int(m[1]) for m in re.findall(r'^([^ :]+):\s+(\d+)',s,re.M)}
def instant(value):return datetime.datetime.fromisoformat(value.replace('Z','+00:00'))
def resource_window(rows):
    """Sampled windows, not process-lifetime high-water marks or exclusive GPU ownership."""
    maxima={};minima={};temperatures={};rss=[];available=[];swaps=[];cgroup_memory=[];cgroup_swap=[];cpu=[];memory_events=[];process_io=[]
    for row in rows:
        mem=fields(row.get('meminfo',''));status=fields(row.get('status',''))
        if 'MemAvailable' in mem:available.append(mem['MemAvailable']*1024)
        if 'SwapTotal' in mem:swaps.append((mem['SwapTotal']-mem['SwapFree'])*1024)
        if 'VmRSS' in status:rss.append(status['VmRSS']*1024)
        io=fields(row.get('io',''))
        if 'read_bytes' in io and 'write_bytes' in io:process_io.append({k:io[k] for k in ['read_bytes','write_bytes']})
        for key,value in row.get('gpuGlobal',{}).items():maxima[key]=max(value,maxima.get(key,value));minima[key]=min(value,minima.get(key,value))
        for key,value in row.get('thermal',{}).items():temperatures[key]=max(value,temperatures.get(key,value))
        cgroup=row.get('cgroup',{})
        for name,target in [('memory.current',cgroup_memory),('memory.swap.current',cgroup_swap)]:
            if str(cgroup.get(name,'')).isdigit():target.append(int(cgroup[name]))
        counts=dict(line.split()[:2] for line in cgroup.get('cpu.stat','').splitlines() if len(line.split())==2)
        if 'usage_usec' in counts:cpu.append(int(counts['usage_usec']))
        events=dict(line.split()[:2] for line in cgroup.get('memory.events','').splitlines() if len(line.split())==2)
        if events:memory_events.append({k:int(v) for k,v in events.items()})
    named_temperatures={}
    for sensor,value in temperatures.items():
        name=sensor_identities.get(sensor,{}).get('device')
        if name:named_temperatures[name]=max(value/1000,named_temperatures.get(name,value/1000))
    return {'samples':len(rows),'first':rows[0]['time'] if rows else None,'last':rows[-1]['time'] if rows else None,
            'peakSampledRssBytes':max(rss,default=None),'minimumAvailableBytes':min(available,default=None),
            'maximumHostSwapBytes':max(swaps,default=None),'peakSampledCgroupMemoryBytes':max(cgroup_memory,default=None),
            'peakSampledCgroupSwapBytes':max(cgroup_swap,default=None),'cgroupCpuUsageMicrosecondsDelta':cpu[-1]-cpu[0] if len(cpu)>1 else None,
            'cgroupMemoryEvents':{'first':memory_events[0],'last':memory_events[-1],'sampledDelta':{k:memory_events[-1][k]-memory_events[0].get(k,0) for k in memory_events[-1]} if len(memory_events)>1 else None} if memory_events else None,
            'processIoBytesSampledDelta':{k:process_io[-1][k]-process_io[0][k] for k in process_io[0]} if len(process_io)>1 else None,
            'gpuGlobalMinimum':minima,'gpuGlobalMaximum':maxima,'peakTemperatureMilliCelsiusBySensor':temperatures,
            'peakTemperatureCelsiusByDevice':named_temperatures,'sensorIdentitySource':str(sensor_source.relative_to(ROOT)) if sensor_identities else None,
            'attribution':'Host/global GPU counters include production/desktop work. Sampled RSS and cgroup counters belong to experimental runtime. Two-second sampling can miss peaks.'}
case_windows=[]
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
        if 'pswpin' in counters:paging.append({k:int(counters[k])*collection_page_size for k in ['pswpin','pswpout']})
    difference=lambda samples:{k:samples[-1][k]-samples[0][k] for k in samples[0]} if len(samples)>1 else None
    result[key]={'hostSsdActivity':difference(disk),'hostSwapActivityBytes':difference(paging),'sources':sources,'samples':len(rows),'samplingSecondsPerMonitor':2,'swapSampling':'operator post-readiness samples only; existing launcher captures loading memory/thermal/process data','first':rows[0]['time'],'last':rows[-1]['time'],'peakSampledProcessSwapBytes':max(process_swap,default=0),'peakSampledRssBytes':max(rss,default=0),'maximumObservedVmHwmBytes':max(hwm,default=0),'minimumAvailableBytes':min(available),'swapBytes':{'first':swap[0],'maximum':max(swap),'last':swap[-1]},'peakTemperatureMilliCelsiusBySensor':temps,'processReadBytesMaximum':max(read,default=0),'processWriteBytesMaximum':max(write,default=0),'serverDecodeRequests':len(timings),'medianServerDecodeTokensPerSecond':statistics.median(x['serverTokensPerSecond'] for x in timings) if timings else None,'serverPromptEvaluationMilliseconds':sum(x['milliseconds'] for x in prompt),'serverDecodeMilliseconds':sum(x['milliseconds'] for x in timings)}
    result[key]['sampledResources']=resource_window(rows)
    result[key]['maximumObservedCgroupLifetimePeakBytes']=max((int(row['cgroup']['memory.peak']) for row in rows if str(row.get('cgroup',{}).get('memory.peak','')).isdigit()),default=None)
    result[key]['vmstatPageSizeBytes']=collection_page_size
    result[key]['vmstatPageSizeSource']=str(host_identity.relative_to(ROOT)) if host_identity.exists() else 'projection-host fallback; collection-host page size not recorded'
    # Only timestamped lifecycle events establish per-case windows. Earlier
    # journals remain group-only; never infer missing boundaries from order.
    for journal in sorted((ROOT/'docs/benchmarks/runs').glob('reasoning-journal-*')):
        starts={}
        for line in journal.read_text().splitlines():
            event=json.loads(line)
            if not event.get('recordedAt'):continue
            # Calibration changes the materialized fixture ID (n24 -> n90,
            # etc.). Case/variant/budget identify the same lifecycle throughout.
            event_key=(event.get('candidateId'),event.get('caseId'),event.get('variant'),event.get('budget'))
            if event.get('event')=='case-start':starts[event_key]=event['recordedAt']
            elif event.get('event')=='case-complete' and event_key in starts:
                window=[r for r in rows if instant(starts[event_key])<=instant(r['time'])<=instant(event['recordedAt'])]
                if window:case_windows.append({'journal':str(journal.relative_to(ROOT)),'deployment':key,'candidateId':event_key[0],'caseId':event_key[1],'variant':event_key[2],'fixtureId':event['fixtureId'],'budget':event_key[3],'caseStart':starts[event_key],'caseEnd':event['recordedAt'],**resource_window(window)})
(OUT/'host-summary.json').write_text(json.dumps(result,indent=2)+'\n')
(OUT/'case-resource-summary.json').write_text(json.dumps(case_windows,indent=2)+'\n')
print(json.dumps(result,indent=2))
