// Unscored observation of the existing warm-up/G1 requests through BML + ArcanAI.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { ExternalBenchmarkRuntimeClient } from '../../src/benchmark/externalRuntimeClient';
import { parseBrowserModelCard } from '../../src/benchmark/modelCards';
import advanced from '../../src/benchmark/fixtures/advanced.json';
import { toolLoop } from '../../src/benchmark/benchmarkRunner';
import policy from '../../src/benchmark/fixtures/evaluation-policy.json';
const [cardPath, configPath, output] = process.argv.slice(2);
const candidate = parseBrowserModelCard(JSON.parse(readFileSync(cardPath!, 'utf8'))).candidate;
const config = JSON.parse(readFileSync(configPath!, 'utf8'));
const originalFetch = globalThis.fetch;
const wire: any[] = [], pending: Promise<unknown>[] = [];
globalThis.fetch = async (url, options) => {
  const started = performance.now();
  const response = await originalFetch(url, options);
  const row: any = { url: String(url), request: options?.body ? JSON.parse(String(options.body)) : null,
    status: response.status, headersMs: performance.now() - started };
  wire.push(row);
  pending.push(response.clone().text().then(body => { row.response = body; row.bodyCompleteMs = performance.now() - started; }));
  return response;
};
const client = new ExternalBenchmarkRuntimeClient(config);
const record: any = { generatedAt:new Date().toISOString(), probeSourceSha256:createHash('sha256').update(readFileSync('experiments/mini-comparison/wire-check.ts')).digest('hex'), dependency:JSON.parse(readFileSync('package.json','utf8')).dependencies.arcanai, qualification: false, purpose: 'Unscored reasoning and one-call adapter reproduction using existing warm-up/G1/T1/pinned-T2 fixtures and production token cap; no replacement scores', results: [], wire };
try {
  record.ready = await client.initialize(candidate);
  for (const task of [advanced.warmupTask, advanced.trialledTask])
    record.results.push(await client.generate({messages:[{role:'system',content:advanced.DIRECT_SYSTEM},{role:'user',content:task}],maxNewTokens:policy.budgets.g1,workload:'direct'}));
  record.toolReproductions = [];
  for (const [id, task, tools] of [
    ['T1', advanced.T1_TASK, ['inspect_relay']],
    ['T2-PINNED', advanced.KANT_TASK, ['wikipedia_search', 'wikipedia_page']],
  ] as const) {
    try { record.toolReproductions.push({id, result:await toolLoop(client, task, tools, 'fixture', policy.budgets.production, [], policy.toolMaxTurns)}); }
    catch (error) { record.toolReproductions.push({id, error:String(error)}); }
  }
  record.afterReproduction = await client.generate({messages:[{role:'system',content:advanced.DIRECT_SYSTEM},{role:'user',content:advanced.trialledTask}],maxNewTokens:policy.budgets.g1,workload:'direct'});
  record.provenance = client.getProvenance();
} finally {
  await client.disposeModel();
  await Promise.allSettled(pending);
  globalThis.fetch = originalFetch;
  writeFileSync(output!, JSON.stringify(record, null, 2)+'\n', {flag:'wx'});
}
