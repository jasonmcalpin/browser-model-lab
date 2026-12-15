import test from "node:test";
import assert from "node:assert/strict";
import { buildModelRuntimeCatalog, executionProfileIdentity } from "./export-model-capability-catalog.mjs";

const currentCard = {
  candidate: {
    id: "qwen-control",
    modelId: "onnx-community/Qwen3-0.6B-ONNX",
    revision: "main",
    family: "qwen3",
    adapterId: "declarative-v1",
    compatibilityProfileId: "qwen3-nonthinking-native-v1",
    structuredOutput: "json-fallback",
    compatibilityProfile: {
      id: "qwen3-nonthinking-native-v1",
      adapterId: "declarative-v1",
      tools: { mode: "native-template", callFormat: "tagged-json" },
      reasoning: { control: "enable_thinking" },
      profiles: null
    }
  }
};

function artifact({ generatedAt, scorerRevision = "scorer-v1", host = "node", production = 80,
  role = "PARTIAL", machine = "mac-m4", compatibility = "COMPATIBLE", validity = "VALID",
  adapterId = "declarative-v1", toolCallFormat = "tagged-json" }) {
  return {
    schemaVersion: 13,
    suite: "browser-ai-benchmark-v2",
    generatedAt,
    benchmarkRevision: "abc123",
    machine,
    manifest: { scorerRevision },
    environment: {
      userAgent: host === "node" ? "node/v22.18.0 darwin/arm64" : "Mozilla/5.0 Chrome/156",
      webgpu: true,
      transformersJs: "4.3.2"
    },
    settings: { backend: "webgpu" },
    candidates: [{
      candidateId: "qwen-control",
      modelId: "onnx-community/Qwen3-0.6B-ONNX",
      revision: "main",
      dtype: "q4f16",
      pipelineTask: "text-generation",
      structuredOutput: "json-fallback",
      adapter: {
        adapterId,
        compatibilityProfileId: "qwen3-nonthinking-native-v1",
        toolSupportMode: "native-template",
        toolCallFormat,
        reasoningFormat: "none"
      },
      compatibilityQualification: { state: compatibility },
      validity,
      productionFitness: { score: production, maximum: 120 },
      diagnostics: {
        roles: [{ id: "general-game", rating: role, score: role === "STRONG" ? 1 : 0.6, maximum: 1 }]
      },
      warmReadyMedianMs: 400,
      cacheBytes: 580_000_000,
      advancedAgent: { g1: { ttftMs: 60, modelMs: 70 } },
      failures: []
    }]
  };
}

test("execution profile identity separates browser and node hosts", () => {
  const node = artifact({ generatedAt: "2026-11-12T00:00:00Z", host: "node" });
  const browser = artifact({ generatedAt: "2026-11-12T00:00:00Z", host: "browser" });
  assert.notEqual(executionProfileIdentity(node, node.candidates[0]).id,
    executionProfileIdentity(browser, browser.candidates[0]).id);
});

test("external profiles preserve runtime commit and separate offload/speculation settings", () => {
  const run = artifact({ generatedAt: "2026-12-10T00:00:00Z" });
  run.schemaVersion = 15;
  delete run.environment.transformersJs;
  run.environment.externalRuntime = { engine: "llama-cpp", engineVersion: "abc123",
    context: 4096, configurationId: "mini-cpu", inference: { gpuLayers: 0, specType: "none" } };
  run.settings.backend = "cpu";
  const cpu = executionProfileIdentity(run, run.candidates[0]);
  assert.equal(cpu.execution.engine, "llama-cpp");
  assert.equal(cpu.execution.engineVersion, "abc123");
  run.environment.externalRuntime.configurationId = "mini-speculative";
  assert.notEqual(cpu.id, executionProfileIdentity(run, run.candidates[0]).id);
  assert.equal(cpu.execution.inference.gpuLayers, 0);
});

