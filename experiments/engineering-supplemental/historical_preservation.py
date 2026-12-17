#!/usr/bin/env python3
"""Compare original tracked evidence bytes with the pre-campaign main commit."""
import hashlib,json,pathlib,subprocess,sys
ROOT=pathlib.Path(__file__).resolve().parents[2]
BASELINE='6746b41'
listed=subprocess.check_output(['git','ls-tree','-r','--name-only',BASELINE,'docs/benchmarks/runs','experiments/engineering-lab','generated/model-runtime-catalog.json','docs/benchmarks/engineering-lab-mini-2026-12-15.md','docs/benchmarks/engineering-lab-mini-2026-12-15.generated.json','docs/benchmarks/engineering-lab-mini-2026-12-15.generated.md'],cwd=ROOT,text=True).splitlines()
rows=[]
for file in listed:
    historical=subprocess.check_output(['git','rev-parse',BASELINE+':'+file],cwd=ROOT,text=True).strip()
    current=subprocess.check_output(['git','hash-object','--',file],cwd=ROOT,text=True).strip()
    rows.append({'path':file,'gitBlob':historical,'currentGitBlob':current,'unchanged':historical==current})
result={'baseline':BASELINE,'files':rows,'allUnchanged':all(r['unchanged'] for r in rows)}
with open(sys.argv[1],'x') as f:json.dump(result,f,indent=2);f.write('\n')
print(json.dumps({'files':len(rows),'allUnchanged':result['allUnchanged']}))
if not result['allUnchanged']:raise SystemExit(1)
