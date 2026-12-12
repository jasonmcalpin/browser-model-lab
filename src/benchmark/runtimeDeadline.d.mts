import type {ExternalRuntimeConfig} from './types';
export function runtimeDeadline(capacity:ExternalRuntimeConfig['capacity'], inputTokens:number, outputTokens:number,
 timeouts:{totalMs:number;idleMs:number}, trustedMaximumMs:number):{
 totalMs:number;idleMs:number;preparedInputAllowanceMs:number;generationAllowanceMs:number;requestAllowanceMs:number;
};