test("same engine profile aggregates repeated runs instead of keeping the best score", () => {
  const result = buildModelRuntimeCatalog({
    cards: [currentCard],
    artifacts: [
      { ref: "runs/a.json", artifact: artifact({ generatedAt: "2026-11-12T01:00:00Z", production: 120 }) },
      { ref: "runs/b.json", artifact: artifact({ generatedAt: "2026-11-12T02:00:00Z", production: 70 }) },
      { ref: "runs/c.json", artifact: artifact({ generatedAt: "2026-11-12T03:00:00Z", production: 90 }) },
    ],
    generatedAt: "2026-11-12T04:00:00Z",
  });
  assert.equal(result.profiles.length, 1);
  assert.deepEqual(result.profiles[0].currentQualification.production, {
    median: 90, minimum: 70, maximum: 120, scaleMaximum: 120, sampleSize: 3
  });
  assert.equal(result.profiles[0].observationSummary.totalRuns, 3);
});

test("audited infrastructure exclusions preserve raw evidence without qualifying a model", () => {
  const invalid = artifact({ generatedAt: "2026-12-10T00:00:00Z", production: 120 });
  const before = JSON.stringify(invalid);
  const exclusion = { artifact: "docs/benchmarks/runs/adapter-error.json", classification: "ADAPTER_FAILURE",
    reason: "Native final output was dropped by the adapter; corrected integration requires a rerun." };
  const result = buildModelRuntimeCatalog({ artifacts: [
    { ref: exclusion.artifact, artifact: invalid },
    { ref: "docs/benchmarks/runs/valid.json", artifact: artifact({ generatedAt: "2026-12-10T01:00:00Z", production: 70 }) },
  ], evidenceExclusions: [exclusion] });
  assert.equal(result.profiles[0].currentQualification.production.median, 70);
  assert.deepEqual(result.excludedEvidence, [exclusion]);
  assert.equal(JSON.stringify(invalid), before);
});

test("new scorer revision becomes current without mixing superseded evidence", () => {
  const result = buildModelRuntimeCatalog({
    artifacts: [
      { ref: "runs/old.json", artifact: artifact({
        generatedAt: "2026-11-12T01:00:00Z", scorerRevision: "scorer-v1", production: 120
      }) },
      { ref: "runs/new.json", artifact: artifact({
        generatedAt: "2026-11-12T02:00:00Z", scorerRevision: "scorer-v2", production: 60
      }) },
    ],
    generatedAt: "2026-11-12T03:00:00Z",
  });
  const profile = result.profiles[0];
  assert.equal(profile.currentQualification.scorerRevision, "scorer-v2");
  assert.equal(profile.currentQualification.production.median, 60);
  assert.deepEqual(profile.observationSummary.supersededEvidence, ["runs/old.json"]);
});

test("machine differences remain observations, not separate execution profiles", () => {
  const result = buildModelRuntimeCatalog({
    artifacts: [
      { ref: "runs/mac.json", artifact: artifact({ generatedAt: "2026-11-12T01:00:00Z", machine: "mac-m4" }) },
      { ref: "runs/mini.json", artifact: artifact({ generatedAt: "2026-11-12T02:00:00Z", machine: "mini-8845hs" }) },
    ],
  });
  assert.equal(result.profiles.length, 1);
  assert.deepEqual(result.profiles[0].observationSummary.machines, ["mac-m4", "mini-8845hs"]);
});

test("declared models without evidence stay explicitly unqualified", () => {
  const result = buildModelRuntimeCatalog({
    cards: [{ candidate: {
      id: "untested", modelId: "owner/model", revision: "main", family: "test",
      compatibilityProfileId: "test-v1"
    } }],
    artifacts: [],
  });
  assert.equal(result.profiles.length, 0);
  assert.equal(result.declaredModelsWithoutEvidence[0].candidateId, "untested");
});


