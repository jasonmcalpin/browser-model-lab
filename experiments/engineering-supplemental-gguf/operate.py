#!/usr/bin/env python3
"""Native GGUF supplement over existing BML plans. Never starts ONNX/WebGPU."""
import fcntl,hashlib,importlib.util,json,pathlib,re,signal,subprocess,time
ROOT=pathlib.Path(__file__).resolve().parents[2];BASE=pathlib.Path(__file__).resolve().parent
OUT=ROOT/'docs/benchmarks/verification/engineering-supplemental-gguf-2026-12-17'
spec=importlib.util.spec_from_file_location('frozen_operator',ROOT/'experiments/engineering-supplemental/operate.py');op=importlib.util.module_from_spec(spec);spec.loader.exec_module(op)
spec=importlib.util.spec_from_file_location('kernel_reader',ROOT/'experiments/engineering-supplemental-resume/resume.py');reader=importlib.util.module_from_spec(spec);spec.loader.exec_module(reader)

def argv(group,profile):
    s=profile['inference']
    if s['thinking'] is not False:raise RuntimeError('Campaign requires reasoning disabled')
    return [str(op.BINARY),'-m',group['modelPath'],'--alias',profile['model'],'--host','127.0.0.1','--port','8086','-c',str(profile['context']),'-np',str(s['parallel']),'-t',str(s['threads']),'-b',str(s['batch']),'-ub',str(s['ubatch']),'-ngl',str(s['gpuLayers']),'--device','Vulkan0','--fit',s['fit'],'-fa',s['flashAttention'],'--jinja','--reasoning','off','--chat-template-kwargs',json.dumps({'enable_thinking':s['thinking']},separators=(',',':')),'--spec-type',s['specType'],'--temp',str(s['temperature']),'--top-p',str(s['topP']),'--top-k',str(s['topK']),'--min-p',str(s['minP']),'--repeat-penalty',str(s['repetitionPenalty']),'--no-context-shift','--verbosity',str(s['logVerbosity']),'--load-mode',s['loadMode'],'--lazy-mode',s['lazyMode'],'--cors-origins',s['corsOrigins']]

