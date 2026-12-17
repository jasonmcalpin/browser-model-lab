#!/usr/bin/env python3
"""Hash installed external model shards and runtime binary before inference."""
import datetime, hashlib, json, pathlib, subprocess
ROOT=pathlib.Path(__file__).resolve().parents[2]
base=ROOT/'experiments/engineering-supplemental'
paths={str(ROOT.parent/'experiments/qwen4-mini/llama.cpp/build/bin/llama-server')}
for g in json.loads((base/'campaign.json').read_text())['groups']:
    paths.update(g.get('artifactPaths',[]))
rows=[]
for name in sorted(paths):
    p=pathlib.Path(name);sha=hashlib.sha256()
    with p.open('rb') as f:
        while chunk:=f.read(4*1024*1024):sha.update(chunk)
    rows.append({'path':name,'resolvedPath':str(p.resolve()),'bytes':p.stat().st_size,'sha256':sha.hexdigest()})
    print(p.name,p.stat().st_size,sha.hexdigest(),flush=True)
result={'observedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'files':rows}
with (ROOT/'docs/benchmarks/verification/engineering-supplemental-2026-12-16/installed-artifacts.json').open('x') as f:json.dump(result,f,indent=2);f.write('\n')