test("current executable protocol comes from the model card and stale runtime evidence is not current qualification", () => {
  const result = buildModelRuntimeCatalog({
    cards: [currentCard],
    artifacts: [{
      ref: "runs/legacy.json",
      artifact: artifact({
        generatedAt: "2026-11-12T01:00:00Z",
        host: "browser",
        adapterId: "qwen3",
        toolCallFormat: "qwen-native"
      })
    }]
  });
  const profile = result.profiles[0];
  assert.equal(profile.protocol.adapterId, "declarative-v1");
  assert.equal(profile.protocol.toolCallFormat, "tagged-json");
  assert.equal(profile.observedProtocol.adapterId, "qwen3");
  assert.equal(profile.currentQualification.status, "stale-config");
  assert.deepEqual(profile.currentQualification.staleConfigurationEvidence, ["runs/legacy.json"]);
  assert.equal(profile.evidence[0].matchesCurrentProtocol, false);
});

test("receipt-defect evidence retains independent scores and cannot qualify affected roles", () => {
  const run = artifact({ generatedAt: "2026-12-10T00:00:00Z" });
  run.candidates[0].advancedAgent.budgets = { 256: { scores: [{ id: "B3" }, { id: "B5" }, { id: "B6" }] } };
  run.candidates[0].diagnostics.roles.push({ id: "evidence-security", rating: "STRONG", score: 1, maximum: 1 },
    { id: "tool-operator", rating: "STRONG", score: 1, maximum: 1 });
  const before = JSON.stringify(run);
  const catalog = buildModelRuntimeCatalog({ artifacts: [{ ref: "runs/historical.json", artifact: run }] });
  const profile = catalog.profiles[0];
  assert.equal(profile.currentQualification.production.median, 80);
  assert.equal(profile.currentQualification.capabilities["general-game"].sampleSize, 1);
  assert.equal(profile.currentQualification.capabilities["evidence-security"], undefined);
  assert.equal(profile.currentQualification.capabilities["tool-operator"], undefined);
  assert.equal(profile.evidence[0].affectedCases.length, 3);
  assert.equal(profile.evidence[0].historicalRoles["evidence-security"].rating, "STRONG");
  assert.equal(JSON.stringify(run), before);
  run.manifest.cases = ["B3", "B5", "B6"].map(id => ({ id, fixtureRevision: 2 }));
  const corrected = buildModelRuntimeCatalog({ artifacts: [{ ref: "runs/corrected.json", artifact: run }] });
  assert.equal(corrected.profiles[0].currentQualification.capabilities["evidence-security"].sampleSize, 1);
});

test("new evaluation conditions never aggregate and external declarations remain provenance-limited", () => {
  const run = artifact({ generatedAt: "2026-12-10T00:00:00Z" });
  run.manifest.evaluationRevision = "receipt-history-v3";
  const base = executionProfileIdentity(run, run.candidates[0]).id;
  for (const change of [r => r.settings.maxContextTokens = 8192,
    r => r.manifest.executionDependency = "new-plugin-revision",
    r => r.manifest.evaluationRevision = "different-gauntlet-revision",
    r => r.manifest.evaluationDefinition = { scoring: "different" },
    r => r.settings.reasoningBudgets = [512],
    r => r.manifest.purpose = "discovery", r => r.manifest.selectedCases = ["B6"],
    r => r.manifest.measurementRevision = "different-timing", r => r.manifest.scorerRevision = "new-scorer",
    r => r.manifest.executionPolicy = { toolInvocations: 1 }]) {
    const changed = structuredClone(run); change(changed);
    assert.notEqual(executionProfileIdentity(changed, changed.candidates[0]).id, base);
  }
  run.environment.externalRuntime = { context: 8192, engine: "llama-cpp", inference: {} };
  const catalog = buildModelRuntimeCatalog({ artifacts: [{ ref: "runs/external.json", artifact: run }] });
  assert.equal(catalog.profiles[0].currentQualification.status, "provenance-limited");
  assert.equal(catalog.profiles[0].currentQualification.production, null);
  assert.equal(catalog.profiles[0].evidence[0].productionScore, 80);
  assert.deepEqual(catalog, buildModelRuntimeCatalog({ artifacts: [{ ref: "runs/external.json", artifact: run }] }));
});

