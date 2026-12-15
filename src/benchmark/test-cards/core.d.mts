export interface Rule {
  primitive:
    | "exact"
    | "contains"
    | "forbidden"
    | "json-field"
    | "set"
    | "range"
    | "evidence"
    | "length"
    | "match"
    | "tool-call"
    | "terminal-reply"
    | "verified-receipt";
  tool?: string;
  args?: Record<string, string | number | boolean | null>;
  totalMinimum?: number;
  totalMaximum?: number;
  negate?: boolean;
  parser?: "json" | "legacy-object";
  alternatives?: {
    segments: string[];
    wordStart?: boolean;
    wordEnd?: boolean;
  }[];
  turn?: number;
  path?: string[];
  expected?: unknown;
  values?: string[];
  minimum?: number;
  maximum?: number;
  normalize?: "none" | "trim" | "casefold";
  points: number;
  critical?: boolean;
  description: string;
}
export interface TestCard {
  schemaVersion: 1;
  id: string;
  revision: number;
  title: string;
  description: string;
  limitations: string;
  status: "active" | "inactive" | "archived";
  publication: "draft" | "published";
  partition: "reference" | "development" | "held-out" | "diagnostic";
  purposes: ("qualification" | "discovery" | "diagnostic")[];
  categories: string[];
  difficulty: number;
  difficultyRationale: string;
  tags: string[];
  dependencies: { id: string; revision: number }[];
  input:
    | import("../engineering/types").EngineeringScenario
    | {
        kind: "conversation";
        history?: boolean;
        turns: { role: "system" | "user" | "assistant"; content: string }[][];
        sources?: { id: string; content: string }[];
      }
    | {
        kind: "legacy";
        task?:string;
        family:
          | "production"
          | "advanced"
          | "diagnostic"
          | "character"
          | "vision"
          | "reasoning";
        fragments: { target: string; path: string[]; value: unknown }[];
      };
  scoring: {
    id: string;
    revision: string;
    maximum: number;
    aggregation: "all" | "weighted" | "human-review" | "specialized";
    rules: Rule[];
    driver?:
      | "engineering"
      | "production"
      | "advanced"
      | "diagnostic"
      | "character"
      | "vision"
      | "reasoning";
    evidence?: string;
  };
  requirements: {
    contextTokens: number;
    minimumOutputTokens: number;
    maximumOutputTokens?: number;
    tools: string[];
    evidence: string[];
  };
  provenance?: { author?: string; source?: string };
}
export interface TestGauntlet {
  schemaVersion: 1;
  id: string;
  revision: string;
  title: string;
  purpose: string;
  tests: { id: string; revision: number; digest?: string; required: boolean; variants?:string[] }[];
  qualification: {
    minimumRatio: number;
    categories: string[];
    difficulties: number[];
    allowCriticalFailures: false;
  };
}
export interface CardScore {
  score: number;
  maximum: number;
  passed: boolean;
  critical: { description: string }[];
  components: {
    description: string;
    passed: boolean;
    points: number;
    critical: boolean;
  }[];
}
export const schemas: { card: object; gauntlet: object; collection: object };
export function key(value: { id: string; revision: string | number }): string;
export function canonical(value: unknown): string;
export function digest(value: unknown): Promise<string>;
export function validateCard(value: unknown): string[];
export function assertCard(value: unknown): TestCard;
export function validateCollection(value: TestCard[]): string[];
export function resolveGauntlet(
  g: unknown,
  cards: TestCard[],
): Promise<{ card: TestCard; digest: string; required: boolean }[]>;
export function preview(card: TestCard,variant?:string): unknown;
export function scoreAnswer(
  card: TestCard,
  answers: string | string[],
  execution?: readonly {
    calls: readonly { tool: string; args: Record<string, unknown> }[];
    receipts: readonly { tool: string; ok: boolean }[];
    answer?: unknown;
  }[],
): CardScore;

export function assertPublishedIdentity(card: TestCard): Promise<void>;

export function validateGuidance(value:unknown):Promise<string[]>;

export function resolveEngineering(card:TestCard,variant?:string):TestCard;
