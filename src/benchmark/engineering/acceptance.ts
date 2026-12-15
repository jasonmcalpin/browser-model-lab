import { isDeepStrictEqual } from "node:util";
import { EngineeringWorkspace, assertWorkspacePath } from "./workspace";
import { isolatedCall } from "./isolation";
import { callIntegrity } from "./resultProtocol";
import {
  acceptanceFailure,
  errorDetails,
  evaluatorError,
  stopAcceptance,
} from "./acceptanceFailure";
import type { EngineeringCheck } from "./types";
const identity = (check: EngineeringCheck) => ({
  id: check.id,
  dimension: check.dimension,
  primitive: check.primitive,
  critical: check.critical ?? false,
});
async function predicate(
  target: EngineeringWorkspace,
  check: EngineeringCheck,
  signal?: AbortSignal,
  before?: Record<string, string>,
) {
  const base = identity(check);
  if (check.primitive === "human-review")
    return { ...base, passed: null, status: "human-review-required" };
  let passed: boolean,
    execution: Awaited<ReturnType<typeof isolatedCall>> | undefined;
  if (check.primitive === "unchanged-executable") {
    if (!before || typeof before !== "object" || Array.isArray(before))
      throw evaluatorError(
        "Acceptance baseline unavailable for unchanged-executable",
      );
    const files = (await target.snapshot()).files;
    const executable = (v: Record<string, string>) =>
      Object.fromEntries(
        Object.entries(v).filter(([p]) => /\.(mjs|cjs|js|ts|tsx)$/.test(p)),
      );
    passed = isDeepStrictEqual(executable(files), executable(before));
  } else {
    if (
      !["call", "file", "absent", "contains", "forbidden"].includes(
        check.primitive,
      )
    )
      throw evaluatorError(
        "Unsupported acceptance primitive: " + check.primitive,
      );
    if (typeof check.file !== "string")
      throw evaluatorError("Acceptance file path unavailable");
    try {
      assertWorkspacePath(check.file);
    } catch (cause) {
      throw Object.assign(evaluatorError("Invalid acceptance file path"), {
        cause,
      });
    }
    if (check.primitive === "call") {
      if (
        typeof check.export !== "string" ||
        !/^[$A-Za-z_][$A-Za-z0-9_]*$/.test(check.export) ||
        (check.args !== undefined && !Array.isArray(check.args)) ||
        (!check.error && !Object.hasOwn(check, "expected"))
      )
        throw evaluatorError("Incomplete acceptance call definition");
      await target.file(check.file);
      const project = await target.snapshot();
      if (!Object.hasOwn(project.files, check.file))
        return {
          ...base,
          passed: false,
          status: "demonstrated-call-contract-violation",
          evidenceBasis: {
            scope: "required-entry-file",
            file: check.file,
            observed: "absent",
          },
        };
      execution = await isolatedCall(
        target.root,
        { file: check.file, export: check.export, args: check.args ?? [] },
        signal,
      );
      if (execution.limited || execution.exitCode !== 0)
        return {
          ...base,
          passed: null,
          status: "resource-or-execution-failure",
          execution,
          failure: {
            classification: execution.limited
              ? "resource-failure"
              : "execution-failure",
            operation: "isolated-call",
            checkId: check.id,
            original: {
              exitCode: execution.exitCode,
              diagnostic: execution.diagnostic,
            },
          },
        };
      if (execution.protocol.status !== "valid-unverified")
        return {
          ...base,
          passed: null,
          status: "result-integrity-unavailable",
          integrity: callIntegrity,
          execution,
        };
      const out = execution.output as {
        ok: boolean;
        value?: unknown;
        phase?: string;
        error?: string;
      } | null;
      if (!out || typeof out.ok !== "boolean")
        throw evaluatorError("Isolated call report unavailable");
      if (!out.ok && !["call", "contract"].includes(out.phase ?? ""))
        return {
          ...base,
          passed: null,
          status: "unmeasured-call-failure",
          integrity: callIntegrity,
          execution,
          failure: {
            classification: "unverified-call-failure",
            operation: "isolated-call",
            checkId: check.id,
            original: { phase: out.phase, error: out.error },
          },
        };
      passed = check.error
        ? out.ok === false && out.phase === "call"
        : out.ok && isDeepStrictEqual(out.value, check.expected);
    } else {
      if (
        ["contains", "forbidden"].includes(check.primitive) &&
        typeof check.text !== "string"
      )
        throw evaluatorError("Acceptance text predicate unavailable");
      const { files } = await target.snapshot();
      const value = Object.hasOwn(files, check.file)
        ? files[check.file]
        : undefined;
      passed =
        check.primitive === "absent"
          ? value === undefined
          : check.primitive === "file"
            ? value !== undefined
            : check.primitive === "contains"
              ? value?.includes(check.text!) === true
              : value !== undefined && !value.includes(check.text!);
    }
  }
  return {
    ...base,
    passed,
    status: execution
      ? passed
        ? "passed-cooperative-observation"
        : "failed-cooperative-observation"
      : passed
        ? "passed"
        : "failed",
    ...(execution ? { execution, integrity: callIntegrity } : {}),
  };
}
/** False requires measured predicate evidence; separate workspace violations retain their own scope. */
export async function assess(
  workspace: EngineeringWorkspace,
  checks: EngineeringCheck[],
  signal?: AbortSignal,
  before?: Record<string, string>,
) {
  const results: Record<string, any>[] = [];
  for (const check of checks) {
    if (signal?.aborted)
      throw stopAcceptance(signal.reason, results, undefined, {
        reason: signal.reason,
      });
    let probe: EngineeringWorkspace | undefined,
      primary: unknown,
      cleanup: unknown,
      failed = false,
      cleanupFailed = false;
    let result: Record<string, any>;
    try {
      const snapshot = check.overlay ? await workspace.snapshot() : undefined;
      const target = check.overlay
        ? (probe = await EngineeringWorkspace.create(
            { ...snapshot!.files, ...check.overlay },
            snapshot!.directories,
          ))
        : workspace;
      result = await predicate(
        check.primitive === "unchanged-executable" ? workspace : target,
        check,
        signal,
        before,
      );
    } catch (error) {
      failed = true;
      primary = error;
      const failure = acceptanceFailure(error, "evaluate-predicate", check.id);
      const violation = failure.classification === "workspace-invariant-violation";
      result = {
        ...identity(check),
        passed: null,
        status: violation
          ? "workspace-invariant-violation"
          : failure.original.recoveryDirectory
            ? "sandbox-cleanup-unresolved"
            : failure.classification,
        error: failure.original.message,
        failure,
        ...(violation
          ? {
              invariantViolation: {
                scope: "workspace",
                passed: false,
                rule: failure.original.rule,
                path: failure.original.path,
              },
            }
          : {}),
        ...(failure.original.evidence !== undefined
          ? { evidence: failure.original.evidence }
          : {}),
      };
    }
    if (probe) {
      try {
        await probe.dispose();
      } catch (error) {
        cleanupFailed = true;
        cleanup = error;
        result!.secondaryFailures = [
          acceptanceFailure(error, "dispose-probe", check.id),
        ];
      }
    }
    results.push(result!);
    if (
      cleanupFailed ||
      signal?.aborted ||
      (failed && errorDetails(primary).recoveryDirectory)
    )
      throw stopAcceptance(
        failed ? primary : signal?.aborted ? signal.reason : cleanup,
        results,
        cleanupFailed ? { error: cleanup } : undefined,
        signal?.aborted ? { reason: signal.reason } : undefined,
      );
  }
  return results;
}