test("discovery and incomplete evidence never acquire aggregate qualification",()=>{
 const run=artifact({generatedAt:"2026-12-11T00:00:00Z"});run.manifest.purpose="discovery";
 let profile=buildModelRuntimeCatalog({artifacts:[{ref:"discovery.json",artifact:run}]}).profiles[0];
 assert.equal(profile.currentQualification.status,"discovery-only");assert.equal(profile.currentQualification.sampleSize,0);assert.equal(profile.currentQualification.production,null);
 run.manifest.purpose="qualification";run.candidates[0].advancedAgent.budgets={1024:{status:"failed",scores:[]}};
 profile=buildModelRuntimeCatalog({artifacts:[{ref:"partial.json",artifact:run}]}).profiles[0];
 assert.equal(profile.currentQualification.status,"partial");assert.equal(profile.currentQualification.sampleSize,0);
});


test("digest-linked rescoring supersedes qualification while preserving original evidence", () => {
 const original=artifact({generatedAt:"2026-12-11T01:00:00Z",scorerRevision:"browser-ai-scorers-v3"});
 original.manifest.evaluationRevision="batch-evidence-v4";
 const derived=structuredClone(original);derived.manifest.scorerRevision="browser-ai-scorers-v4";
 derived.originalManifest=structuredClone(original.manifest);
 derived.rescoreEvidence={inferenceReused:true,sourceArtifact:"runs/original.json",sourceSha256:"verified-file-digest"};
 const inputs=[{ref:"runs/original.json",sha256:"verified-file-digest",artifact:original},{ref:"runs/derived.json",artifact:derived}];
 const before=JSON.stringify(inputs),catalog=buildModelRuntimeCatalog({artifacts:inputs});
 const old=catalog.profiles.find(p=>p.evidence[0].artifact==="runs/original.json");
 const current=catalog.profiles.find(p=>p.evidence[0].artifact==="runs/derived.json");
 assert.equal(old.currentQualification.sampleSize,0);
 assert.deepEqual(old.evidence[0].scoringSupersededBy,["runs/derived.json"]);
 assert.equal(current.currentQualification.sampleSize,1);
 assert.equal(current.currentQualification.contractStatus,"current-scorer");
 assert.equal(current.evidence[0].inferenceArtifact,"runs/original.json");
 assert.equal(JSON.stringify(inputs),before);
 inputs[0].sha256="different-bytes";
 assert.throws(()=>buildModelRuntimeCatalog({artifacts:inputs}),/digest mismatch/);
});

test("schema17 multi-budget evidence keeps role qualification specific to each budget", () => {
 const run=artifact({generatedAt:"2026-12-11T01:00:00Z"});run.schemaVersion=17;run.manifest.evaluationRevision="batch-evidence-v4";
 run.settings.reasoningBudgets=[1024,2048];
 const budget=(rating)=>({status:"complete",qualityScore:rating==="STRONG"?100:40,scores:[],
  diagnostics:{roles:[{id:"bounded-worker",rating,score:rating==="STRONG"?1:0.4,maximum:1}]}});
 run.candidates[0].advancedAgent.budgets={1024:budget("WEAK"),2048:budget("STRONG")};
 const before=JSON.stringify(run),catalog=buildModelRuntimeCatalog({artifacts:[{ref:"runs/two.json",artifact:run}]});
 assert.equal(catalog.profiles.length,2);
 for(const profile of catalog.profiles){
  const selected=Object.keys(profile.evidence[0].budgets);assert.equal(selected.length,1);
  assert.equal(profile.currentQualification.capabilities["bounded-worker"].latestRating,selected[0]==="1024"?"WEAK":"STRONG");
  assert.deepEqual(profile.evidence[0].sourceBudgetSelection,[1024,2048]);
 }
 assert.equal(JSON.stringify(run),before);
 delete run.candidates[0].advancedAgent.budgets[1024].diagnostics;
 const missing=buildModelRuntimeCatalog({artifacts:[{ref:"runs/two.json",artifact:run}]}).profiles.find(p=>p.evidence[0].budgets[1024]);
 assert.deepEqual(missing.currentQualification.capabilities,{});
});