def start(group,entry):
    pinned=json.loads((ROOT/group['artifactVerification']).read_text())['files'];checks=[]
    for name in [str(op.BINARY),*group['artifactPaths']]:
        expected=next(p for p in pinned if p['path']==name);digest=hashlib.sha256()
        with open(name,'rb') as f:
            while block:=f.read(4*1024*1024):digest.update(block)
        actual=digest.hexdigest();checks.append({'path':name,'sha256':actual,'matched':actual==expected['sha256']})
        if actual!=expected['sha256']:raise RuntimeError('ADAPTER_FAILURE: model/runtime artifact differs from frozen digest')
    profile=json.loads((ROOT/group['profile']).read_text());args=argv(group,profile);log=OUT/f"server-{group['key']}.log"
    entry.update(artifactVerification=checks,argv=args);op.save();begun=time.monotonic()
    command=op.service_args(op.MODEL_UNIT,'23G')+['-p','StandardOutput=append:'+str(log),'-p','StandardError=append:'+str(log)]+args
    p=subprocess.run(command,capture_output=True,text=True,timeout=30);entry['launch']={'exitCode':p.returncode,'stdout':p.stdout,'stderr':p.stderr};op.save()
    if p.returncode:raise RuntimeError('RESOURCE_FAILURE: native model launch failed')
    low=0
    for _ in range(180):
        query,state=op.properties(op.MODEL_UNIT);pid=int(state.get('MainPID','0'));op.owned[op.MODEL_UNIT]['cgroup']=state.get('ControlGroup');available,hot=op.sample(group['key']);low=low+1 if available<2*1024**3 else 0
        if hot or low>=3:raise RuntimeError('RESOURCE_FAILURE: loading memory/thermal guard')
        if state.get('ActiveState') not in ['active','activating']:raise RuntimeError('RESOURCE_FAILURE: native model exited before readiness')
        try:op.endpoint('health');break
        except Exception:time.sleep(1)
    else:raise RuntimeError('RESOURCE_FAILURE: native readiness timeout')
    entry.update(launchToReadySeconds=time.monotonic()-begun,pid=pid,observedProps=op.endpoint('props'),observedModels=op.endpoint('v1/models'),observedArgv=[x.decode() for x in pathlib.Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0') if x]);op.save()
    if entry['observedArgv']!=args:raise RuntimeError('ADAPTER_FAILURE: native runtime launch differs from frozen controls')

def sample(label):
    global cursor,fault_latched
    result=original_sample(label);cursor,entries=reader.kernel(cursor)
    if entries:
        with (OUT/'kernel-events.jsonl').open('a') as f:
            for entry in entries:f.write(json.dumps(entry)+'\n')
    faults=[entry for entry in entries if any(re.search(pattern,str(entry.get('MESSAGE','')),re.I) for pattern in guard['kernelPatterns'])]
    if faults:
        fault_latched=True;op.record['blocker']='RESOURCE_FAILURE: native GPU fault; stop all remaining experiments';op.record.setdefault('gpuFaults',[]).append({'time':op.now(),'group':label,'entries':faults});op.save();raise RuntimeError('RESOURCE_FAILURE: native GPU fault; stop all remaining experiments')
    return result

def main():
    global guard,cursor,original_sample,fault_latched
    if (OUT/'operations.json').exists():raise RuntimeError('Refuse to overwrite native campaign operations')
    subprocess.run(['node','scripts/engineering-campaign.mjs','--campaign','experiments/engineering-supplemental-gguf/campaign.json','--check'],cwd=ROOT,check=True,stdout=subprocess.DEVNULL)
    lock=(ROOT/'.artifacts/supplemental-operator.lock').open('a');fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB);op.check_isolation_gate()
    for unit in [op.JOB_UNIT,op.MODEL_UNIT]:
        if not op.absent(unit):raise RuntimeError('Experimental unit ownership unresolved')
    guard=json.loads((BASE/'guard.json').read_text());reader.guard=guard;campaign=json.loads((BASE/'campaign.json').read_text())
    initial=reader.production()
    if initial['exitCode']!=0 or set(initial['services'])!=set(guard['productionUnits']) or any(v.get('ActiveState')!='active' or v.get('SubState')!='running' or v.get('MainPID') in [None,'0'] for v in initial['services'].values()):raise RuntimeError('RESOURCE_FAILURE: production baseline unavailable')
    op.OUT=OUT;op.record={'startedAt':op.now(),'revision':campaign['revision'],'configurations':[],'cleanup':[],'initialProduction':initial};op.owned={};op.child=None
    cursor,_=reader.kernel();op.record['initialKernelCursor']=cursor;original_sample=op.sample;op.sample=sample;fault_latched=False;signal.signal(signal.SIGTERM,op.interrupted);op.save()
    try:
        for group in campaign['groups']:
            entry={'key':group['key'],'runtime':group['runtime'],'plans':[],'fallbackDecisions':[]};op.record['configurations'].append(entry);op.save()
            if fault_latched:entry.update(failure='RESOURCE_FAILURE: blocked after native GPU fault',unexecutedPlans=group['plans']);op.save();continue
            available,hot=op.sample(group['key'])
            if available<16*1024**3 or hot:entry['failure']='RESOURCE_FAILURE: prelaunch memory/thermal guard';op.save();continue
            try:
                start(group,entry)
                for index,plan in enumerate(group['baselinePlans']):
                    op.run_plan(group,plan,entry)
                    decision=op.fallback_decision(plan);decision.update(baselinePlan=plan,fallbackPlan=group['fallbackPlans'][index]);entry['fallbackDecisions'].append(decision);op.save()
                    if decision['run']:op.run_plan(group,decision['fallbackPlan'],entry)
            except RuntimeError as error:
                entry['failure']=str(error);op.save()
                if 'ownership unresolved' in str(error) or 'cleanup unresolved' in str(error):raise
            finally:
                for unit in list(op.owned):op.cleanup(unit)
            state=reader.production();op.record.setdefault('productionChecks',[]).append(state);op.save()
            if state['services']!=initial['services'] or state['exitCode']!=0:op.record['blocker']='Production service state changed; stop remaining work';op.save();break
    finally:
        if op.JOB_UNIT in op.owned:
            op.control('kill','--signal=SIGINT',op.JOB_UNIT)
            if op.child is not None:
                try:op.child.wait(timeout=45)
                except subprocess.TimeoutExpired:op.control('stop',op.JOB_UNIT);op.child.wait(timeout=15)
        for unit in list(op.owned):op.cleanup(unit)
        op.record['finishedAt']=op.now();op.save()
if __name__=='__main__':main()
