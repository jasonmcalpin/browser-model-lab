#!/usr/bin/env node
import {engineeringProjection} from "./engineering-evidence.mjs";
import {loadArtifacts} from "./benchmark-artifacts.mjs";
import {projectReliabilityStudy} from "./reliability-study.mjs";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

import { catalogMeasurements, collectionCaseMetadata, declaredHardware, reasoningScoreMaximum } from "./catalog-observation-details.mjs";
const GENERATOR_VERSION = "model-runtime-catalog-v12";
const evaluationPolicy = JSON.parse(readFileSync(new URL("../generated/test-definitions/src/benchmark/fixtures/evaluation-policy.json", import.meta.url), "utf8"));
const suiteRegistry=JSON.parse(readFileSync(new URL("../gauntlets/index.json",import.meta.url),"utf8"));
const activeScorerRevisions=Object.fromEntries(suiteRegistry.suites.filter(s=>s.definition).map(s=>[s.contract,JSON.parse(readFileSync(new URL("../"+s.definition,import.meta.url),"utf8")).scorerRevision]));
const activeScorerForSuite=suite=>activeScorerRevisions[suite]??evaluationPolicy.scorerRevision;

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function finite(values) {
  return values.filter((value) => Number.isFinite(value));
}

function slug(value) {
  return String(value).trim().toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
}

function hostFromArtifact(artifact) {
  return ["node","browser"].includes(artifact.environment?.host)?artifact.environment.host:/^node\//i.test(artifact.environment?.userAgent ?? "") ? "node" : "browser";
}

function engineFromArtifact(artifact) {
  if (artifact.environment?.externalRuntime) return { name: artifact.environment.externalRuntime.engine, version: artifact.environment.externalRuntime.engineVersion };
  if (artifact.environment?.transformersJs) return {
    name: "transformers-js",
    version: artifact.environment.transformersJs,
  };
  return { name: "unknown", version: null };
}