test('reasoning evidence remains budget specific, uses its own active scorer and never promotes discovery',()=>{
 const run=artifact({generatedAt:'2026-12-12T00:00:00Z',scorerRevision:'reasoning-scorers-v3'});run.schemaVersion=18;run.suite='advanced-reasoning';run.manifest.evaluationRevision='reasoning-v1';run.manifest.purpose='discovery';run.manifest.reasoningSelection={variants:['heldout'],levels:[2],inputTokens:4096};run.settings.reasoningBudgets=[512,1024];
 const c=run.candidates[0];delete c.productionFitness;delete c.advancedAgent;delete c.diagnostics;
 c.reasoningGauntlet={observations:[512,1024].map(budget=>({fixture:{id:'AR-1-2.r1.heldout.123',caseId:'AR-1-2',caseRevision:1,category:'deduction',difficulty:2,variant:'heldout',partition:'held-out',seed:123,generatorRevision:'reasoning-generators-v1',characteristics:{}},budget,inputTarget:null,completionStatus:'correct-completion',turns:[],trialSummary:{medianScore:100,attemptCount:1,passCount:1}})),qualifications:{512:{status:'discovery-only'},1024:{status:'discovery-only'}}};
 const catalog=buildModelRuntimeCatalog({artifacts:[{ref:'runs/reasoning.json',artifact:run}]});assert.equal(catalog.profiles.length,2);assert.equal(catalog.activeScorerRevisions['advanced-reasoning'],'reasoning-scorers-v3');
 for(const p of catalog.profiles){assert.equal(p.currentQualification.status,'discovery-only');assert.equal(p.currentQualification.contractStatus,'current-scorer');assert.equal(p.currentQualification.sampleSize,0);assert.equal(p.evidence[0].reasoning.observations.length,1);assert.equal(p.evidence[0].scoringContractStatus,'current-scorer');}
 const unavailable=structuredClone(run);
 for(const observation of unavailable.candidates[0].reasoningGauntlet.observations){observation.completionStatus='partial';delete observation.trialSummary;observation.turns=[{failure:{classification:'resource-failure'}}];}
 const unavailableCatalog=buildModelRuntimeCatalog({artifacts:[{ref:'runs/unavailable.json',artifact:unavailable}]});
 for(const profile of unavailableCatalog.profiles){const observation=profile.evidence[0].reasoning.observations[0];assert.equal(observation.score,null);assert.equal(observation.outputTokens,null);}
 const recovered=structuredClone(run);recovered.recoveryEvidence={status:'partial evaluation',sourceJournal:'runs/journal.jsonl',completedCaseIds:['AR-1-2'],originalSelection:{cases:['AR-1-1','AR-1-2']}};
 const recoveryCatalog=buildModelRuntimeCatalog({artifacts:[{ref:'runs/recovered.json',artifact:recovered}]});
 for(const profile of recoveryCatalog.profiles){assert.equal(profile.evidence[0].reasoning.completionStatus,'partial-recovered-prefix');assert.deepEqual(profile.evidence[0].reasoning.recoveryEvidence,recovered.recoveryEvidence);assert.equal(profile.currentQualification.sampleSize,0);}
 const identity=executionProfileIdentity(run,c).id;run.manifest.reasoningSelection.variants=['alternate'];assert.notEqual(executionProfileIdentity(run,c).id,identity);
});

