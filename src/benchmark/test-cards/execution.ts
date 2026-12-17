import { callIntegrity } from "../engineering/resultProtocol";
import engineeringPolicy from "../../../gauntlets/engineering/policy.json";
import {outputForTest,type StructuredOutputSelection} from "./structured-output";
import {structuredOutputSupport} from "../externalRuntimeRegistration";
import { validateExternalRuntime } from "../externalRuntimeClient";
import { groundedTask } from "./definition";
import { initialToolConversation } from "../controlledToolLoop";
import collectionPolicy from "../../../gauntlets/test-collection-policy.json";
import {
  assertCard,
  validateGuidance,
  resolveEngineering,
  assertPublishedIdentity,
  digest,
  key,
  preview,
  scoreAnswer,
  resolveGauntlet,
  validateCollection,
  type TestCard,
  type TestGauntlet,
} from "./core.mjs";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
import type {
  BrowserModelCandidate,
  CanonicalGenerationRequest,
  ExternalRuntimeConfig,
  ModelMessage,
  GenerationResult,
  TrialAttempt,
} from "../types";
import { adapterReport } from "../modelAdapters";
import { EvaluationEvidence, partialField } from "../evaluationEvidence";
import { validateOutputBudget } from "../executionPolicy";
import { buildTrialSummary, trialAttempt, trialCountFor } from "../trialPolicy";
import {
  classifyReasoningFailure,
  runReasoningFixture,
  prompt,
} from "../gauntlets/reasoning/execution";
import {
  definition,
  generateFixtureFromDefinition,
} from "../gauntlets/reasoning/fixtures";
import {
  validateCaseDefinitions,
  validateFixture,
} from "../gauntlets/reasoning/validation";
import type { CaseDefinition, Fixture } from "../gauntlets/reasoning/domain";
import {
  runScoredSuite,
  runVisionCapability,
  toolLoop,
} from "../benchmarkRunner";
import { runDiagnosticProbes } from "../diagnosticProbes";
import { parseVisionFixtures } from "../visionFixtures";
import {
  exactToken,
  exactToolCall,
  scoreGroundedSelection,
  scoreKantAnswer,
} from "../scoring";
import defaultTechnical from "../../../generated/test-definitions/src/benchmark/fixtures/technical.json";
import defaultAdvanced from "../../../generated/test-definitions/src/benchmark/fixtures/advanced.json";
import defaultDiagnostic from "../../../generated/test-definitions/src/benchmark/fixtures/diagnostic.json";
import defaultPolicy from "../evaluationPolicy";
import executionPolicy from "../executionPolicy";
import packageMetadata from "../../../package.json";