export function executionProfileIdentity(artifact, candidate) {
  const engine = engineFromArtifact(artifact);
  const host = hostFromArtifact(artifact);
  const accelerator = artifact.settings?.backend ?? "unknown";
  const protocol = candidate.adapter?.compatibilityProfileId ?? "unknown";
  const modelId = candidate.modelId;
  const revision = candidate.revision ?? "unknown";
  const dtype = candidate.dtype ?? "unknown";
  const external = artifact.environment?.externalRuntime;
  // Schema 18 introduces reasoning observations. Keep durable legacy identities
  // unchanged while distinguishing the new contract's operational conditions.
  const operationalConditions = external && artifact.schemaVersion >= 18
    ? { capacity: external.capacity, timeouts: external.timeouts, declaredHardware: external.hardware } : {};
  const externalConditions = external ? { context: external.context, inference: external.inference,
    ...(artifact.manifest?.evaluationRevision ? { plugin: external.plugin, model: external.model,
      expectedObserved: external.expectedObserved } : {}),
    ...operationalConditions,
  } : null;
  const id = [
    slug(modelId), slug(revision), slug(engine.name), slug(engine.version ?? "unknown"),
    host, slug(accelerator), slug(dtype), slug(protocol),
    ...(external ? [slug(external.configurationId), createHash("sha256").update(JSON.stringify(stable(externalConditions))).digest("hex").slice(0, 12)] : []),
    ...(artifact.manifest?.evaluationRevision ? [createHash("sha256").update(JSON.stringify(stable({
      evaluationRevision: artifact.manifest.evaluationRevision, evaluationDefinition: artifact.manifest.evaluationDefinition, cases: artifact.manifest.cases,
      settings: artifact.settings, protocol: protocolSnapshotFromCandidate(candidate),
      executionDependency: artifact.manifest.executionDependency,
      scorerRevision: artifact.manifest.scorerRevision, purpose: artifact.manifest.purpose,
      selectedCases: artifact.manifest.selectedCases, selectedTests: artifact.manifest.selectedTests, executionPolicy: artifact.manifest.executionPolicy,
      measurementRevision: artifact.manifest.measurementRevision, gauntletSelection: artifact.manifest.reasoningSelection,
    }))).digest("hex").slice(0, 16)] : []),
  ].join("--");
  return {
    id,
    model: { modelId, revision, family: candidate.family ?? null },
    execution: {
      engine: engine.name,
      engineVersion: engine.version,
      ...(external ? { configurationId: external.configurationId, context: external.context, inference: external.inference } : {}),
      ...operationalConditions,
      host,
      accelerator,
      dtype,
      pipelineTask: candidate.pipelineTask ?? null,
    },
    evaluation: { revision: artifact.manifest?.evaluationRevision ?? null, scorerRevision: artifact.manifest?.scorerRevision ?? null,
      purpose: artifact.manifest?.purpose ?? "qualification", selectedTests: artifact.manifest?.selectedTests ?? [],
      selectedCases: artifact.manifest?.selectedCases ?? null, outputBudgets: artifact.settings?.reasoningBudgets ?? [],
      executionDependency: artifact.manifest?.executionDependency ?? null, measurementRevision: artifact.manifest?.measurementRevision ?? null,
      executionPolicy: artifact.manifest?.executionPolicy ?? null, gauntletSelection: artifact.manifest?.reasoningSelection ?? null,
      ...(artifact.settings?.structuredOutput?{structuredOutput:artifact.settings.structuredOutput}:{}),
      ...(artifact.settings?.engineeringGuidanceDigest?{engineeringGuidanceDigest:artifact.settings.engineeringGuidanceDigest,engineeringGuidanceId:artifact.settings.engineeringGuidance.id}:{}) },
    protocol: {
      profileId: protocol,
      adapterId: candidate.adapter?.adapterId ?? null,
      toolSupport: candidate.adapter?.toolSupportMode ?? null,
      toolCallFormat: candidate.adapter?.toolCallFormat ?? null,
      reasoningFormat: candidate.adapter?.reasoningFormat ?? null,
      structuredOutput: candidate.structuredOutput ?? (candidate.testCollection?candidate.candidate?.structuredOutput:undefined) ?? null,
      generationProfiles: candidate.adapter?.profiles ?? null,
    },
  };
}

function protocolSnapshotFromCandidate(candidate) {
  return {
    profileId: candidate.adapter?.compatibilityProfileId ?? null,
    adapterId: candidate.adapter?.adapterId ?? null,
    toolSupport: candidate.adapter?.toolSupportMode ?? null,
    toolCallFormat: candidate.adapter?.toolCallFormat ?? null,
    reasoningFormat: candidate.adapter?.reasoningFormat ?? null,
    structuredOutput: candidate.structuredOutput ?? (candidate.testCollection?candidate.candidate?.structuredOutput:undefined) ?? null,
    generationProfiles: candidate.adapter?.profiles ?? null,
  };
}

function protocolSnapshotFromCard(candidate) {
  const profile = candidate.compatibilityProfile ?? {};
  return {
    profileId: candidate.compatibilityProfileId ?? profile.id ?? null,
    adapterId: profile.adapterId ?? candidate.adapterId ?? null,
    toolSupport: profile.tools?.mode ?? null,
    toolCallFormat: profile.tools?.callFormat ?? null,
    reasoningFormat: profile.reasoning?.control === "forced-think-prefix" ? "think-tags" : "none",
    structuredOutput: candidate.structuredOutput ?? (candidate.testCollection?candidate.candidate?.structuredOutput:undefined) ?? null,
    generationProfiles: profile.profiles ?? null,
  };
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
}

function sameProtocol(left, right) {
  return JSON.stringify(stable(left)) === JSON.stringify(stable(right));
}

function roleSnapshot(candidate) {
  const roles = candidate.diagnostics?.roles ?? [];
  return Object.fromEntries(roles.map((role) => [role.id, {
    rating: role.rating,
    score: role.score,
    maximum: role.maximum,
  }]));
}