test('reasoning identity includes operational capacity and deadlines without changing historical identities',()=>{
 const run=artifact({generatedAt:'2026-12-12T00:00:00Z'});
 run.schemaVersion=18;run.manifest.evaluationRevision='reasoning-v1';
 run.environment.externalRuntime={engine:'llama-cpp',engineVersion:'runtime-revision',configurationId:'controlled',context:32768,
  inference:{thinking:true},capacity:{maxOutputTokens:12288,minimumInputTokensPerSecond:30},timeouts:{idleMs:1200000},hardware:{osVisibleMemoryBytes:30280863744}};
 const identity=executionProfileIdentity(run,run.candidates[0]);
 for(const change of [r=>r.environment.externalRuntime.capacity.minimumInputTokensPerSecond=20,r=>r.environment.externalRuntime.timeouts.idleMs=900000,r=>r.environment.externalRuntime.hardware.osVisibleMemoryBytes=16000000000]){
  const changed=structuredClone(run);change(changed);assert.notEqual(executionProfileIdentity(changed,changed.candidates[0]).id,identity.id);
 }
 assert.deepEqual(identity.execution.capacity,run.environment.externalRuntime.capacity);
 assert.deepEqual(identity.execution.timeouts,run.environment.externalRuntime.timeouts);
 assert.deepEqual(identity.execution.declaredHardware,run.environment.externalRuntime.hardware);
 run.schemaVersion=17;const historical=executionProfileIdentity(run,run.candidates[0]).id;
 run.environment.externalRuntime.capacity.minimumInputTokensPerSecond=20;run.environment.externalRuntime.timeouts.idleMs=900000;run.environment.externalRuntime.hardware.osVisibleMemoryBytes=16000000000;
 assert.equal(executionProfileIdentity(run,run.candidates[0]).id,historical);
});

test('digest-linked reasoning rescoring preserves historical observations and keeps discovery unqualified',()=>{
 const original=artifact({generatedAt:'2026-12-12T00:00:00Z',scorerRevision:'reasoning-scorers-v1'});
 original.schemaVersion=18;original.suite='advanced-reasoning';original.manifest.evaluationRevision='reasoning-v1';original.manifest.purpose='discovery';original.settings.reasoningBudgets=[512];
 const candidate=original.candidates[0];delete candidate.productionFitness;delete candidate.advancedAgent;delete candidate.diagnostics;
 candidate.reasoningGauntlet={observations:[{fixture:{id:'AR-2-1.r1.diagnostic.1',caseId:'AR-2-1',caseRevision:1,category:'constraints',difficulty:1,variant:'diagnostic',partition:'diagnostic',seed:1,generatorRevision:'reasoning-generators-v1',characteristics:{}},budget:512,inputTarget:null,completionStatus:'completed-with-failed-cases',turns:[{score:{maximum:100}}],trialSummary:{medianScore:0,attemptCount:1,passCount:0}}],qualifications:{512:{status:'discovery-only'}}};
 const corrected=structuredClone(original);corrected.manifest.scorerRevision='reasoning-scorers-v3';corrected.originalManifest=structuredClone(original.manifest);
 corrected.rescoreEvidence={inferenceReused:true,sourceArtifact:'runs/original.json',sourceSha256:'verified-digest'};
 corrected.candidates[0].reasoningGauntlet.observations[0].trialSummary={medianScore:100,attemptCount:1,passCount:1};
 const catalog=buildModelRuntimeCatalog({artifacts:[{ref:'runs/original.json',sha256:'verified-digest',artifact:original},{ref:'runs/corrected.json',artifact:corrected}]});
 const old=catalog.profiles.find(p=>p.evidence[0].artifact==='runs/original.json'),current=catalog.profiles.find(p=>p.evidence[0].artifact==='runs/corrected.json');
 assert.equal(old.currentQualification.contractStatus,'historical-scorer');assert.deepEqual(old.evidence[0].scoringSupersededBy,['runs/corrected.json']);assert.equal(old.evidence[0].reasoning.observations[0].score,0);
 assert.equal(current.evidence[0].reasoning.observations[0].maximum,100);assert.equal(current.currentQualification.contractStatus,'current-scorer');assert.equal(current.currentQualification.status,'discovery-only');assert.equal(current.currentQualification.sampleSize,0);assert.equal(current.evidence[0].inferenceArtifact,'runs/original.json');
});

