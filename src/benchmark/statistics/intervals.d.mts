export interface FinitePopulationInterval {method:string;confidence:number;populationSize:number;sampleSize:number;successes:number;minimumSuccesses:number;maximumSuccesses:number;lower:number;upper:number;scope:string}
export function finitePopulationInterval(successes:number,sampleSize:number,populationSize:number,confidence?:number):FinitePopulationInterval|null;
export function hypergeometricProbability(N:number,K:number,n:number,k:number):number;
export function executionConsistency(outcomes:(boolean|null)[]):{planned:number;measured:number;unmeasured:number;passes:number;observedFraction:number|null;allMeasuredAgree:boolean|null;confidenceInterval:null;interpretation:string};
