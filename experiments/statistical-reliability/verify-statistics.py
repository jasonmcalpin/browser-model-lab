#!/usr/bin/env python3
"""Independent exact-rational check of interval math; never scores model answers."""
import pathlib,subprocess,json,math,fractions
R=pathlib.Path(__file__).resolve().parents[2]
script="""import{readFileSync}from'node:fs';import{finitePopulationInterval}from'./src/benchmark/statistics/intervals.mjs';const s=JSON.parse(readFileSync(process.argv[1],'utf8')),p=JSON.parse(readFileSync(s.population,'utf8'));console.log(JSON.stringify(p.strata.flatMap(f=>Array.from({length:f.members.length+1},(_,k)=>finitePopulationInterval(k,f.members.length,f.frameSize,s.confidence)))));"""
rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script,'experiments/statistical-reliability/study.json'],cwd=R,text=True))
checks=[]
for row in rows:
 N,n,k=row['populationSize'],row['sampleSize'],row['successes'];tail=(1-fractions.Fraction(str(row['confidence'])))/2;den=math.comb(N,n);accepted=[]
 def choose(a,b):return math.comb(a,b)if 0<=b<=a else 0
 for K in range(N+1):
  masses=[fractions.Fraction(choose(K,x)*choose(N-K,n-x),den)for x in range(n+1)]
  if sum(masses[:k+1])>=tail and sum(masses[k:])>=tail:accepted.append(K)
 assert row['minimumSuccesses']==min(accepted)and row['maximumSuccesses']==max(accepted),row
 checks.append({'populationSize':N,'sampleSize':n,'observedSuccesses':k,'minimumPopulationSuccesses':min(accepted),'maximumPopulationSuccesses':max(accepted)})
print(json.dumps({'method':'Independent Python integer combinations and exact rational tail inversion','allPossibleSuccessCountsChecked':True,'cases':len(checks),'passed':True,'checks':checks},indent=2))