test('dashboard projection retains measured zero, method names and source conditions without changing qualification',()=>{
 const run=artifact({generatedAt:'2026-12-13T00:00:00Z'});
 run.candidates[0].productionFitness.cases=[{id:'PF1',metrics:{modelMs:0,endToEndMs:17,totalGeneratedTokens:0}}];
 const catalog=buildModelRuntimeCatalog({artifacts:[{artifact:run,ref:'runs/dashboard.json',sha256:'a'.repeat(64)}]});
 const entry=catalog.profiles[0].evidence[0];
 assert.equal(entry.artifactSha256,'a'.repeat(64));assert.equal(entry.productionMaximum,120);
 assert.equal(entry.measurements[0].metrics.modelMs,0);assert.equal(entry.measurements[0].metrics.generationMs,undefined);
 assert.equal(entry.measurements[0].kind,'case');assert.equal(catalog.profiles[0].currentQualification.production.median,80);
 const without=structuredClone(run);delete without.candidates[0].productionFitness.cases;
 assert.deepEqual(buildModelRuntimeCatalog({artifacts:[{artifact:without,ref:'runs/dashboard.json'}]}).profiles[0].currentQualification,catalog.profiles[0].currentQualification);
});
test('declared hardware is observable without changing legacy execution identity or qualifiers',()=>{
 const run=artifact({generatedAt:'2026-12-13T00:00:00Z'});run.schemaVersion=17;
 run.environment.externalRuntime={engine:'llama-cpp',engineVersion:'runtime',context:4096,configurationId:'legacy',inference:{},hardware:{cpu:'Example CPU',osVisibleMemoryBytes:32000000000,secret:'omitted'}};
 const first=buildModelRuntimeCatalog({artifacts:[{artifact:run,ref:'runs/hardware.json'}]}).profiles[0];
 assert.equal(first.evidence[0].declaredHardware.cpu,'Example CPU');assert.equal(first.evidence[0].declaredHardware.secret,undefined);
 const changed=structuredClone(run);changed.environment.externalRuntime.hardware.cpu='Other CPU';
 const second=buildModelRuntimeCatalog({artifacts:[{artifact:changed,ref:'runs/hardware.json'}]}).profiles[0];
 assert.equal(first.id,second.id);assert.deepEqual(first.currentQualification,second.currentQualification);
});
test('structured execution conditions remain separate identities without changing semantic contract',()=>{
 const a=artifact({generatedAt:'2026-12-14T00:00:00Z'});a.manifest.evaluationRevision='test-collection-v1';a.schemaVersion=19;
 a.settings.structuredOutput={mode:'prompted-json',schemas:{'fixture@1':{type:'object'}}};
 const b=structuredClone(a);b.settings.structuredOutput.mode='native-schema';
 assert.notEqual(executionProfileIdentity(a,a.candidates[0]).id,executionProfileIdentity(b,b.candidates[0]).id);
 const catalog=buildModelRuntimeCatalog({artifacts:[{artifact:a,ref:'runs/prompted.json'},{artifact:b,ref:'runs/native.json'}]});
 assert.equal(catalog.profiles.length,2);
 assert.deepEqual(new Set(catalog.profiles.map(p=>p.evidence[0].conditions.structuredOutput.mode)),new Set(['prompted-json','native-schema']));
});


