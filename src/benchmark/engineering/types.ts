export interface EngineeringCheck {
  id: string;
  dimension: "functional" | "architectural" | "execution";
  primitive:
    | "call"
    | "file"
    | "absent"
    | "contains"
    | "forbidden"
    | "human-review"
    | "unchanged-executable";
  file?: string;
  export?: string;
  args?: unknown[];
  expected?: unknown;
  error?: boolean;
  text?: string;
  overlay?: Record<string, string>;
  critical?: boolean;
}
export interface EngineeringScenario {
  kind: "engineering";
  priorStages?: {
    id: string;
    requirements: string;
    completionStatus: string;
  }[];
  origin?: {
    artifact: string;
    testId: string;
    testRevision: number;
    variant: string;
    stageId: string;
    workspaceDigest: string;
  };
  variants?: {
    id: string;
    title: string;
    files: Record<string, string>;
    stageIds: string[];
  }[];
  project: {
    initialRequirements?: string;
    id: string;
    revision: string;
    architecture: string;
    files: Record<string, string>;
  };
  stages: {
    id: string;
    requirements: string;
    checks: EngineeringCheck[];
    visibleChecks: EngineeringCheck[];
    blockOnFailure: boolean;
  }[];
}
export interface GuidanceCondition {
  schemaVersion: 1;
  id: string;
  placement: "system" | "user" | "workspace";
  sources: {
    repository: string;
    revision: string;
    path: string;
    sha256: string;
    content: string;
  }[];
}
