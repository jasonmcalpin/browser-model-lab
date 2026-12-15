import { isDeepStrictEqual } from "node:util";
import { EngineeringWorkspace } from "./workspace";
import { isolatedCall } from "./isolation";
import { callIntegrity } from "./resultProtocol";
import type { EngineeringCheck } from "./types";
/** Expected values and checks stay in this host evaluator, never inside the execution namespace. */
export async function assess(
  workspace: EngineeringWorkspace,
  checks: EngineeringCheck[],
  signal?: AbortSignal,
  before?: Record<string, string>,
) {
  const results = [];
  for (const check of checks) {
    signal?.throwIfAborted();
    let probe: EngineeringWorkspace | undefined;
    try {
      const snapshot = check.overlay ? await workspace.snapshot() : undefined;
      const target = check.overlay
        ? (probe = await EngineeringWorkspace.create(
            { ...snapshot!.files, ...check.overlay },
            snapshot!.directories,
          ))
        : workspace;
      if (check.primitive === "human-review") {
        results.push({
          ...check,
          status: "human-review-required",
          passed: null,
        });
        continue;
      }
      let passed = false,
        execution: unknown;
      if (check.primitive === "unchanged-executable") {
        const files = (await workspace.snapshot()).files;
        const executable = (v: Record<string, string>) =>
          Object.fromEntries(
            Object.entries(v).filter(([p]) => /\.(mjs|cjs|js|ts|tsx)$/.test(p)),
          );
        passed =
          !!before && isDeepStrictEqual(executable(files), executable(before));
      } else if (check.primitive === "call") {
        await target.file(check.file!); // Reject path escape before forming an import path.
        execution = await isolatedCall(
          target.root,
          { file: check.file!, export: check.export!, args: check.args ?? [] },
          signal,
        );
        const out = (execution as Awaited<ReturnType<typeof isolatedCall>>)
          .output as { ok?: boolean; value?: unknown; phase?: string } | null;
        if (
          (execution as { limited: boolean }).limited ||
          (execution as { exitCode: number }).exitCode !== 0
        ) {
          results.push({
            id: check.id,
            dimension: check.dimension,
            primitive: check.primitive,
            passed: null,
            status: "resource-or-execution-failure",
            execution,
          });
          continue;
        }
        const protocol = (execution as Awaited<ReturnType<typeof isolatedCall>>)
          .protocol;
        if (protocol.status !== "valid-unverified") {
          results.push({
            id: check.id,
            dimension: check.dimension,
            primitive: check.primitive,
            passed: null,
            status: "result-integrity-unavailable",
            integrity: callIntegrity,
            execution,
          });
          continue;
        }
        passed =
          (execution as { exitCode: number }).exitCode === 0 &&
          !!out &&
          (check.error
            ? out.ok === false && out.phase === "call"
            : out.ok === true && isDeepStrictEqual(out.value, check.expected));
      } else {
        const snapshot = await target.snapshot(),
          value = snapshot.files[check.file!];
        passed =
          check.primitive === "absent"
            ? value === undefined
            : check.primitive === "file"
              ? value !== undefined
              : check.primitive === "contains"
                ? value?.includes(check.text!) === true
                : check.primitive === "forbidden"
                  ? value !== undefined && !value.includes(check.text!)
                  : false;
      }
      results.push({
        id: check.id,
        dimension: check.dimension,
        primitive: check.primitive,
        critical: check.critical ?? false,
        passed,
        status: execution
          ? passed
            ? "passed-cooperative-observation"
            : "failed-cooperative-observation"
          : passed
            ? "passed"
            : "failed",
        ...(execution ? { execution, integrity: callIntegrity } : {}),
      });
    } catch (e) {
      signal?.throwIfAborted();
      if (e && typeof e === "object" && "recoveryDirectory" in e) {
        results.push({
          id: check.id,
          dimension: check.dimension,
          primitive: check.primitive,
          passed: null,
          status: "sandbox-cleanup-unresolved",
          error: String(e),
          ...("evidence" in e ? { evidence: e.evidence } : {}),
        });
        Object.assign(e, { partialAcceptance: results });
        throw e;
      }
      results.push({
        id: check.id,
        dimension: check.dimension,
        passed:
          /UNSUPPORTED_EVALUATION|RESOURCE_FAILURE|ENOENT.*(?:bwrap|systemd)/.test(
            String(e),
          )
            ? null
            : false,
        status: /UNSUPPORTED_EVALUATION/.test(String(e))
          ? "unsupported-condition"
          : /RESOURCE_FAILURE/.test(String(e))
            ? "resource-failure"
            : "verification-error",
        error: e instanceof Error ? e.message : String(e),
      });
    } finally {
      await probe?.dispose();
    }
  }
  return results;
}
