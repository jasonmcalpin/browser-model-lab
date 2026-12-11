#!/usr/bin/env python3
"""Sequential operator workflow; all scored execution uses existing BML plans.

Qwen4 uses the existing manual service and guards. Thinking mode temporarily
selects the retained declarative profile and launch reasoning flag; finally restores
both files byte for byte. Qwen3 uses a transient user service with the same limits.
"""
import argparse, datetime, json, pathlib, subprocess, time, urllib.request, sys, signal
ROOT = pathlib.Path(__file__).resolve().parents[2]
EXP = ROOT.parent/'experiments/qwen4-mini'
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--evidence-directory', default='docs/benchmarks/verification/mini-comparison-2026-12-11')
parser.add_argument('--configurations', nargs='+', choices=['qwen3-4b','qwen3-8b','qwen4-cpu','qwen4-hybrid','qwen4-thinking'], default=['qwen3-4b','qwen3-8b','qwen4-cpu','qwen4-hybrid','qwen4-thinking'])
options = parser.parse_args()
OUT = ROOT/options.evidence_directory
OUT.mkdir(parents=True, exist_ok=True)
UNIT = 'bml-mini-eval'
record = {'startedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'configurations':[]}
launch = EXP/'launch.py'; hybrid = ROOT/'experiments/qwen4-mini/runtime-hybrid.json'; selected=EXP/'selected-profile'
original = {p:p.read_bytes() for p in [launch,hybrid,selected]}

def run(args, log):
    with (OUT/log).open('x') as f:
        return subprocess.run(args,cwd=ROOT,stdout=f,stderr=subprocess.STDOUT).returncode

def save():
    (OUT/'operations.json').write_text(json.dumps(record,indent=2)+'\n')

def stop():
    subprocess.run([str(EXP/'qwen4ctl'),'stop'],check=True)
    subprocess.run(['systemctl','--user','stop',UNIT],capture_output=True)

def health(port):
    with urllib.request.urlopen(f'http://127.0.0.1:{port}/health',timeout=2) as r:return json.load(r)

def sample(pid,key):
    row={'time':datetime.datetime.now(datetime.timezone.utc).isoformat(),'pid':pid}
    for name in ['meminfo','vmstat','diskstats']:
        row[name]=pathlib.Path('/proc',name).read_text()
    for name in ['status','io','smaps_rollup']:
        try: row[name]=pathlib.Path(f'/proc/{pid}/{name}').read_text()
        except (OSError,ProcessLookupError):pass
    row['thermal']={}
    for p in pathlib.Path('/sys/class/hwmon').glob('hwmon*/temp*_input'):
        try:row['thermal'][str(p)]=int(p.read_text())
        except OSError:pass
    sample.last=row
    with (OUT/f'telemetry-{key}.jsonl').open('a') as f:f.write(json.dumps(row)+'\n')
    mem=int(next(x.split()[1] for x in row['meminfo'].splitlines() if x.startswith('MemAvailable:')))*1024
    return mem

def signal_stop(signum, frame):raise KeyboardInterrupt
signal.signal(signal.SIGTERM,signal_stop)
try:
    # This invocation follows the live integrity check on hybrid; restart for an
    # identical server warm-up state before every scored configuration.
    stop()
    for key in options.configurations:
        entry={'key':key,'plans':[]};record['configurations'].append(entry);save()
        started=time.monotonic()
        if key.startswith('qwen3'):
            config=ROOT/f'experiments/mini-comparison/runtime-{key}.json';c=json.loads(config.read_text());card=ROOT/f'experiments/mini-comparison/{key}/model.json'
            candidate=json.loads(card.read_text())['candidate']
            model=next(pathlib.Path.home().glob(f'.cache/huggingface/hub/models--Qwen--Qwen3-{key[-2].upper()}B-GGUF/snapshots/{candidate["revision"]}/*.gguf'))
            args=[str(EXP/'llama.cpp/build/bin/llama-server'),'-m',str(model),'--alias',key,'--host','127.0.0.1','--port','8085','-c','4096','-np','1','-t','8','-b','128','-ub','128','-ngl','99','--device','Vulkan0','--fit','off','-fa','on','--jinja','--reasoning','off','--spec-type','none','--temp','0','--top-p','1','--top-k','0','--min-p','0','--verbosity','4']
            args.extend(['--load-mode',str(c['inference']['loadMode']),'--lazy-mode',str(c['inference']['lazyMode']),'--cors-origins',str(c['inference']['corsOrigins'])])
            entry['argv']=args
            if sample(0,key)<16*1024**3:raise RuntimeError('RESOURCE_FAILURE: below 16 GiB before start')
            cmd=['systemd-run','--user','--unit='+UNIT,'--collect','-p','MemoryHigh=21G','-p','MemoryMax=23G','-p','MemorySwapMax=512M','-p','NoNewPrivileges=yes','-p','Restart=no','-p','Nice=5','-p','StandardOutput=append:'+str(OUT/f'server-{key}.log'),'-p','StandardError=append:'+str(OUT/f'server-{key}.log')]+args
            entry['startExit']=run(cmd,f'start-{key}.log');port=8085
            plans=[f'mini-comparison-{key}-{s}' for s in ['production','advanced']]
            unit=UNIT
        else:
            mode=key.removeprefix('qwen4-');unit='qwen4-mini';port=8084
            if mode=='thinking':
                launch.write_text(original[launch].decode().replace("'--reasoning', 'off'","'--reasoning', 'on'"))
                hybrid.write_bytes((ROOT/'experiments/mini-comparison/runtime-qwen4-thinking.json').read_bytes());mode='hybrid'
                plans=[f'mini-comparison-qwen4-thinking-{s}' for s in ['production','advanced']]
            else:plans=[f'mini-qwen4-{mode}-{s}' for s in ['production','advanced']]
            entry['startExit']=run([str(EXP/'qwen4ctl'),'start',mode],f'start-{key}.log')
        if entry['startExit']:
            entry['failure']='RESOURCE_FAILURE: service startup failed';save();stop();continue
        for _ in range(180):
            try:health(port);break
            except Exception:time.sleep(1)
        else:raise RuntimeError('RESOURCE_FAILURE: readiness timeout')
        entry['launchToReadySeconds']=time.monotonic()-started
        pid=int(subprocess.check_output(['systemctl','--user','show',unit,'-p','MainPID','--value']))
        if key.startswith('qwen4'):
            children=pathlib.Path(f'/proc/{pid}/task/{pid}/children').read_text().split();pid=int(children[0])
        entry['pid']=pid
        entry['observedArgv']=[x.decode() for x in pathlib.Path(f'/proc/{pid}/cmdline').read_bytes().split(b'\0') if x]
        if key.startswith('qwen3'):
            settings=c['inference']
            controls={'--load-mode':settings['loadMode'],'--lazy-mode':settings['lazyMode'],'--cors-origins':settings['corsOrigins'],'-c':c['context'],'-np':settings['parallel'],'-t':settings['threads'],'-b':settings['batch'],'-ub':settings['ubatch'],'-ngl':settings['gpuLayers'],'--fit':settings['fit'],'-fa':settings['flashAttention'],'--reasoning':'off' if not settings['thinking'] else 'on','--spec-type':settings['specType'],'--temp':settings['temperature'],'--top-p':settings['topP'],'--top-k':settings['topK'],'--min-p':settings['minP'],'--alias':c['model']}
            entry['profileControlVerification']={}
            for flag,value in controls.items():
                actual=entry['observedArgv'][entry['observedArgv'].index(flag)+1] if flag in entry['observedArgv'] else None
                entry['profileControlVerification'][flag]={'declared':str(value),'observed':actual,'matched':actual==str(value)}
            if not all(v['matched'] for v in entry['profileControlVerification'].values()):
                save();raise RuntimeError('ADAPTER_FAILURE: operator argv differs from runtime profile')
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/props') as r:entry['observedProps']=json.load(r)
        save()
        for plan in plans:
            begun=time.monotonic();log=OUT/f'{plan}.log'
            with log.open('x') as f:
                child=subprocess.Popen(['node','scripts/run-evaluation-plan.mjs','--plan',f'plans/{plan}.json'],cwd=ROOT,stdout=f,stderr=subprocess.STDOUT)
                low=0
                while child.poll() is None:
                    mem=sample(pid,key);low=low+1 if mem<2*1024**3 else 0
                    if any(t >= 95000 for t in sample.last['thermal'].values()):
                        stop();child.terminate();raise RuntimeError('RESOURCE_FAILURE: 95 C thermal guard')
                    if low>=3:
                        stop();child.terminate();raise RuntimeError('RESOURCE_FAILURE: low memory guard')
                    time.sleep(2)
                entry['plans'].append({'plan':plan,'exit':child.returncode,'wallSeconds':time.monotonic()-begun});save()
        stop()
        if key=='qwen4-thinking':
            for p,data in original.items():p.write_bytes(data)
finally:
    stop()
    for p,data in original.items():p.write_bytes(data)
    record['finishedAt']=datetime.datetime.now(datetime.timezone.utc).isoformat();save()
