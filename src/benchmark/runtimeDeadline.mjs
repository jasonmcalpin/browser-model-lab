/** One operational deadline algorithm shared by execution and configuration preview. */
export function runtimeDeadline(capacity, inputTokens, outputTokens, timeouts, trustedMaximumMs) {
  const preparedInputAllowanceMs=capacity?.minimumInputTokensPerSecond===undefined?0:1000*inputTokens/capacity.minimumInputTokensPerSecond;
  const generationAllowanceMs=capacity?1000*outputTokens/capacity.minimumTokensPerSecond:0;
  const requestAllowanceMs=capacity?.requestAllowanceMs??0;
  const totalMs=capacity?Math.ceil(requestAllowanceMs+preparedInputAllowanceMs+generationAllowanceMs):timeouts.totalMs;
  if(!Number.isFinite(totalMs)||totalMs<=0||totalMs>Math.min(timeouts.totalMs,trustedMaximumMs))throw new Error('UNSUPPORTED_EVALUATION: required request deadline exceeds execution policy');
  return {totalMs,idleMs:Math.min(timeouts.idleMs,totalMs),preparedInputAllowanceMs,generationAllowanceMs,requestAllowanceMs};
}