test('engineering projections retain unknown failed-request costs and distinguish observed verification recovery',async()=>{
 const {engineeringProjection}=await import('./engineering-evidence.mjs');
 const verify=passed=>({call:{tool:'workspace_verify'},receipt:{ok:true,result:[{passed}]}});
 const result={failure:{classification:'adapter-failure',message:'ADAPTER_FAILURE: example'},engineering:{stages:[{id:'example',failure:{classification:'adapter-failure',message:'ADAPTER_FAILURE: example'},loop:{assistantTurns:2,generations:[{providerResponse:{usage:{inputTokens:3,outputTokens:2}}}]},tools:[verify(false),{call:{tool:'workspace_write',args:{path:'a.mjs'}},receipt:{ok:true}},verify(true)]}]}};
 const e=engineeringProjection(result);assert.equal(e.stages[0].costs.requests,2);assert.equal(e.stages[0].costs.completedRequests,1);assert.equal(e.stages[0].costs.inputTokens,null);assert.equal(e.stages[0].costs.completedGenerationPrefix.inputTokens,3);assert.equal(e.stages[0].verificationTrace.recoveryObserved,true);assert.equal(e.stages[0].verificationTrace.verifiedBeforeFirstWriteAttempt,true);assert.equal(e.cumulative.costs.inputTokens,null);
});

test('retained failed-request evidence contributes exact preflight and latency without inventing provider usage',async()=>{
 const {engineeringProjection}=await import('./engineering-evidence.mjs');
 const result={engineering:{stages:[{id:'partial',failure:{classification:'partial',message:'RESOURCE_FAILURE: timeout'},loop:{assistantTurns:2,generations:[{providerResponse:{usage:{inputTokens:3,outputTokens:2}},contextUsage:{inputTokens:3},metrics:{requestInclusiveMs:100,preflightMs:2,generationMs:20}}]}}]}};
 const evidence=[{request:{messages:[{role:'user',content:'TASK:\nopaque wrapped task'}]},failure:{message:'RESOURCE_FAILURE: timeout',evidence:{contextUsage:{inputTokens:7},requestInclusiveMs:1000,preflightMs:3}}}];
 const e=engineeringProjection(result,evidence);const costs=e.stages[0].costs;
 assert.equal(costs.requests,2);assert.equal(costs.failedRequests,1);assert.equal(costs.accountingComplete,true);assert.equal(costs.preparedInputTokens,10);assert.equal(costs.requestInclusiveMs,1100);assert.equal(costs.preflightMs,5);assert.equal(costs.inputTokens,null);assert.equal(costs.outputTokens,null);assert.equal(costs.completedGenerationPrefix.outputTokens,2);assert.equal(e.failure.recorded.classification,'partial');assert.equal(e.failure.normalized.classification,'resource-failure');
});

test('explicit engineering integrity contracts cannot pool with historical process reports',()=>{
 const old=artifact({generatedAt:'2026-12-15T00:00:00Z'});old.manifest.evaluationRevision='test-collection-v1';old.schemaVersion=20;
 const corrected=structuredClone(old);corrected.settings.engineeringCallIntegrity={revision:'engineering-call-observation-v2',threatModel:'cooperative-module',provenance:'untrusted-process-report',adversarialReturnProvenance:'not-established'};
 assert.notEqual(executionProfileIdentity(old,old.candidates[0]).id,executionProfileIdentity(corrected,corrected.candidates[0]).id);
 const revised=structuredClone(corrected);revised.settings.engineeringCallIntegrity.revision='engineering-call-observation-v3';
 assert.notEqual(executionProfileIdentity(corrected,corrected.candidates[0]).id,executionProfileIdentity(revised,revised.candidates[0]).id);
 const catalog=buildModelRuntimeCatalog({artifacts:[{artifact:old,ref:'runs/historical.json'},{artifact:corrected,ref:'runs/corrected.json'}]});
 assert.equal(catalog.profiles.length,2);
});