function observationFromArtifact(artifact, artifactRef, candidate) {
  const affected = evaluationPolicy.historicalInvalidations.flatMap(rule => {
    const scored = Object.values(candidate.advancedAgent?.budgets ?? {}).flatMap(budget => budget?.scores ?? []);
    return rule.caseIds.filter(id => scored.some(score => score.id === id)
      && (artifact.manifest?.cases?.find(entry => entry.id === id)?.fixtureRevision ?? 1) < rule.minimumFixtureRevision)
      .map(id => ({ caseId: id, classification: "HARNESS_FAILURE", reason: rule.reason, roles: rule.roles }));
  });
  const historicalRoles = roleSnapshot(candidate);
  const invalidRoles = new Set(affected.flatMap(entry => entry.roles));
  const roles = Object.fromEntries(Object.entries(historicalRoles).filter(([id]) => !invalidRoles.has(id)));
  return {
    artifact: artifactRef,
    generatedAt: artifact.generatedAt,
    benchmarkRevision: artifact.benchmarkRevision,
    suite: artifact.suite,
    scorerRevision: artifact.manifest?.scorerRevision ?? null,
    purpose: artifact.manifest?.purpose ?? "qualification", selectedCases: artifact.manifest?.selectedCases ?? null,
    evaluationRevision: artifact.manifest?.evaluationRevision ?? null, rescoreEvidence: artifact.rescoreEvidence ?? null,
    machine: artifact.machine,
    environment: candidate.testCollection ? {...artifact.environment,runtimeProvenance:candidate.runtimeProvenance??artifact.environment?.runtimeProvenance??null} : artifact.environment,
    protocol: protocolSnapshotFromCandidate(candidate),
    compatibility: candidate.compatibilityQualification?.state ?? null,
    validity: candidate.validity ?? null,
    productionScore: candidate.productionFitness?.score ?? null,
    productionBudget: artifact.settings?.productionFitnessMaxNewTokens ?? null,
    measurements: catalogMeasurements(candidate),
    conditions: { warmup: artifact.settings?.warmup ?? null, generationPolicy: artifact.settings?.generationPolicy ?? null,
      ...(artifact.settings?.structuredOutput?{structuredOutput:artifact.settings.structuredOutput}:{}) },
    productionMaximum: candidate.productionFitness?.maximum ?? null,
    vision: candidate.visionCapability ? {
      status: !candidate.visionCapability.supported ? "unsupported"
        : candidate.visionCapability.cases?.some(entry => entry.errorKind === "fixture") ? "infrastructure-error"
        : candidate.visionCapability.cases?.some(entry => entry.errorKind === "runtime") ? "partial"
        : "scored",
      score: candidate.visionCapability.supported ? candidate.visionCapability.score : null,
      maximum: candidate.visionCapability.supported ? candidate.visionCapability.maximum : null,
      completed: candidate.visionCapability.cases?.filter(entry => !entry.error && entry.attemptCount > 0).length ?? 0,
    } : { status: "not-run", score: null, maximum: null, completed: 0 },
    roles,
    historicalRoles,
    reasoning: candidate.reasoningGauntlet ? {
      completionStatus: artifact.recoveryEvidence ? "partial-recovered-prefix" : candidate.reasoningGauntlet.observations.some(o=>!["correct-completion","completed-with-failed-cases"].includes(o.completionStatus)) ? "partial" : "complete",
      recoveryEvidence: artifact.recoveryEvidence ?? null,
      qualifications: candidate.reasoningGauntlet.qualifications,
      observations: candidate.reasoningGauntlet.observations.map(o=>({fixtureId:o.fixture.id,caseId:o.fixture.caseId,caseRevision:o.fixture.caseRevision,category:o.fixture.category,difficulty:o.fixture.difficulty,variant:o.fixture.variant,partition:o.fixture.partition,seed:o.fixture.seed,generatorRevision:o.fixture.generatorRevision,characteristics:o.fixture.characteristics,budget:o.budget,inputTarget:o.inputTarget,completionStatus:o.completionStatus,score:o.trialSummary?.medianScore??null,trialSummary:o.trialSummary?{attemptCount:o.trialSummary.attemptCount,passCount:o.trialSummary.passCount,medianScore:o.trialSummary.medianScore}:null,preparedInputs:o.turns.flatMap(t=>t.result?.contextUsage?.inputTokens===undefined?[]:[t.result.contextUsage.inputTokens]),outputTokens:o.turns.some(t=>t.result)?o.turns.reduce((sum,t)=>sum+(t.result?.metrics.generatedTokens??0),0):null,failure:o.failure??null})),
    } : null,
    testCollection: candidate.testCollection ? {
      qualification:candidate.testCollection.qualification,
      definitions:artifact.manifest?.cases??[],
      gauntlet:artifact.gauntlet?{id:artifact.gauntlet.id,revision:artifact.gauntlet.revision}:null,
      budget:artifact.budget,
      observations:candidate.testCollection.observations.map(o=>({testId:o.testId,testRevision:o.testRevision,definitionDigest:o.definitionDigest,scorer:o.scorer,variant:o.variant,...(o.result?.engineering?{engineering:engineeringProjection(o.result,o.generations??[])}:{}),completionStatus:o.completionStatus,passed:o.passed??null,score:o.result?.trialSummary?.medianScore??o.result?.score??o.trialSummary?.medianScore??null,wallMs:o.wallMs??null,preparedInputTokens:(o.generations??[]).flatMap(g=>g.result?.contextUsage?.inputTokens===undefined?[]:[g.result.contextUsage.inputTokens]),outputTokens:(o.generations??[]).some(g=>g.result)?(o.generations??[]).reduce((sum,g)=>sum+(g.result?.metrics?.generatedTokens??0),0):null,failure:o.failure??null})),
    } : null,
    affectedCases: affected,
    discoveryOnly: ["discovery","diagnostic"].includes(artifact.manifest?.purpose) || Boolean(candidate.testCollection),
    partial: candidate.testCollection?.observations.some(o=>!["correct-completion","completed-with-failed-cases"].includes(o.completionStatus)) || Boolean(artifact.recoveryEvidence) || candidate.reasoningGauntlet?.observations.some(o=>!["correct-completion","completed-with-failed-cases"].includes(o.completionStatus)) || candidate.productionFitness?.validity === "RUNTIME_BLOCKED" || Object.values(candidate.advancedAgent?.budgets ?? {}).some(budget => budget.status === "failed"),
    budgets: Object.fromEntries(Object.entries(candidate.advancedAgent?.budgets ?? {}).map(([budget, result]) => [budget, {
      status: result.status, completionStatus: result.completionStatus, purpose: result.purpose ?? "qualification",
      gatePass: result.gatePass, qualityScore: result.qualityScore ?? null, caseStatus: result.caseStatus,
      scores: result.scores?.map(score => ({id: score.id, score: score.score, maximum: score.maximum, validity: score.validity})),
      totalGeneratedTokens: result.totalGeneratedTokens, failureLocation: result.failureLocation,
    }])),
    provenanceLimited: Boolean(artifact.environment?.externalRuntime),
    definitionSnapshotPresent: Boolean(artifact.manifest?.evaluationDefinition),
    limitations: [
      ...(artifact.environment?.externalRuntime ? ["Deployment identity, quantization and execution configuration lack independent verification."] : []),
      ...(!artifact.manifest?.evaluationDefinition ? ["Legacy comparability is limited to recorded fields; definition/dependency snapshots are absent."] : []),
      ...(!/^[a-f0-9]{40}$/i.test(candidate.revision ?? "") ? ["Model revision is mutable or unresolved; exact artifact equivalence is not established."] : []),
    ],
    performance: {
      coldReadyMs: candidate.coldReadyMs ?? null,
      warmReadyMedianMs: candidate.warmReadyMedianMs ?? null,
      cacheBytes: candidate.cacheBytes ?? null,
      g1TtftMs: candidate.advancedAgent?.g1?.ttftMs ?? null,
      g1ModelMs: candidate.advancedAgent?.g1?.modelMs ?? null,
    },
    failures: candidate.failures ?? [],
  };
}

