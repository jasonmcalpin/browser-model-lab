/** Finite domain structures. Scenario content and policy live in gauntlet data. */
export type Literal = { atom: string; value: boolean };
export type Premise = {
  id: string;
  fact?: Literal;
  when?: Literal[];
  then?: Literal;
  exactlyOne?: string[];
};
export interface LogicProblem {
  atoms: string[];
  premises: Premise[];
  queries: { id: string; atom: string }[];
}
export interface Task {
  id: string;
  duration: number;
  release: number;
  deadline: number;
  resources: string[];
  after: string[];
}
export interface Assignment {
  task: string;
  start: number;
  resource: string;
}
export interface ScheduleProblem {
  tasks: Task[];
  resources: string[];
  capacity: number;
  horizon: number;
  locked?: string[];
}
export interface KnowledgeRecord {
  id: string;
  concept: string;
  revision: number;
  claims: string[];
  sources: string[];
  relations: string[];
}
export interface KnowledgeProblem {
  derivations?: {
    id: string;
    requires: string[];
    concept: string;
    proposedRecord: string;
    claim: string;
    relation: string;
  }[];
  records: KnowledgeRecord[];
  incoming: {
    id: string;
    concept: string;
    proposedRecord: string;
    claims: string[];
    relations: string[];
  }[];
}
export interface Source {
  id: string;
  question: string;
  issuer: string;
  revision: number;
  authority: number;
  kind: "observation" | "interpretation";
  value: string;
}
export interface EpistemicProblem {
  questions: { id: string; request: string }[];
  sources: Source[];
}
export interface PlanProblem {
  tasks: { id: string; after: string[]; available: boolean }[];
  destination: string;
  capacity: number;
  exclusive: string[][];
}
export interface SystemProblem {
  invariants: {
    id: string;
    kind: "owner" | "interface" | "recovery" | "capacity";
    component?: string;
    expected?: string;
    provider?: string;
    consumer?: string;
    resource?: string;
    maximum?: number;
  }[];
  designs: {
    id: string;
    owners: Record<string, string>;
    interfaces: Record<string, string>;
    recovery: string[];
    resources: Record<string, number>;
  }[];
}
export interface RecordProblem {
  anchor: string;
  records: {
    id: string;
    key: string;
    revision: number;
    payload: string;
    from: string;
    to: string;
    cost: number;
    enabled: boolean;
  }[];
  origin: string;
  destination: string;
  allowance: number;
}
export interface Problem {
  logic?: LogicProblem;
  schedule?: ScheduleProblem;
  knowledge?: KnowledgeProblem;
  epistemic?: EpistemicProblem;
  plan?: PlanProblem;
  systems?: SystemProblem;
  records?: RecordProblem;
  initialAssignments?: Assignment[];
  stages?: ScheduleProblem[];
  transitions?: {
    fromStage: number;
    toStage: number;
    kind: string;
    changedTasks: string[];
    preservedAssignments: string[];
  }[];
}
export interface CaseDefinition {
  id: string;
  revision: number;
  category: string;
  difficulty: number;
  validator: string;
  dependencies: string[];
  criticalFailures: string[];
  minimumOutputTokens: number;
  requiredContextTokens: number;
  permittedTools: string[];
  parameters: {
    width: number;
    depth: number;
    changes: number;
    hypotheses: number;
    distractorRecords: number;
    intentionallyImpossible: boolean;
    impossibleVariants: string[];
    underdetermined: boolean;
    targetInputTokens: number | null;
  };
  requiredEvidence: string[];
  inputConditions: object;
  outputConstraints: object;
}
export interface Fixture {
  id: string;
  caseId: string;
  caseRevision: number;
  category: string;
  difficulty: number;
  validator: string;
  criticalFailures: string[];
  generatorRevision: string;
  seed: number;
  variant: string;
  partition: string;
  parameters: CaseDefinition["parameters"];
  problem: Problem;
  materialization?: { distractorRecords: number };
  characteristics: Record<string, number>;
}
export interface Component {
  id: string;
  earned: number;
  maximum: number;
  failures: string[];
}
export interface ReasoningScore {
  score: number;
  maximum: number;
  passed: boolean;
  classification: string;
  components: Component[];
  critical: string[];
  answerFormat?: ReasoningAnswerFormat;
}
export interface ReasoningAnswerFormat {
  selection: 'bare-object'|'single-fenced-object'|'single-embedded-object'|'unavailable';
  strictJson: boolean;
  wrapperComplete?: boolean;
  rejection?: string;
}
export type Answer = Record<string, unknown>;
export function isObject(value: unknown): value is Answer {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
export function strings(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((x) => typeof x === "string") &&
    new Set(value).size === value.length
  );
}
export function equalSet(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}
