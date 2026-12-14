/** Equal-tail hypergeometric test inversion for a bounded finite sampling frame. */
export function hypergeometricProbability(N,K,n,k){
 if(![N,K,n,k].every(Number.isSafeInteger)||N<1||N>512||K<0||K>N||n<0||n>N)throw Error('Invalid finite-population counts');
 if(k<Math.max(0,n-(N-K))||k>Math.min(n,K))return 0;
 const logChoose=(a,b)=>{b=Math.min(b,a-b);let sum=0;for(let i=1;i<=b;i++)sum+=Math.log(a-b+i)-Math.log(i);return sum;};
 return Math.exp(logChoose(K,k)+logChoose(N-K,n-k)-logChoose(N,n));
}
export function finitePopulationInterval(successes,sampleSize,populationSize,confidence=.95){
 if(!Number.isFinite(confidence)||confidence<=0||confidence>=1||!Number.isSafeInteger(successes)||!Number.isSafeInteger(sampleSize)||successes<0||successes>sampleSize)throw Error('Invalid interval inputs');
 hypergeometricProbability(populationSize,0,sampleSize,0);
 if(!sampleSize)return null;
 const accepted=[],tail=(1-confidence)/2;
 for(let K=0;K<=populationSize;K++){
  let lower=0,upper=0;
  for(let x=0;x<=sampleSize;x++){const p=hypergeometricProbability(populationSize,K,sampleSize,x);if(x<=successes)lower+=p;if(x>=successes)upper+=p;}
  if(lower+1e-12>=tail&&upper+1e-12>=tail)accepted.push(K);
 }
 return {method:'exact-equal-tail-hypergeometric',confidence,populationSize,sampleSize,successes,minimumSuccesses:accepted[0],maximumSuccesses:accepted.at(-1),lower:accepted[0]/populationSize,upper:accepted.at(-1)/populationSize,scope:'Declared finite frame only; fixed potential outcome per fixture under the recorded condition'};
}
export function executionConsistency(outcomes){
 if(outcomes.some(v=>v!==null&&typeof v!=='boolean'))throw Error('Consistency outcomes must be boolean or null');
 const measured=outcomes.filter(v=>v!==null),passes=measured.filter(Boolean).length;
 return {planned:outcomes.length,measured:measured.length,unmeasured:outcomes.length-measured.length,passes,observedFraction:measured.length?passes/measured.length:null,allMeasuredAgree:measured.length>1?passes===0||passes===measured.length:null,confidenceInterval:null,interpretation:'Repeated executions of one fixture; not independent generalization observations'};
}