function summarizeCurrent(observations, declaredProtocol) {
  const latest = observations.reduce((winner, entry) =>
    !winner || String(entry.generatedAt).localeCompare(String(winner.generatedAt)) > 0 ? entry : winner, null);
  const scorerRevision = latest?.scorerRevision ?? null;
  const scorerCurrent = observations.filter((entry) => entry.scorerRevision === scorerRevision);
  const current = declaredProtocol
    ? scorerCurrent.filter((entry) => sameProtocol(entry.protocol, declaredProtocol))
    : scorerCurrent;
  const staleConfigurationEvidence = scorerCurrent
    .filter((entry) => declaredProtocol && !sameProtocol(entry.protocol, declaredProtocol))
    .map((entry) => entry.artifact);
  const qualificationEvidence = current.filter(entry => !entry.provenanceLimited && !entry.discoveryOnly && !entry.partial && !entry.scoringSupersededBy?.length);
  const production = qualificationEvidence.filter((entry) => Number.isFinite(entry.productionScore));
  const roleIds = new Set(qualificationEvidence.flatMap((entry) => Object.keys(entry.roles)));
  const capabilities = {};
  for (const roleId of [...roleIds].sort()) {
    const samples = qualificationEvidence.flatMap((entry) => entry.roles[roleId] ? [entry.roles[roleId]] : []);
    const latestRole = [...qualificationEvidence].reverse().find((entry) => entry.roles[roleId])?.roles[roleId];
    const distribution = {};
    for (const sample of samples) distribution[sample.rating] = (distribution[sample.rating] ?? 0) + 1;
    capabilities[roleId] = {
      latestRating: latestRole?.rating ?? "UNMEASURED",
      latestScore: latestRole?.score ?? null,
      latestMaximum: latestRole?.maximum ?? null,
      ratingDistribution: distribution,
      sampleSize: samples.length,
    };
  }
  return {
    status: current.some(entry => entry.provenanceLimited) && !qualificationEvidence.length ? "provenance-limited"
      : current.every(entry => entry.discoveryOnly) && current.length ? "discovery-only"
      : current.some(entry => entry.partial) && !qualificationEvidence.length ? "partial"
      : current.length ? "current" : staleConfigurationEvidence.length ? "stale-config" : "unqualified",
    scorerRevision, activeScorerRevision: activeScorerForSuite(latest?.suite), scope: "recorded-profile-contract",
    contractStatus: scorerRevision === activeScorerForSuite(latest?.suite) ? "current-scorer" : "historical-scorer",
    supersededScoringEvidence: current.filter(entry => entry.scoringSupersededBy?.length).map(entry => ({artifact: entry.artifact, derived: entry.scoringSupersededBy})),
    comparability: current.every(entry => entry.definitionSnapshotPresent) ? "definition-and-execution-snapshot" : "legacy-recorded-fields",
    staleConfigurationEvidence,
    affectedHistoricalEvidence: current.filter(entry => entry.affectedCases.length).map(entry => ({ artifact: entry.artifact, cases: entry.affectedCases })),
    provenanceLimitedEvidence: current.filter(entry => entry.provenanceLimited).map(entry => entry.artifact),
    sampleSize: qualificationEvidence.length,
    evidence: qualificationEvidence.map((entry) => entry.artifact),
    compatibility: current.at(-1)?.compatibility ?? null,
    validity: current.at(-1)?.validity ?? null,
    production: production.length ? {
      median: median(production.map((entry) => entry.productionScore)),
      minimum: Math.min(...production.map((entry) => entry.productionScore)),
      maximum: Math.max(...production.map((entry) => entry.productionScore)),
      scaleMaximum: production[0].productionMaximum,
      sampleSize: production.length,
    } : null,
    capabilities,
    testCollections: current.filter(e=>e.testCollection).map(e=>({artifact:e.artifact,purpose:e.purpose,...e.testCollection})),
    gauntlets: current.filter(entry=>entry.reasoning).map(entry=>({artifact:entry.artifact,purpose:entry.purpose,observedQualifications:entry.reasoning.qualifications,deploymentStatus:entry.provenanceLimited?"provenance-limited":"recorded-profile-contract"})),
    vision: current.at(-1)?.vision ?? { status: "not-run", score: null, maximum: null, completed: 0 },
    performanceByMachine: Object.fromEntries([...new Set(current.map((entry) => entry.machine))].sort().map((machine) => {
      const samples = current.filter((entry) => entry.machine === machine);
      return [machine, {
        sampleSize: samples.length,
        warmReadyMedianMs: median(finite(samples.map((entry) => entry.performance.warmReadyMedianMs))),
        coldReadyMs: median(finite(samples.map((entry) => entry.performance.coldReadyMs))),
        cacheBytes: median(finite(samples.map((entry) => entry.performance.cacheBytes))),
        g1TtftMs: median(finite(samples.map((entry) => entry.performance.g1TtftMs))),
        g1ModelMs: median(finite(samples.map((entry) => entry.performance.g1ModelMs))),
      }];
    })),
  };
}

