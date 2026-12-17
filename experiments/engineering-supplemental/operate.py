#!/usr/bin/env python3
"""Sequential frozen campaign operator. Node/ONNX jobs and external reference
servers run in owned transient cgroups; all scoring stays in existing BML plans.
"""
import datetime, fcntl, hashlib, json, os, pathlib, signal, subprocess, time, urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[2]
BASE=ROOT/'experiments/engineering-supplemental'
OUT=ROOT/'docs/benchmarks/verification/engineering-supplemental-2026-12-16'
BINARY=ROOT.parent/'experiments/qwen4-mini/llama.cpp/build/bin/llama-server'
MODEL_UNIT='bml-engineering-supplemental-model'
JOB_UNIT='bml-engineering-supplemental-job'
record={'startedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'configurations':[],'cleanup':[]}
owned={};child=None
now=lambda:datetime.datetime.now(datetime.timezone.utc).isoformat()

def control(*args):
    p=subprocess.run(['systemctl','--user',*args],capture_output=True,text=True,timeout=20)
    return {'exitCode':p.returncode,'stdout':p.stdout,'stderr':p.stderr}
def properties(unit):
    r=control('show',unit,'--property=LoadState,ActiveState,SubState,MainPID,ControlGroup,Result')
    return r,dict(line.split('=',1) for line in r['stdout'].splitlines() if '=' in line)
def save():
    tmp=OUT/'operations.json.tmp';tmp.write_text(json.dumps(record,indent=2)+'\n');tmp.replace(OUT/'operations.json')
def absent(unit):
    q,v=properties(unit)
    return q['exitCode'] in [0,1] and v.get('LoadState')=='not-found' and v.get('ActiveState')=='inactive' and v.get('SubState')=='dead' and v.get('MainPID')=='0'
def cleanup(unit):
    stop=control('stop',unit);query,v=properties(unit);cg=v.get('ControlGroup') or owned[unit].get('cgroup');state='absent' if not cg else 'unknown'
    if cg:
        try:
            events=pathlib.Path('/sys/fs/cgroup'+cg,'cgroup.events').read_text();state='empty' if 'populated 0' in events else 'populated'
        except FileNotFoundError:state='absent'
        except OSError:state='unknown'
    exact=set(v)=={'LoadState','ActiveState','SubState','MainPID','ControlGroup','Result'}
    stopped=(v.get('LoadState'),v.get('ActiveState'),v.get('SubState'),v.get('MainPID'))==('not-found','inactive','dead','0')
    terminated=v.get('LoadState')=='loaded' and (v.get('ActiveState'),v.get('SubState')) in [('inactive','dead'),('failed','failed')] and v.get('MainPID')=='0'
    confirmed=exact and query['exitCode'] in [0,1] and (stopped or terminated) and state in ['empty','absent']
    record['cleanup'].append({'unit':unit,'time':now(),'stop':stop,'query':query,'cgroup':cg,'cgroupState':state,'confirmed':confirmed});save()
    if not confirmed:raise RuntimeError('RESOURCE_FAILURE: experimental runtime cleanup unresolved; stop campaign')
    del owned[unit]
def read(file):
    try:return pathlib.Path(file).read_text()
    except OSError:return None

def sample(label):
    row={'time':now(),'units':{},'thermal':{},'gpuGlobal':{}}
    for name in ['meminfo','vmstat','diskstats']:row[name]=read('/proc/'+name)
    for unit in list(owned):
        q,v=properties(unit);cg=v.get('ControlGroup') or owned[unit].get('cgroup')
        if cg:owned[unit]['cgroup']=cg
        u={'query':q,'properties':v,'processes':{},'cgroup':{}};row['units'][unit]=u
        if cg:
            base=pathlib.Path('/sys/fs/cgroup'+cg)
            for name in ['memory.current','memory.peak','memory.swap.current','memory.events','cpu.stat','io.stat','cgroup.events']:u['cgroup'][name]=read(base/name)
            for pid in (read(base/'cgroup.procs') or '').split():u['processes'][pid]={name:read(f'/proc/{pid}/{name}') for name in ['comm','status','stat','io','smaps_rollup']}
    for p in pathlib.Path('/sys/class/hwmon').glob('hwmon*/temp*_input'):
        value=read(p)
        if value is not None:
            try:row['thermal'][str(p)]=int(value)
            except ValueError:pass
    for device in pathlib.Path('/sys/class/drm').glob('card[0-9]*/device'):
        for name in ['gpu_busy_percent','mem_info_vram_used','mem_info_gtt_used']:
            value=read(device/name)
            if value is not None:
                try:row['gpuGlobal'][str(device/name)]=int(value)
                except ValueError:pass
    with (OUT/f'telemetry-{label}.jsonl').open('a') as f:f.write(json.dumps(row)+'\n')
    available=int(next(x.split()[1] for x in row['meminfo'].splitlines() if x.startswith('MemAvailable:')))*1024
    return available,any(t>=95000 for t in row['thermal'].values())

def check_isolation_gate():
    gate=pathlib.Path('/tmp','bml-engineering-isolation-'+str(os.getuid()))
    if gate.exists() or pathlib.Path(str(gate)+'-recovering').exists():raise RuntimeError('RESOURCE_FAILURE: engineering isolation ownership unresolved')
def endpoint(route):
    with urllib.request.urlopen('http://127.0.0.1:8086/'+route,timeout=3) as r:return json.load(r)
def service_args(unit,memory):
    if unit in owned or not absent(unit):raise RuntimeError('Experimental unit already exists or ownership unavailable: '+unit)
    owned[unit]={};save()
    return ['systemd-run','--user','--collect','--unit='+unit,'--working-directory='+str(ROOT),'-p','MemoryHigh='+('21G' if memory=='23G' else '1500M'),'-p','MemoryMax='+memory,'-p','MemorySwapMax=512M','-p','NoNewPrivileges=yes','-p','Restart=no','-p','Nice=5']
def start_external(g,entry):
    pinned=json.loads((ROOT/g['artifactVerification']).read_text())['files']
    verification=[]
    for name in [str(BINARY),*g['artifactPaths']]:
        expected=next(x for x in pinned if x['path']==name);sha=hashlib.sha256()
        with open(name,'rb') as f:
            while chunk:=f.read(4*1024*1024):sha.update(chunk)
        actual=sha.hexdigest();verification.append({'path':name,'sha256':actual,'matched':actual==expected['sha256']})
        if actual!=expected['sha256']:raise RuntimeError('ADAPTER_FAILURE: external artifact differs from frozen inventory')
    entry['artifactVerification']=verification;save()
    p=json.loads((ROOT/g['profile']).read_text());s=p['inference']
    args=[str(BINARY),'-m',g['modelPath'],'--alias',p['model'],'--host','127.0.0.1','--port','8086','-c',str(p['context']),'-np',str(s['parallel']),'-t',str(s['threads']),'-b',str(s['batch']),'-ub',str(s['ubatch']),'-ngl',str(s['gpuLayers']),'--device','Vulkan0','--fit',s['fit'],'-fa',s['flashAttention'],'--jinja','--reasoning','off','--spec-type',s['specType'],'--temp',str(s['temperature']),'--top-p',str(s['topP']),'--top-k',str(s['topK']),'--min-p',str(s['minP']),'--repeat-penalty',str(s['repetitionPenalty']),'--no-context-shift','--verbosity',str(s['logVerbosity']),'--load-mode',s['loadMode'],'--lazy-mode',s['lazyMode'],'--cors-origins',s['corsOrigins']]
    log=OUT/f"server-{g['key']}.log";cmd=service_args(MODEL_UNIT,'23G')+['-p','StandardOutput=append:'+str(log),'-p','StandardError=append:'+str(log)]+args
    started=time.monotonic();launch=subprocess.run(cmd,capture_output=True,text=True,timeout=30);entry.update(argv=args,launch={'exitCode':launch.returncode,'stdout':launch.stdout,'stderr':launch.stderr});save()
    if launch.returncode:raise RuntimeError('RESOURCE_FAILURE: external model launch failed')
    low=0
    for _ in range(180):
        q,v=properties(MODEL_UNIT);pid=int(v.get('MainPID','0'));owned[MODEL_UNIT]['cgroup']=v.get('ControlGroup');available,hot=sample(g['key']);low=low+1 if available<2*1024**3 else 0
        if hot or low>=3:raise RuntimeError('RESOURCE_FAILURE: loading memory/thermal guard')
        if v.get('ActiveState') not in ['active','activating']:raise RuntimeError('RESOURCE_FAILURE: model exited before readiness')
        try:endpoint('health');break
        except Exception:time.sleep(1)
    else:raise RuntimeError('RESOURCE_FAILURE: model readiness timeout')
    entry.update(launchToReadySeconds=time.monotonic()-started,pid=pid,observedProps=endpoint('props'),observedModels=endpoint('v1/models'),observedArgv=[x.decode() for x in pathlib.Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0') if x]);save()
    if entry['observedArgv']!=args:raise RuntimeError('ADAPTER_FAILURE: runtime argv differs from frozen launch')

def run_plan(g,plan,entry):
    global child
    item={'plan':plan,'startedAt':now()};entry['plans'].append(item);save();started=time.monotonic()
    memory='23G' if g['runtime']=='node-onnx-webgpu' else '2G'
    args=service_args(JOB_UNIT,memory)+['--wait','--pipe','node','scripts/run-evaluation-plan.mjs','--plan',f'plans/{plan}.json']
    try:
        with (OUT/f'{plan}.log').open('x') as log:
            child=subprocess.Popen(args,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT);low=0
            while child.poll() is None:
                available,hot=sample(g['key']);low=low+1 if available<2*1024**3 else 0
                if hot or low>=3:
                    item['resourceGuard']='95C thermal or sustained available memory below 2GiB';save();control('kill','--signal=SIGINT',JOB_UNIT)
                    try:child.wait(timeout=45)
                    except subprocess.TimeoutExpired:control('stop',JOB_UNIT);child.wait(timeout=15)
                    break
                time.sleep(2)
        query,values=properties(JOB_UNIT);item.update(exitCode=child.returncode,wallSeconds=time.monotonic()-started,finishedAt=now(),terminalUnitQuery=query,terminalUnitProperties=values);save()
        print(plan,'exit',child.returncode,flush=True)
    finally:
        if child is not None and child.poll() is None:
            control('kill','--signal=SIGINT',JOB_UNIT)
            try:child.wait(timeout=45)
            except subprocess.TimeoutExpired:control('stop',JOB_UNIT);child.wait(timeout=15)
        if JOB_UNIT in owned:cleanup(JOB_UNIT)
    check_isolation_gate()

def fallback_decision(plan):
    # Missing/ambiguous evidence never selects a more favorable condition.
    artifacts=[]
    for file in sorted((ROOT/'docs/benchmarks/runs').glob('test-collection-*.json')):
        data=json.loads(file.read_text())
        if data.get('plan',{}).get('id')==plan:artifacts.append((file,data))
    if len(artifacts)!=1:return {'run':False,'reason':'no unique completed artifact establishing output-budget relevance'}
    file,data=artifacts[0]
    for candidate in data.get('candidates',[]):
        for observation in candidate.get('observations',[]):
            for stage in observation.get('result',{}).get('engineering',{}).get('stages',[]):
                failure=stage.get('failure',{});message=failure.get('message','').lower()
                if ('input tokens plus output' in message or 'output allocation' in message or 'out of memory' in message or 'out_of_memory' in message) and failure:
                    return {'run':True,'reason':'explicit generation budget/resource failure; fresh separately identified trajectory','artifact':str(file.relative_to(ROOT)),'stage':stage['id'],'failure':failure}
    return {'run':False,'reason':'no explicit generation failure establishing output-budget relevance','artifact':str(file.relative_to(ROOT))}

def interrupted(signum,frame):raise KeyboardInterrupt
def main():
    global child
    signal.signal(signal.SIGTERM,interrupted)
    lock=(ROOT/'.artifacts/supplemental-operator.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
    if (OUT/'operations.json').exists():raise RuntimeError('Refuse to overwrite prior campaign operations')
    subprocess.run(['node','scripts/engineering-campaign.mjs','--campaign','experiments/engineering-supplemental/campaign.json','--check'],cwd=ROOT,check=True)
    check_isolation_gate()
    for unit in [MODEL_UNIT,JOB_UNIT]:
        if not absent(unit):raise RuntimeError('Experimental unit already exists or ownership unavailable: '+unit)
    try:
        campaign=json.loads((BASE/'campaign.json').read_text());save()
        for g in campaign['groups']:
            entry={'key':g['key'],'runtime':g['runtime'],'plans':[],'fallbackDecisions':[]};record['configurations'].append(entry);save()
            available,hot=sample(g['key'])
            if available<16*1024**3 or hot:
                entry['failure']='RESOURCE_FAILURE: prelaunch available memory below 16GiB or thermal guard';save();continue
            try:
                if g['runtime']=='external-llama-cpp':start_external(g,entry)
                for index,plan in enumerate(g['baselinePlans']):
                    run_plan(g,plan,entry)
                    if g['fallbackPlans']:
                        decision=fallback_decision(plan);decision['baselinePlan']=plan;decision['fallbackPlan']=g['fallbackPlans'][index];entry['fallbackDecisions'].append(decision);save()
                        if decision['run']:run_plan(g,decision['fallbackPlan'],entry)
            except RuntimeError as e:
                entry['failure']=str(e);save()
                if 'ownership unresolved' in str(e) or 'cleanup unresolved' in str(e):raise
            finally:
                for unit in list(owned):cleanup(unit)
    finally:
        if JOB_UNIT in owned:
            control('kill','--signal=SIGINT',JOB_UNIT)
            if child is not None:
                try:child.wait(timeout=45)
                except subprocess.TimeoutExpired:control('stop',JOB_UNIT);child.wait(timeout=15)
        for unit in list(owned):cleanup(unit)
        record['finishedAt']=now();save()

if __name__=='__main__':main()
