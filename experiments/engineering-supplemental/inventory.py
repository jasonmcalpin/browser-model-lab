#!/usr/bin/env python3
"""Read-only Mini inventory; no inference or service mutations. Output is append-only."""
import datetime, hashlib, json, pathlib, subprocess, sys, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[2]
def command(args):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=20)
        return {'argv':args, 'exitCode':p.returncode, 'stdout':p.stdout, 'stderr':p.stderr}
    except Exception as e:
        return {'argv':args, 'error':str(e)}
def endpoint(url, body=None):
    try:
        req=urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers={'Content-Type':'application/json'})
        with urllib.request.urlopen(req,timeout=10) as response:
            return {'url':url, 'body':body, 'response':json.load(response)}
    except Exception as e:
        return {'url':url, 'body':body, 'error':str(e)}
result={'observedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),
        'mac':{'status':'unavailable','reason':'User confirmed no remote access is configured; excluded from execution.'},
        'commands':[command(args) for args in [
            ['hostname'],['uname','-a'],['free','-b'],['df','-B1',str(ROOT)],
            ['systemctl','show','ai-gateway.service','taro-mcp.service','llama-server.service','ollama.service','--property=Id,LoadState,ActiveState,SubState,MainPID'],
            ['systemctl','--user','show','qwen4-mini.service','bml-mini-eval.service','--property=Id,LoadState,ActiveState,SubState,MainPID,ControlGroup'],
            ['ps','-C','llama-server','-C','ollama','-o','pid,comm,args'],
            [str(ROOT.parent/'experiments/qwen4-mini/llama.cpp/build/bin/llama-server'),'--version']]],
        'endpoints':[endpoint('http://127.0.0.1:8080/v1/models'),endpoint('http://127.0.0.1:3100/status')],
        'huggingfaceCache':[]}
for repo in sorted((pathlib.Path.home()/'.cache/huggingface/hub').glob('models--*')):
    result['huggingfaceCache'].append({'repositoryDirectory':repo.name,'files':[
        {'path':str(p),'bytes':p.stat().st_size} for p in sorted(repo.glob('snapshots/**/*.gguf'))]})
tags=endpoint('http://127.0.0.1:11434/api/tags');result['ollama']=tags
result['ollamaModels']=[endpoint('http://127.0.0.1:11434/api/show',{'model':m['name']}) for m in tags.get('response',{}).get('models',[])]
with open(sys.argv[1],'x') as output:json.dump(result,output,indent=2);output.write('\n')
print(json.dumps({'output':sys.argv[1], 'ollamaModels':len(result['ollamaModels']), 'cachedRepositories':len(result['huggingfaceCache'])}))