export function buildModelRuntimeCatalog({ cards = [], artifacts = [], generatedAt = null,
  sourceRevision = null, evidenceExclusions = [], reliability = [] } = {}) {
  const exclusions = new Map();
  for (const entry of evidenceExclusions) {
    if (!entry || typeof entry.artifact !== "string" || !entry.artifact.startsWith("docs/benchmarks/runs/")
      || !["ADAPTER_FAILURE", "HARNESS_FAILURE", "RESOURCE_FAILURE"].includes(entry.classification)
      || typeof entry.reason !== "string" || !entry.reason.trim() || exclusions.has(entry.artifact))
      throw new Error("Invalid or duplicate evidence exclusion");
    exclusions.set(entry.artifact, entry);
  }
  const excludedEvidence = artifacts.filter(entry => exclusions.has(entry.ref)).map(entry => exclusions.get(entry.ref));
  const declarations = new Map(cards.map((card) => {
    const candidate = card.candidate ?? card;
    return [candidate.id, {
      candidateId: candidate.id,
      modelId: candidate.modelId,
      revision: candidate.revision,
      family: candidate.family ?? null,
      compatibilityProfileId: candidate.compatibilityProfileId ?? null,
      protocol: protocolSnapshotFromCard(candidate),
    }];
  }));

  const byReference = new Map(artifacts.map(entry => [entry.ref, entry]));
  const supersededScoring = new Map();
  for (const entry of artifacts) {
    const provenance = entry.artifact?.rescoreEvidence;
    if (!provenance?.inferenceReused) continue;
    const original = byReference.get(provenance.sourceArtifact);
    if (!original) continue;
    if (original.sha256 && original.sha256 !== provenance.sourceSha256)
      throw new Error("Rescoring source digest mismatch: " + provenance.sourceArtifact);
    if (JSON.stringify(original.artifact.manifest) !== JSON.stringify(entry.artifact.originalManifest))
      throw new Error("Rescoring original manifest mismatch");
    if (!original.sha256) continue; // a structured input alone cannot verify raw file bytes
    const replacements = supersededScoring.get(original.ref) ?? [];
    replacements.push(entry.ref); supersededScoring.set(original.ref, replacements);
  }
  const groups = new Map();
  for (const { artifact, ref } of artifacts) {
    if (exclusions.has(ref)) continue;
    if (!artifact || !Array.isArray(artifact.candidates)) continue;
    for (const candidate of artifact.candidates) {
      const reasoningBudgets=[...new Set(candidate.reasoningGauntlet?.observations.map(o=>o.budget) ?? [])];
      const budgets = Object.entries(candidate.advancedAgent?.budgets ?? {});
      const views = reasoningBudgets.length>1 ? reasoningBudgets.map(budget=>({
        artifact:{...artifact,settings:{...artifact.settings,reasoningBudgets:[budget]},manifest:{...artifact.manifest,reasoningBudgets:[budget]}},
        candidate:{...candidate,reasoningGauntlet:{...candidate.reasoningGauntlet,observations:candidate.reasoningGauntlet.observations.filter(o=>o.budget===budget),qualifications:{[budget]:candidate.reasoningGauntlet.qualifications[budget]}}},
      })) : artifact.schemaVersion >= 17 && budgets.length > 1 ? budgets.map(([budget, result]) => ({
        artifact: {...artifact, settings: {...artifact.settings, reasoningBudgets: [Number(budget)]},
          manifest: {...artifact.manifest, reasoningBudgets: [Number(budget)]}},
        candidate: {...candidate, advancedAgent: {...candidate.advancedAgent, budgets: {[budget]: result}},
          diagnostics: result.diagnostics ?? {roles: [], failures: []}},
      })) : [{artifact, candidate}];
      for (const view of views) {
        const identity = executionProfileIdentity(view.artifact, view.candidate);
        const existing = groups.get(identity.id) ?? { identity, observations: [] };
        existing.observations.push({...observationFromArtifact(view.artifact, ref, view.candidate),
          scoringSupersededBy: supersededScoring.get(ref) ?? [],
          sourceBudgetSelection: artifact.settings?.reasoningBudgets ?? [],
          inferenceArtifact: artifact.rescoreEvidence?.sourceArtifact ?? ref});
        groups.set(identity.id, existing);
      }
    }
  }

  const profiles = [...groups.values()].map(({ identity, observations }) => {
    observations.sort((a, b) => String(a.generatedAt).localeCompare(String(b.generatedAt)));
    const declaration = [...declarations.values()].find((entry) =>
      entry.modelId === identity.model.modelId && entry.revision === identity.model.revision
      && entry.compatibilityProfileId === identity.protocol.profileId) ?? null;
    const currentQualification = summarizeCurrent(observations, declaration?.protocol ?? null);
    const supersededEvidence = observations
      .filter((entry) => entry.scorerRevision !== currentQualification.scorerRevision)
      .map((entry) => entry.artifact);
    return {
      ...identity,
      protocol: declaration?.protocol ?? identity.protocol,
      observedProtocol: identity.protocol,
      model: {
        ...identity.model,
        family: identity.model.family ?? declaration?.family ?? null,
      },
      declaration,
      currentQualification,
      observationSummary: {
        totalRuns: observations.length,
        machines: [...new Set(observations.map((entry) => entry.machine))].sort(),
        firstObservedAt: observations[0]?.generatedAt ?? null,
        lastObservedAt: observations.at(-1)?.generatedAt ?? null,
        supersededEvidence,
      },
      evidence: observations.map((entry) => ({
        artifact: entry.artifact,
        artifactSha256: byReference.get(entry.artifact)?.sha256 ?? null,
        suite: entry.suite,
        partial: Boolean(entry.partial),
        failures: entry.failures,
        performance: entry.performance,
        measurements: entry.measurements,
        conditions: entry.conditions,
        declaredHardware: declaredHardware(entry.environment),
        vision: entry.vision,
        productionMaximum: entry.productionMaximum,
        productionBudget: entry.productionBudget,
        generatedAt: entry.generatedAt,
        benchmarkRevision: entry.benchmarkRevision,
        scorerRevision: entry.scorerRevision, evaluationRevision: entry.evaluationRevision,
        scoringContractStatus: entry.scorerRevision === activeScorerForSuite(entry.suite) ? "current-scorer" : "historical-scorer",
        scoringSupersededBy: entry.scoringSupersededBy, inferenceArtifact: entry.inferenceArtifact,
        sourceBudgetSelection: entry.sourceBudgetSelection, purpose: entry.purpose,
        selectedCases: entry.selectedCases, budgets: entry.budgets, rescoreEvidence: entry.rescoreEvidence, reasoning: entry.reasoning ? {...entry.reasoning, observations: entry.reasoning.observations.map(o => ({...o, maximum: reasoningScoreMaximum(byReference.get(entry.artifact)?.artifact ?? {}, o)}))} : null, testCollection:entry.testCollection ? {...entry.testCollection,observations:entry.testCollection.observations.map(o=>({...o,metadata:collectionCaseMetadata(byReference.get(entry.artifact)?.artifact??{},o)}))} : null,
        machine: entry.machine,
        protocol: entry.protocol,
        affectedCases: entry.affectedCases,
        historicalRoles: entry.historicalRoles,
        productionScore: entry.productionScore,
        runtimeProvenance: entry.environment?.runtimeProvenance ?? null,
        qualificationLimitations: entry.limitations,
        matchesCurrentProtocol: declaration ? sameProtocol(entry.protocol, declaration.protocol) : null,
      })),
    };
  }).sort((a, b) => a.id.localeCompare(b.id));

  return {
    schemaVersion: 1,
    ...(reliability.length?{reliability}:{}),
    activeScorerRevision: evaluationPolicy.scorerRevision,
    activeScorerRevisions,
    generatedAt: generatedAt ?? artifacts.map(entry => entry.artifact?.generatedAt).filter(Boolean).sort().at(-1) ?? null,
    generatorVersion: GENERATOR_VERSION,
    sourceRevision,
    excludedEvidence,
    profiles,
    declaredModelsWithoutEvidence: [...declarations.values()].filter((declared) =>
      !profiles.some((profile) => profile.model.modelId === declared.modelId && profile.model.revision === declared.revision)),
  };
}

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function loadEvidenceExclusions(root) {
  const filename = path.join(root, "catalog/evidence-exclusions.json");
  if (!existsSync(filename)) return [];
  const document = readJson(filename);
  if (document.schemaVersion !== 1 || !Array.isArray(document.exclusions))
    throw new Error("Invalid evidence-exclusions document");
  return document.exclusions;
}

