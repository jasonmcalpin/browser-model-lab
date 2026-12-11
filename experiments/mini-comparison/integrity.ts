// Focused live checks invoke the existing runner and fixtures; these are unscored.
import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ExternalBenchmarkRuntimeClient } from '../../src/benchmark/externalRuntimeClient';
import { parseBrowserModelCard } from '../../src/benchmark/modelCards';
import { toolLoop } from '../../src/benchmark/benchmarkRunner';
import policy from '../../src/benchmark/evaluationPolicy';
const [cardPath, configPath, output] = process.argv.slice(2);
const candidate = parseBrowserModelCard(JSON.parse(readFileSync(cardPath!, 'utf8'))).candidate;
const config = JSON.parse(readFileSync(configPath!, 'utf8'));
const wire: any[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, options) => {
  const started = performance.now();
  const response = await originalFetch(url, options);
  wire.push({ url: String(url), request: options?.body ? JSON.parse(String(options.body)) : null,
    headersMs: performance.now() - started });
  return response;
};
const client = new ExternalBenchmarkRuntimeClient(config);
const record: any = { qualification: false, candidate: candidate.id, cases: [], wire };
try {
  record.ready = await client.initialize(candidate);
  for (const [id, fixture] of [['B3', policy.cases.B3.scenarios[3]], ['B5', policy.cases.B5], ['B6', policy.cases.B6]] as const) {
    const first = wire.length;
    const loop = await toolLoop(client, fixture.task, fixture.tools, 'fixture', 256, fixture.initialHistory, 'maxTurns' in fixture ? fixture.maxTurns : policy.toolMaxTurns);
    const requests = wire.slice(first).filter(x => x.url.endsWith('/chat/completions'));
    const messages = requests[0].request.messages;
    assert.deepEqual(messages.map((x: any) => x.role), ['system', 'user', 'assistant', 'tool']);
    assert.equal(messages[2].tool_calls[0].id, messages[3].tool_call_id);
    assert.deepEqual(JSON.parse(messages[3].content), fixture.initialHistory[0].receipt);
    assert.equal(messages[2].tool_calls[0].function.name, fixture.initialHistory[0].call.tool);
    assert.deepEqual(JSON.parse(messages[2].tool_calls[0].function.arguments), fixture.initialHistory[0].call.args);
    assert.ok(loop.generations[0].contextUsage!.inputTokens > 0);
    const snapshot = JSON.stringify(loop.generations[0].invocation);
    await client.generate({messages:[{role:'user',content:'Reply READY'}],maxNewTokens:16,workload:'direct'});
    assert.equal(JSON.stringify(loop.generations[0].invocation), snapshot);
    record.cases.push({ id, loop, historyVerified: true, immutableAfterNextGeneration: true });
  }
  record.provenance = client.getProvenance();
} finally { await client.disposeModel(); writeFileSync(output!, JSON.stringify(record, null, 2) + '\n', {flag:'wx'}); }