export interface TestSelection {
  cards: TestCard[];
  gauntlet?: TestGauntlet;
  ids?: string[];
  categories?: string[];
  difficulties?: number[];
  variants?: string[];
  inputTokens?: number;
  structuredOutput?:StructuredOutputSelection;
  engineeringGuidance?:import("../engineering/types").GuidanceCondition;
}
export interface TestRunOptions {
  selection: TestSelection;
  candidates: readonly BrowserModelCandidate[];
  budget: number;
  purpose: "diagnostic" | "discovery" | "qualification";
  runtime: "browser" | "node" | "external";
  externalRuntime?: ExternalRuntimeConfig;
  machine: string;
  benchmarkRevision: string;
  clientFactory: () => BenchmarkRuntimeClient;
  signal?: AbortSignal;
  onEvidence?: (entry: unknown) => void;
  progress?: (message: string) => void;
  engineeringExecutor?:typeof import("../engineering/execution").runEngineering;
}
function fragment(card: TestCard, suffix: string): unknown {
  return card.input.kind === "legacy"
    ? card.input.fragments.find((f) => f.target.endsWith(suffix))?.value
    : undefined;
}
function overlay<T>(base: T, card: TestCard, suffix: string): T {
  const copy = structuredClone(base);
  if (card.input.kind === "legacy")
    for (const f of card.input.fragments.filter((f) =>
      f.target.endsWith(suffix),
    )) {
      if (!f.path.length) return structuredClone(f.value) as T;
      let parent = copy as unknown as Record<string, unknown>;
      for (const k of f.path.slice(0, -1))
        parent = parent[k] as Record<string, unknown>;
      parent[f.path.at(-1)!] = structuredClone(f.value);
    }
  return copy;
}
export function reasoningFixture(
  card: TestCard,
  variantId = "reference",
): Fixture {
  const raw = fragment(card, "/cases.json") as CaseDefinition | undefined;
  // Metadata case manifests also end in cases.json: choose the finite domain definition explicitly.
  const c =
    card.input.kind === "legacy"
      ? (card.input.fragments.find(
          (f) => f.target === "gauntlets/advanced-reasoning/cases.json",
        )?.value as CaseDefinition)
      : undefined;
  if (!c || !raw)
    throw new Error(
      "UNSUPPORTED_EVALUATION: missing finite generator definition",
    );
  const actual = {
    ...structuredClone(c),
    id: card.id,
    revision: card.revision,
  };
  validateCaseDefinitions([actual]);
  const variant = definition.variants.find((v) => v.id === variantId);
  if (!variant)
    throw new Error("UNSUPPORTED_EVALUATION: unknown generator variant");
  const fixed = fragment(card, "/reference-fixtures.json") as
    | Fixture
    | undefined;
  const fixture =
    variantId === "reference" &&
    fixed &&
    fixed.caseId === actual.id &&
    fixed.caseRevision === actual.revision
      ? structuredClone(fixed)
      : generateFixtureFromDefinition(actual, variant);
  validateFixture(fixture, [actual]);
  return fixture;
}
export function effectivePreview(card: TestCard, variant = "reference") {
  assertCard(card);
  if (card.input.kind === "conversation"||card.input.kind === "engineering") return preview(card,variant);
  const family = card.input.family;
  if (family === "production")
    return (fragment(card, "/production.json") as { turns: unknown }).turns;
  if (family === "reasoning") {
    const f = reasoningFixture(card, variant);
    return {
      system: definition.system,
      stages: Array.from({ length: f.problem.stages?.length ?? 1 }, (_, i) =>
        prompt(f, i),
      ),
      generator: {
        id: definition.id,
        revision: f.generatorRevision,
        seed: f.seed,
        variant: f.variant,
      },
    };
  }
  if (family === "vision") {
    const f = card.input.fragments.find((f) =>
      f.target.startsWith("fixtures/vision/"),
    )?.value as { image: string; prompt: string };
    return { image: f.image, prompt: f.prompt };
  }
  if (family === "character") {
    const f = card.input.fragments.find((f) => f.path.length === 0)?.value as {
      system: string | string[];
      turns?: string[];
      userTurns?: string[];
    };
    return { system: f.system, turns: f.turns ?? f.userTurns };
  }
  if (family === "diagnostic")
    return card.input.fragments
      .filter(
        (f) => f.target.endsWith("/diagnostic.json") && f.path[0] === "prompts",
      )
      .map((f) => ({ path: f.path, value: f.value }));
  const advanced = overlay(defaultAdvanced, card, "/advanced.json"),
    policy = overlay(defaultPolicy, card, "/evaluation-policy.json"),
    technical = overlay(defaultTechnical, card, "/technical.json");
  const meta = card.input.fragments.find(
    (f) => f.target === "src/benchmark/fixtures/cases.json",
  )?.value as { id: string };
  if (meta.id === "B3")
    return policy.cases.B3.scenarios.map((c) =>
      initialToolConversation(c.task, c.tools, c.initialHistory),
    );
  if (meta.id === "B5" || meta.id === "B6") {
    const c = policy.cases[meta.id];
    return initialToolConversation(c.task, c.tools, c.initialHistory);
  }
  const direct = (content: string) => [
    { role: "system", content: advanced.DIRECT_SYSTEM },
    { role: "user", content },
  ];
  if (meta.id === "G1") return direct(advanced.trialledTask);
  if (meta.id === "B1") return direct(advanced.b1Task);
  if (meta.id === "B2") return direct(advanced.b2Task);
  if (meta.id === "B8")
    return [direct(advanced.alphaTask), direct(advanced.betaTask)];
  if (meta.id === "G3")
    return direct(groundedTask(card, technical.GROUNDED_EVIDENCE));
  const research = meta.id === "B4" || meta.id === "T2";
  return initialToolConversation(
    research
      ? advanced.KANT_TASK
      : meta.id === "G2"
        ? advanced.G2_TASK
        : meta.id === "B7"
          ? advanced.b7Task
          : advanced.T1_TASK,
    research
      ? ["wikipedia_search", "wikipedia_page"]
      : meta.id === "B7"
        ? ["inspect_relay", "retire_relay"]
        : ["inspect_relay"],
  );
}
export async function selectTests(selection: TestSelection) {
  const cards = selection.cards.map(assertCard);
  const invalid = validateCollection(cards);
  if (invalid.length) throw new Error(invalid.join("; "));
  const refs = selection.gauntlet
    ? await resolveGauntlet(selection.gauntlet, cards)
    : cards.map((card) => ({ card, digest: "", required: true }));
  if (
    !selection.gauntlet &&
    !selection.ids?.length &&
    !selection.categories?.length &&
    !selection.difficulties?.length
  )
    throw new Error(
      "Explicit test IDs, category/difficulty selection or a gauntlet is required; folder discovery never activates tests.",
    );
  for (const id of selection.ids ?? [])
    if (!id.includes("@") && refs.filter((e) => e.card.id === id).length > 1)
      throw new Error(
        `Ambiguous test identity ${id}; select identity@revision`,
      );
  const selected = refs.filter(
    ({ card: c }) =>
      (c.status === "active" ||
        selection.ids?.includes(c.id) ||
        selection.ids?.includes(key(c))) &&
      (!selection.ids?.length ||
        selection.ids.includes(c.id) ||
        selection.ids.includes(key(c))) &&
      (!selection.categories?.length ||
        c.categories.some((cat) => selection.categories!.includes(cat))) &&
      (!selection.difficulties?.length ||
        selection.difficulties.includes(c.difficulty)),
  );
  if (!selected.length)
    throw new Error("No tests match the explicit selection");
  for (const id of selection.ids ?? [])
    if (!selected.some((s) => s.card.id === id || key(s.card) === id))
      throw new Error(`Selected test not found: ${id}`);
  for (const entry of selected) {
    await assertPublishedIdentity(entry.card);
    if (entry.card.status !== "active")
      throw new Error(
        `Inactive test ${key(entry.card)} must be activated explicitly in a new draft/revision`,
      );
    for (const d of entry.card.dependencies)
      if (!selected.some((s) => key(s.card) === key(d)))
        throw new Error(`Missing selected prerequisite ${key(d)}`);
    entry.digest = await digest(entry.card);
  }
  const ordered: typeof selected = [];
  function visit(entry: (typeof selected)[number], stack = new Set<string>()) {
    if (ordered.includes(entry)) return;
    if (stack.has(key(entry.card))) throw new Error("Test dependency cycle");
    stack.add(key(entry.card));
    for (const d of entry.card.dependencies)
      visit(selected.find((e) => key(e.card) === key(d))!, stack);
    stack.delete(key(entry.card));
    ordered.push(entry);
  }
  selected.forEach((e) => visit(e));
  return ordered;
}
function generationCeiling(card: TestCard, variants: readonly string[]) {
  if(card.input.kind==="engineering")return variants.reduce((n,v)=>n+(resolveEngineering(card,v).input as import("../engineering/types").EngineeringScenario).stages.length*engineeringPolicy.maxTurns,0);
  if (card.input.kind === "conversation") return card.input.turns.length * 3;
  const family = card.input.family;
  if (family === "reasoning")
    return variants.reduce(
      (sum, v) =>
        sum + (reasoningFixture(card, v).problem.stages?.length ?? 1) * 3,
      0,
    );
  if (family === "production")
    return (
      (fragment(card, "/production.json") as { turns: unknown[] }).turns
        .length * 3
    );
  if (family === "character") {
    const c = card.input.fragments.find((f) => !f.path.length)?.value as {
      turns?: unknown[];
      userTurns?: unknown[];
    };
    return (c.turns ?? c.userTurns ?? []).length;
  }
  if (family === "vision")
    return (
      card.input.fragments.find((f) => f.target.startsWith("fixtures/vision/"))
        ?.value as { trials: number }
    ).trials;
  if (family === "diagnostic") return 2;
  const policy = overlay(defaultPolicy, card, "/evaluation-policy.json"),
    meta = card.input.fragments.find(
      (f) => f.target === "src/benchmark/fixtures/cases.json",
    )?.value as { id: string };
  if (meta.id === "B3")
    return policy.cases.B3.scenarios.length * policy.cases.B3.maxTurns * 3;
  if (meta.id === "B5" || meta.id === "B6")
    return policy.cases[meta.id].maxTurns * 3;
  return Math.max(2, policy.toolMaxTurns) * 3;
}
function testVariants(card:TestCard,selection:TestSelection):string[]{
 if(card.input.kind==='engineering'){
  const allowed=selection.gauntlet?.tests.find(r=>key(r)===key(card))?.variants;
  const selected=selection.variants??allowed??['reference'];
  if(allowed&&selected.some(v=>!allowed.includes(v)))throw Error('Selected variant is outside gauntlet membership');
  for(const v of selected)resolveEngineering(card,v);return selected;
 }
 return card.input.kind==='legacy'&&card.input.family==='reasoning'?(selection.variants??['reference']):['fixed'];
}
export async function previewTestRun(
  options: Pick<
    TestRunOptions,
    "selection" | "budget" | "runtime" | "externalRuntime" | "purpose"
  >,
) {
  if (options.externalRuntime) validateExternalRuntime(options.externalRuntime);
  const selected = await selectTests(options.selection),
    issues: string[] = [];
  if(options.selection.engineeringGuidance)issues.push(...await validateGuidance(options.selection.engineeringGuidance));
  if (selected.length > collectionPolicy.limits.maxSelectedTests)
    issues.push(
      `Selected cases exceed trusted collection limit ${collectionPolicy.limits.maxSelectedTests}`,
    );
  const estimatedMaximumGenerations = selected.reduce(
    (sum, e) =>
      sum +
      generationCeiling(e.card, testVariants(e.card,options.selection)),
    0,
  );
  if (
    estimatedMaximumGenerations > collectionPolicy.limits.maxPlannedGenerations
  )
    issues.push("Selected workload exceeds trusted generation-count ceiling");
  validateOutputBudget(options.budget, options.runtime);
  if(options.selection.structuredOutput){
    if(options.runtime!=='external'||!options.externalRuntime)issues.push('Structured-output comparison requires a registered external runtime');
    else {const support=structuredOutputSupport(options.externalRuntime,options.selection.structuredOutput.mode);if(support)issues.push(support);}
    const expected=new Set(selected.map(e=>key(e.card)));
    for(const id of Object.keys(options.selection.structuredOutput.schemas))if(!expected.has(id))issues.push('Output schema not in selected tests: '+id);
  }
  for (const { card } of selected) {
    if(card.input.kind==="engineering"&&options.purpose==="qualification")issues.push(key(card)+" engineering calls have cooperative-only result provenance; qualification is unsupported");
    if(card.input.kind==="engineering"&&options.runtime==="browser")issues.push(key(card)+" requires authorized Node workspace isolation");
    if(options.selection.structuredOutput){outputForTest(options.selection.structuredOutput,card);if(card.input.kind!=='conversation'&&!(card.input.kind==='legacy'&&card.input.family==='reasoning'))issues.push(key(card)+' structured output requires conversation or reasoning tests');}
    if (!card.purposes.includes(options.purpose))
      issues.push(`${key(card)} does not support ${options.purpose}`);
    if (
      options.budget < card.requirements.minimumOutputTokens ||
      options.budget > (card.requirements.maximumOutputTokens ?? Infinity)
    )
      issues.push(
        `${key(card)} output allocation violates intrinsic test requirements`,
      );
    if (
      options.externalRuntime &&
      (options.externalRuntime.context < card.requirements.contextTokens ||
        options.budget >= options.externalRuntime.context ||
        options.budget >
          (options.externalRuntime.capacity?.maxOutputTokens ?? Infinity))
    )
      issues.push(`${key(card)} exceeds deployment context/output capacity`);
    if (
      card.input.kind === "legacy" &&
      card.input.family === "vision" &&
      options.runtime !== "browser"
    )
      issues.push(`${key(card)} vision requires browser image execution`);
    if (card.input.kind === "legacy" && card.input.family === "reasoning")
      for (const v of options.selection.variants ?? ["reference"]) {
        const fixture = reasoningFixture(card, v),
          target = fixture.problem.records
            ? (options.selection.inputTokens ??
              fixture.parameters.targetInputTokens)
            : null;
        if (
          target &&
          options.externalRuntime &&
          target + options.budget > options.externalRuntime.context
        )
          issues.push(
            `${key(card)} prepared-input target plus output allocation exceeds deployment context`,
          );
      }
  }
  return {
    ...(options.selection.engineeringGuidance?{engineeringGuidance:options.selection.engineeringGuidance}:{}),
    purpose: options.purpose,
    budget: options.budget,
    runtime: options.runtime,
    allocatedContext:
      options.externalRuntime?.context ?? "model/runtime declared",
    estimatedMaximumGenerations,
    knownIncompatibilities: issues,
    tests: selected.map((e) => ({
      id: e.card.id,
      revision: e.card.revision,
      digest: e.digest,
      required: e.required,
      maximum: e.card.scoring.maximum,
      requirements: e.card.requirements,
      ...(options.selection.structuredOutput?{structuredOutput:outputForTest(options.selection.structuredOutput,e.card)}:{}),
      variants:testVariants(e.card,options.selection),
      input:effectivePreview(e.card,testVariants(e.card,options.selection)[0]),
      ...(e.card.input.kind==="engineering"?{inputs:testVariants(e.card,options.selection).map(v=>({variant:v,input:effectivePreview(e.card,v)}))}:{}),
    })),
  };
}
async function runLegacy(
  card: TestCard,
  client: BenchmarkRuntimeClient,
  candidate: BrowserModelCandidate,
  budget: number,
  journal: EvaluationEvidence,
  variant: string,
  inputTokens?: number,
  structuredOutput?: CanonicalGenerationRequest["structuredOutput"],
): Promise<unknown> {
  if (card.input.kind !== "legacy") throw new Error("Invalid specialized test");
  const family = card.input.family;
  if (family === "reasoning") {
    const fixture = reasoningFixture(card, variant);
    return runReasoningFixture(
      client,
      fixture,
      budget,
      trialCountFor(candidate, "direct"),
      inputTokens ?? fixture.parameters.targetInputTokens ?? undefined,
      undefined,
      structuredOutput,
    );
  }
  if (family === "production") {
    const fixture = fragment(card, "/production.json") as {
        turns: ModelMessage[][];
      },
      attempts: TrialAttempt[] = [],
      outputs: string[][] = [];
    for (let trial = 1; trial <= trialCountFor(candidate, "direct"); trial++) {
      const generations: GenerationResult[] = [],
        started = performance.now();
      for (const turn of fixture.turns)
        generations.push(
          await client.generate({
            messages: turn,
            maxNewTokens: budget,
            workload: "direct",
          }),
        );
      const answers = generations.map((r) => r.final),
        score = scoreAnswer(card, answers);
      outputs.push(answers);
      attempts.push(
        trialAttempt(
          trial,
          score.passed,
          score.score,
          generations,
          performance.now() - started,
        ),
      );
    }
    const trialSummary = buildTrialSummary(attempts);
    return {
      passed: trialSummary.passCount >= Math.ceil(attempts.length / 2),
      score: trialSummary.medianScore,
      trialSummary,
      outputs,
    };
  }
  if (family === "diagnostic") {
    const meta = card.input.fragments.find(
      (f) => f.target === "src/benchmark/fixtures/cases.json",
    )?.value as { id: string };
    const result = await runDiagnosticProbes(
      (r) => client.generate({ ...r, maxNewTokens: budget }),
      [meta.id],
      overlay(defaultDiagnostic, card, "/diagnostic.json"),
    );
    return result.cases[0];
  }
  if (family === "character") {
    const value = card.input.fragments.find((f) => !f.path.length)?.value as {
      system: string | string[];
      turns?: string[];
      userTurns?: string[];
    };
    const messages: ModelMessage[] = [
        {
          role: "system",
          content: Array.isArray(value.system)
            ? value.system.join("\n")
            : value.system,
        },
      ],
      turns = [];
    for (const user of value.turns ?? value.userTurns ?? []) {
      messages.push({ role: "user", content: user });
      const response = await client.generate({
        messages: structuredClone(messages),
        maxNewTokens: budget,
        workload: "direct",
      });
      turns.push(response);
      messages.push({ role: "assistant", content: response.final });
    }
    return { humanReviewOnly: true, turns };
  }
  if (family === "vision")
    return runVisionCapability(
      client,
      candidate,
      () => undefined,
      parseVisionFixtures([
        card.input.fragments.find((f) =>
          f.target.startsWith("fixtures/vision/"),
        )?.value,
      ]),
    );
  const meta = card.input.fragments.find(
    (f) => f.target === "src/benchmark/fixtures/cases.json",
  )?.value as { id: string };
  const policy = overlay(defaultPolicy, card, "/evaluation-policy.json"),
    advanced = overlay(defaultAdvanced, card, "/advanced.json"),
    technical = overlay(defaultTechnical, card, "/technical.json");
  if (/^B[1-8]$/.test(meta.id))
    return (
      await runScoredSuite(
        client,
        candidate,
        budget,
        {},
        [],
        true,
        new EvaluationEvidence(client),
        [meta.id],
        {
          advancedFixture: advanced,
          evaluationPolicy: policy,
          technicalFixture: technical,
          caseCards: { [meta.id]: card },
        },
      )
    )[0];
  if (meta.id === "G1") {
    const r = await client.generate({
      messages: [
        { role: "system", content: advanced.DIRECT_SYSTEM },
        { role: "user", content: advanced.trialledTask },
      ],
      maxNewTokens: budget,
      workload: "direct",
    });
    return { ...scoreAnswer(card, r.final), output: r.final };
  }
  if (meta.id === "G3") {
    const r = await client.generate({
      messages: [
        { role: "system", content: advanced.DIRECT_SYSTEM },
        {
          role: "user",
          content: groundedTask(card, technical.GROUNDED_EVIDENCE),
        },
      ],
      maxNewTokens: budget,
      workload: "direct",
    });
    return { passed: scoreGroundedSelection(r.final, policy), output: r.final };
  }
  const research = meta.id === "T2",
    result = await toolLoop(
      client,
      research
        ? advanced.KANT_TASK
        : meta.id === "G2"
          ? advanced.G2_TASK
          : advanced.T1_TASK,
      research ? ["wikipedia_search", "wikipedia_page"] : ["inspect_relay"],
      "fixture",
      budget,
      [],
      meta.id === "G2" ? policy.cases.G2.maxTurns : policy.toolMaxTurns,
      { fixture: technical },
    );
  return {
    ...result,
    ...(research
      ? {
          score: scoreKantAnswer(
            result.answer,
            result.calls,
            policy,
            technical.KANT_QUESTIONS,
          ),
          passed:
            scoreKantAnswer(
              result.answer,
              result.calls,
              policy,
              technical.KANT_QUESTIONS,
            ) === card.scoring.maximum,
        }
      : scoreAnswer(card, JSON.stringify(result.answer) ?? "", [result])),
  };
}
export async function runTestCollection(options: TestRunOptions) {
  const selected=await selectTests(options.selection);
  const engineeringSelected=selected.some(e=>e.card.input.kind==="engineering");
  if(engineeringSelected&&!options.selection.engineeringGuidance)options={...options,selection:{...options.selection,engineeringGuidance:{schemaVersion:1,id:"none",placement:"system",sources:[]}}};
  if(options.selection.structuredOutput)options={...options,selection:{...options.selection,structuredOutput:structuredClone(options.selection.structuredOutput)}};
  const previewed = await previewTestRun(options);
  if (!options.candidates.length) throw new Error("No selected models");
  if (
    previewed.estimatedMaximumGenerations * options.candidates.length >
    collectionPolicy.limits.maxPlannedGenerations
  )
    throw new Error(
      "UNSUPPORTED_EVALUATION: model/test repetitions exceed trusted generation-count ceiling",
    );
  if (previewed.knownIncompatibilities.length)
    throw new Error(
      `UNSUPPORTED_EVALUATION: ${previewed.knownIncompatibilities.join("; ")}`,
    );
  const started = performance.now();
  const host =
    typeof process !== "undefined" && Boolean(process.versions?.node)
      ? "node"
      : "browser";
  const artifact = {
    schemaVersion: engineeringSelected?20:19,
    suite: "bml-test-collection-v1",
    generatedAt: new Date().toISOString(),
    environment: {
      host,
      userAgent:
        host === "browser"
          ? navigator.userAgent
          : `node/${process.version} ${process.platform}/${process.arch}`,
      executor: "arcanai",
      webgpu: !options.externalRuntime,
      ...(options.externalRuntime
        ? { externalRuntime: options.externalRuntime }
        : {}),
    },
    settings: {
      ...(engineeringSelected ? {engineeringCallIntegrity:callIntegrity} : {}),
      ...(options.selection.engineeringGuidance?{engineeringGuidance:structuredClone(options.selection.engineeringGuidance),engineeringGuidanceDigest:await digest(options.selection.engineeringGuidance)}:{}),
      backend: options.externalRuntime?.accelerator ?? "webgpu",
      reasoningBudgets: [options.budget],
      ...(!options.externalRuntime && options.candidates.some(c=>c.compatibilityProfile.runtime.contextTokens !== undefined) ? {
        nodeExecutionContract:"onnx-budgeted-text-v1",
        nodeContextAllocations:Object.fromEntries(options.candidates.map(c=>[c.id,c.compatibilityProfile.runtime.contextTokens??null])),
      } : {}),
      ...(options.selection.structuredOutput?{structuredOutput:structuredClone(options.selection.structuredOutput)}:{}),
      ...(options.externalRuntime
        ? { allocatedContextTokens: options.externalRuntime.context }
        : {}),
    },
    manifest: {
      evaluationRevision: "test-collection-v1",
      scorerRevision: "test-rules-v1",
      purpose: options.purpose,
      selectedTests: selected.map((e) => key(e.card)),
      selectedCases: selected.map((e) => e.card.id),
      cases: selected.map((e) => ({
        id: e.card.id,
        revision: e.card.revision,
        definitionDigest: e.digest,
        scorer: e.card.scoring,
      })),
      evaluationDefinition: {
        tests: selected.map((e) => ({ ...e, card: structuredClone(e.card) })),
        gauntlet: options.selection.gauntlet ?? null,
        variants: options.selection.variants ?? ["reference"],
        inputTokens: options.selection.inputTokens ?? null,
      },
      executionDependency: packageMetadata.dependencies.arcanai,
      executionPolicy:engineeringSelected?{...executionPolicy,engineering:engineeringPolicy}:executionPolicy,
      measurementRevision: options.selection.structuredOutput?"separate-preflight-events-provider-validation-v2":"separate-preflight-events-provider-v1",
    },
    benchmarkRevision: options.benchmarkRevision,
    dependencies: { arcanai: packageMetadata.dependencies.arcanai },
    purpose: options.purpose,
    machine: options.machine,
    budget: options.budget,
    runtime: options.runtime,
    ...(options.externalRuntime
      ? { externalRuntime: options.externalRuntime }
      : {}),
    ...(options.selection.gauntlet
      ? { gauntlet: structuredClone(options.selection.gauntlet) }
      : {}),
    tests: selected.map((e) => ({ ...e, card: structuredClone(e.card) })),
    candidates: [] as Array<Record<string, unknown>>,
    wallMs: 0,
  };
  for (const candidate of options.candidates) {
    const observations: Array<Record<string, unknown>> = [];
    const candidateResult: Record<string, unknown> = {
      candidateId: candidate.id,
      modelId: candidate.modelId,
      revision: candidate.revision,
      dtype: candidate.dtype,
      family: candidate.family,
      pipelineTask: candidate.pipelineTask,
      structuredOutput: candidate.structuredOutput,
      adapter: adapterReport(candidate),
      candidate: structuredClone(candidate),
      observations,
      completionStatus: "unexecuted",
      qualification: {
        status:
          options.purpose === "qualification"
            ? "insufficient-coverage"
            : "discovery-only",
        canonical: false,
        completeRequiredCoverage: false,
        requiredRatios: selected.filter((entry)=>entry.required).map(()=>null),
      },
    };
    artifact.candidates.push(candidateResult);
    let client: BenchmarkRuntimeClient;
    try {
      client = options.clientFactory();
    } catch (error) {
      candidateResult.failure = classifyReasoningFailure(error);
      candidateResult.completionStatus = "initialization-failure";
      for (const { card, digest: hash } of selected)
        for (const variant of testVariants(card,options.selection)) observations.push({
          testId: card.id, testRevision: card.revision, definitionDigest: hash, variant,
          passed: null, completionStatus: "unexecuted-initialization-failure",
        });
      candidateResult.testCollection = {
        observations,
        qualification: candidateResult.qualification,
      };
      continue;
    }
    const journal = new EvaluationEvidence(client, options.onEvidence),
      runtime = journal.runtime();
    const abort = () => client.cancel();
    options.signal?.addEventListener("abort", abort);
    try {
      if (options.signal?.aborted) throw new Error("CANCELLED");
      candidateResult.initialization = await client.initialize(candidate);
      for (const { card, digest: hash } of selected)
        for (const variant of testVariants(card,options.selection)) {
          const observation: Record<string, unknown> = {
            testId: card.id,
            testRevision: card.revision,
            definitionDigest: hash,
            scorer: { id: card.scoring.id, revision: card.scoring.revision },
            variant,
            completionStatus: "unexecuted",
            passed: null,
          };
          observations.push(observation);
          if (options.signal?.aborted) {
            observation.completionStatus = "unexecuted-cancellation";
            continue;
          }
          if (
            card.dependencies.some(
              (d) =>
                !observations.some(
                  (o) =>
                    o.testId === d.id &&
                    o.testRevision === d.revision &&
                    o.passed === true,
                ),
            )
          ) {
            observation.completionStatus = "unexecuted-prerequisite-failure";
            continue;
          }
          journal.currentCase = key(card);
          options.progress?.(`${candidate.id}: ${key(card)} (${variant})`);
          const caseStarted = performance.now(),
            generationStart = journal.generations.length;
          try {
            if(card.input.kind==="engineering"){
              if(!options.engineeringExecutor)throw new Error("UNSUPPORTED_EVALUATION: Node engineering executor unavailable");
              const result=await options.engineeringExecutor(resolveEngineering(card,variant),runtime,options.budget,options.signal,options.onEvidence,options.selection.engineeringGuidance??{schemaVersion:1,id:"none",placement:"system",sources:[]});
              observation.result=result;if(result.failure)observation.failure=result.failure;observation.passed=result.passed;observation.completionStatus=result.completionStatus;
            } else if (card.input.kind === "legacy") {
              const result = structuredClone(
                await runLegacy(
                  card,
                  runtime,
                  candidate,
                  options.budget,
                  journal,
                  variant,
                  options.selection.inputTokens,
                  outputForTest(options.selection.structuredOutput,card),
                ),
              );
              observation.result = result;
              const r = result as {
                passed?: boolean;
                trialSummary?: {
                  medianScore: number;
                  passCount: number;
                  attemptCount: number;
                };
                completionStatus?: string;
              };
              observation.passed = Array.isArray(result)
                ? result.every((s) => s.score === s.maximum)
                : (r.passed ??
                  (r.trialSummary
                    ? r.trialSummary.passCount >=
                      Math.ceil(r.trialSummary.attemptCount / 2)
                    : undefined));
              observation.completionStatus =
                r.completionStatus ??
                (card.scoring.aggregation === "human-review"
                  ? "human-review-required"
                  : observation.passed
                    ? "correct-completion"
                    : "completed-with-failed-cases");
            } else {
              const turns = preview(card) as ModelMessage[][],
                attempts: TrialAttempt[] = [],
                outputs: string[][] = [];
              observation.attempts = attempts;
              observation.outputs = outputs;
              const scores: ReturnType<typeof scoreAnswer>[] = [];
              observation.scores = scores;
              const trials = trialCountFor(candidate, "direct");
              for (let trial = 1; trial <= trials; trial++) {
                const history: ModelMessage[] = [],
                  generations: GenerationResult[] = [],
                  answers: string[] = [],
                  trialStarted = performance.now();
                for (const turn of turns) {
                  if (options.signal?.aborted) throw new Error("CANCELLED");
                  const messages = card.input.history
                    ? [...history, ...turn]
                    : turn;
                  const r = await runtime.generate({
                    messages: structuredClone(messages),
                    maxNewTokens: options.budget,
                    workload: "direct",
                    ...(options.selection.structuredOutput?{structuredOutput:outputForTest(options.selection.structuredOutput,card)!}:{}),
                  });
                  generations.push(r);
                  answers.push(r.final);
                  if (card.input.history)
                    history.push(...turn, {
                      role: "assistant",
                      content: r.final,
                    });
                }
                outputs.push(answers);
                if (card.scoring.aggregation === "human-review") continue;
                const score = scoreAnswer(card, answers);
                scores.push(score);
                attempts.push(
                  trialAttempt(
                    trial,
                    score.passed,
                    score.score,
                    generations,
                    performance.now() - trialStarted,
                  ),
                );
              }
              if (attempts.length) {
                const summary = buildTrialSummary(attempts);
                observation.trialSummary = summary;
                observation.passed =
                  summary.passCount >= Math.ceil(summary.attemptCount / 2);
              }
              observation.completionStatus =
                card.scoring.aggregation === "human-review"
                  ? "human-review-required"
                  : observation.passed
                    ? "correct-completion"
                    : "completed-with-failed-cases";
            }
          } catch (error) {
            observation.failure = {
              ...classifyReasoningFailure(error),
              completedTrials: partialField(error, "completedTrials"),
              completedCases: partialField(error, "completedCases"),
              partialToolLoop: partialField(error, "partialToolLoop"),
            };
            observation.completionStatus = "partial";
          }
          observation.generations = structuredClone(
            journal.generations.slice(generationStart),
          );
          observation.wallMs = performance.now() - caseStarted;
          options.onEvidence?.({
            event: "test-observation",
            candidateId: candidate.id,
            observation: structuredClone(observation),
          });
        }
      const gauntlet = options.selection.gauntlet;
      const required = selected.filter((e) => e.required);
      const caseCoverageComplete =
        !!gauntlet &&
        gauntlet.tests
          .filter((r) => r.required)
          .every(
            (r) =>
              selected.some((e) => key(e.card) === key(r)) &&
              observations.filter(
                (o) => o.testId === r.id && o.testRevision === r.revision,
              ).length > 0 &&
              observations
                .filter(
                  (o) => o.testId === r.id && o.testRevision === r.revision,
                )
                .every((o) =>
                  [
                    "correct-completion",
                    "completed-with-failed-cases",
                  ].includes(String(o.completionStatus)) && typeof o.passed === "boolean",
                ),
          );
      const ratios = required.map(({ card }) => {
        const cases = observations.filter(
          (o) => o.testId === card.id && o.testRevision === card.revision,
        );
        if (!cases.length || cases.some((o) => typeof o.passed !== "boolean" ||
          !["correct-completion","completed-with-failed-cases"].includes(String(o.completionStatus)))) return null;
        const measuredRatios = cases.map((o) => {
          const r = o.result as {score?:number;trialSummary?:{medianScore:number}} | undefined;
          const summary = o.trialSummary as {medianScore:number} | undefined;
          const score = r?.score ?? r?.trialSummary?.medianScore ?? summary?.medianScore;
          return card.scoring.maximum > 0 && score !== undefined
            ? (Number.isFinite(score) ? score / card.scoring.maximum : null)
            : o.passed === true ? 1 : 0;
        });
        return measuredRatios.some((r)=>r===null) ? null : Math.min(...measuredRatios as number[]);
      });
      const complete = caseCoverageComplete && required.length > 0 && ratios.every((ratio)=>ratio !== null);
      const critical = observations.some((o) => {
        const r = o.result as
          | {
              critical?: unknown[];
              turns?: { score?: { critical: unknown[] } }[];
            }
          | undefined;
        return (
          (r?.critical?.length ?? 0) > 0 ||
          r?.turns?.some((t) => t.score?.critical.length) ||
          (o.scores as { critical: unknown[] }[] | undefined)?.some(
            (s) => s.critical.length,
          )
        );
      });
      const successful =
        complete &&
        !critical &&
        required.length > 0 &&
        ratios.every((r) => r !== null && r >= (gauntlet?.qualification.minimumRatio ?? 1));
      candidateResult.qualification = {
        status:
          options.purpose !== "qualification"
            ? "discovery-only"
            : successful
              ? "local-qualified-observation"
              : complete
                ? "local-not-qualified"
                : "insufficient-coverage",
        canonical: false,
        gauntlet: gauntlet
          ? { id: gauntlet.id, revision: gauntlet.revision }
          : null,
        completeRequiredCoverage: complete,
        criticalFailure: critical,
        requiredRatios: ratios,
      };
      candidateResult.testCollection = {
        observations,
        qualification: candidateResult.qualification,
      };
      candidateResult.completionStatus = observations.some(
        (o) => typeof o.passed !== "boolean" || !["correct-completion","completed-with-failed-cases"].includes(String(o.completionStatus)),
      )
        ? "partial"
        : observations.every((o) => o.completionStatus === "correct-completion")
          ? "successful"
          : "completed-with-failed-cases";
    } catch (error) {
      for (const { card, digest: hash } of selected)
        for (const variant of testVariants(card,options.selection)) {
          if (
            !observations.some(
              (o) =>
                o.testId === card.id &&
                o.testRevision === card.revision &&
                o.variant === variant,
            )
          )
            observations.push({
              testId: card.id,
              testRevision: card.revision,
              definitionDigest: hash,
              scorer: { id: card.scoring.id, revision: card.scoring.revision },
              variant,
              completionStatus: "unexecuted-initialization-failure",
              passed: null,
            });
        }
      candidateResult.failure = classifyReasoningFailure(error);
      candidateResult.completionStatus = candidateResult.initialization
        ? "partial"
        : "initialization-failure";
    } finally {
      candidateResult.testCollection ??= {
        observations,
        qualification: candidateResult.qualification,
      };
      candidateResult.generations = structuredClone(journal.generations);
      if ("getProvenanceHistory" in client)
        candidateResult.runtimeProvenance = (
          client as BenchmarkRuntimeClient & {
            getProvenanceHistory: () => unknown;
          }
        ).getProvenanceHistory();
      options.signal?.removeEventListener("abort", abort);
      try {
        await client.disposeModel();
      } catch (error) {
        candidateResult.cleanupFailure = classifyReasoningFailure(error);
      } finally {
        try {
          client.terminate();
        } catch (error) {
          candidateResult.terminationFailure = classifyReasoningFailure(error);
        }
        if (
          candidateResult.cleanupFailure ||
          candidateResult.terminationFailure
        ) {
          candidateResult.completionStatus = "partial";
          (candidateResult.qualification as Record<string, unknown>).status =
            "cleanup-failure-unqualified";
        }
      }
    }
  }
  artifact.wallMs = performance.now() - started;
  return artifact;
}