function loadCards(root, directory) {
  const dir = path.resolve(root, directory);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith(".json")).sort()
    .map((name) => readJson(path.join(dir, name)));
}


function arg(args, name, fallback) {
  const index = args.indexOf(name);
  return index < 0 ? fallback : args[index + 1];
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const args = process.argv.slice(2);
  const cardsDir = arg(args, "--cards-dir", "testing");
  const runsDir = arg(args, "--runs-dir", "docs/benchmarks/runs");
  const output = arg(args, "--output", "catalog/model-runtime-catalog.json");
  const check=args.includes("--check");
  const destination = path.resolve(root, output);
  const sourceRevision = arg(args, "--source-revision", check && existsSync(destination) ? readJson(destination).sourceRevision : null);
  try {
    const catalog = buildModelRuntimeCatalog({
      cards: [...loadCards(root, cardsDir), ...args.flatMap((item, index) => item === "--additional-cards-dir" ? loadCards(root, args[index + 1]) : [])],
      artifacts: loadArtifacts(root, runsDir),
      reliability: (existsSync(path.join(root,"catalog/reliability-studies.json"))?readJson(path.join(root,"catalog/reliability-studies.json")).studies:[]).map(file=>projectReliabilityStudy(root,file,loadArtifacts(root,runsDir))),
      sourceRevision,
      evidenceExclusions: loadEvidenceExclusions(root),
    });
    if(check) {
      if(!existsSync(destination)||readFileSync(destination,"utf8")!==JSON.stringify(catalog,null,2)+"\n")throw new Error("Materialized capability catalog is stale; regenerate with the same card selections.");
      process.stdout.write(`Verified ${path.relative(root,destination)} with ${catalog.profiles.length} execution profiles.\n`);
      process.exit(0);
    }
    mkdirSync(path.dirname(destination), { recursive: true });
    writeFileSync(destination, JSON.stringify(catalog, null, 2) + "\n");
    process.stdout.write(`Wrote ${path.relative(root, destination)} with ${catalog.profiles.length} execution profiles.\n`);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}
