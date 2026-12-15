import { partialField } from "../evaluationEvidence";
import { digest, validateGuidance } from "../test-cards/core.mjs";
import type { TestCard } from "../test-cards/core.mjs";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
import type { CanonicalToolDefinition, ToolCall } from "../types";
import type { EngineeringScenario, GuidanceCondition } from "./types";
import { toolLoop } from "../controlledToolLoop";
import { EngineeringWorkspace, hash } from "./workspace";
import { assess } from "./acceptance";
import { inspectIsolation, isolatedCall } from "./isolation";
import policy from "../../../gauntlets/engineering/policy.json";
export async function runEngineering(
  card: TestCard,
  client: BenchmarkRuntimeClient,
  budget: number,
  signal: AbortSignal | undefined,
  onEvidence: ((x: unknown) => void) | undefined,
  guidance: GuidanceCondition,
) {
  const scenario = card.input as EngineeringScenario;
  const guidanceIssues = await validateGuidance(guidance);
  if (guidanceIssues.length)
    throw Error("HARNESS_FAILURE: " + guidanceIssues.join("; "));
  const stages: Record<string, unknown>[] = [],
    observation: Record<string, unknown> = {
      revision: policy.revision,
      project: scenario.project,
      guidance: structuredClone(guidance),
      guidanceDigest: await digest(guidance),
      guidanceTokenCost: null,
      executionPolicy: structuredClone(policy),
      stages,
      statisticalUnit: "one-project-trajectory; stages correlated",
      independence: "not-established",
    };
  const workspace = await EngineeringWorkspace.create({
    ...scenario.project.files,
    ...(guidance.placement === "workspace"
      ? { "AGENTS.md": guidance.sources.map((s) => s.content).join("\n\n") }
      : {}),
  });
  let blocked = false;
  try {
    const initial = await workspace.snapshot();
    observation.initialDigest = initial.digest;
    observation.sessionId = workspace.sessionRoot.split("/").at(-1);
    onEvidence?.({
      event: "engineering-workspace-created",
      testId: card.id,
      projectId: scenario.project.id,
      sessionId: observation.sessionId,
      initial,
    });
    observation.isolation = await inspectIsolation();
    // A real boundary launch is mandatory before inference, not merely checking binaries.
    const sentinel = await EngineeringWorkspace.create({
      "probe.mjs": "export function ready(){return true;}",
    });
    try {
      const probe = await isolatedCall(
        sentinel.root,
        { file: "probe.mjs", export: "ready", args: [] },
        signal,
      );
      if (
        probe.exitCode !== 0 ||
        (probe.output as { value?: unknown })?.value !== true
      )
        throw Error(
          "UNSUPPORTED_EVALUATION: isolation preflight failed: " +
            probe.diagnostic,
        );
      observation.isolationPreflight = probe;
    } finally {
      await sentinel.dispose();
    }
    for (const definition of scenario.stages) {
      const stage: Record<string, unknown> = {
        id: definition.id,
        requirements: definition.requirements,
        completionStatus: blocked
          ? "unexecuted-prerequisite-failure"
          : "running",
        startedAt: new Date().toISOString(),
        before: await workspace.snapshot(),
        tools: [],
        inspection: {
          files: 0,
          bytes: 0,
          repeatedReads: 0,
          identicalRepeatedReads: 0,
          uniqueFiles: 0,
          receiptBytes: 0,
        },
        checks: definition.checks.map((c) => ({
          id: c.id,
          dimension: c.dimension,
          status: "unexecuted",
          passed: null,
        })),
      };
      stages.push(stage);
      if (blocked) continue;
      const stageStarted = performance.now();
      const readPaths = new Map<string, string>();
      let verifies = 0;
      const toolEntries = stage.tools as Record<string, unknown>[];
      const stats = stage.inspection as {
        files: number;
        bytes: number;
        repeatedReads: number;
        identicalRepeatedReads: number;
        uniqueFiles: number;
        receiptBytes: number;
      };
      try {
        const execute = async (call: ToolCall) => {
          const begun = performance.now();
          let result: unknown,
            ok = false,
            executed = false;
          try {
            signal?.throwIfAborted();
            const spec = policy.tools[
              call.tool as keyof typeof policy.tools
            ] as CanonicalToolDefinition | undefined;
            if (
              !spec ||
              !call.args ||
              typeof call.args !== "object" ||
              Array.isArray(call.args) ||
              spec.inputSchema.required.some(
                (k) => !Object.hasOwn(call.args, k),
              ) ||
              Object.entries(call.args).some(
                ([k, v]) =>
                  !spec.inputSchema.properties[k] ||
                  typeof v !== spec.inputSchema.properties[k]!.type,
              )
            )
              throw Error("DENIED: unknown tool or invalid arguments");
            const a = call.args as Record<string, string>;
            if (
              guidance.placement === "workspace" &&
              a.path === "AGENTS.md" &&
              ["workspace_write", "workspace_delete"].includes(call.tool)
            )
              throw Error("DENIED: immutable experiment guidance");
            executed = true;
            switch (call.tool) {
              case "workspace_list":
                result = Object.keys((await workspace.snapshot()).files);
                break;
              case "workspace_read": {
                result = await workspace.read(a.path!);
                stats.files++;
                stats.bytes += Buffer.byteLength(result as string);
                if (readPaths.has(a.path!)) stats.repeatedReads++;
                const contentDigest = hash(result);
                if (readPaths.get(a.path!) === contentDigest)
                  stats.identicalRepeatedReads++;
                readPaths.set(a.path!, contentDigest);
                stats.uniqueFiles = readPaths.size;
                break;
              }
              case "workspace_search": {
                if (!a.text || a.text.length > 256)
                  throw Error("DENIED: search limit");
                result = Object.entries((await workspace.snapshot()).files)
                  .filter(([, v]) => v.includes(a.text!))
                  .map(([path, v]) => ({
                    path,
                    matches: v
                      .split("\n")
                      .flatMap((line, i) =>
                        line.includes(a.text!)
                          ? [{ line: i + 1, text: line.slice(0, 512) }]
                          : [],
                      )
                      .slice(0, 16),
                  }));
                break;
              }
              case "workspace_write":
                await workspace.write(a.path!, a.content!);
                result = { written: a.path };
                break;
              case "workspace_delete":
                await workspace.remove(a.path!);
                result = { deleted: a.path };
                break;
              case "workspace_diff":
                result = await workspace.diff(
                  (stage.before as { files: Record<string, string> }).files,
                );
                break;
              case "workspace_verify":
                verifies++;
                result = (
                  await assess(workspace, definition.visibleChecks, signal)
                ).map((c) => ({
                  id: c.id,
                  status: c.status,
                  passed: c.passed,
                  ...("execution" in c
                    ? {
                        observed: (c.execution as { output: unknown }).output,
                        diagnostic: (c.execution as { diagnostic: string })
                          .diagnostic,
                      }
                    : {}),
                }));
                break;
              default:
                throw Error("DENIED: unsupported workspace tool");
            }
            if (
              Buffer.byteLength(JSON.stringify(result)) > policy.maxReceiptBytes
            )
              throw Error(
                "RESOURCE_FAILURE: tool output ceiling; narrow the request",
              );
            ok = true;
          } catch (error) {
            signal?.throwIfAborted();
            result = error instanceof Error ? error.message : String(error);
          }
          const receipt = ok
            ? { tool: call.tool, ok, result }
            : { tool: call.tool, ok, error: String(result) };
          stats.receiptBytes += Buffer.byteLength(JSON.stringify(receipt));
          const evidence = {
            call: structuredClone(call),
            receipt: structuredClone(receipt),
            executed,
            wallMs: performance.now() - begun,
          };
          toolEntries.push(evidence);
          onEvidence?.({
            event: "engineering-tool",
            testId: card.id,
            stageId: definition.id,
            ...evidence,
          });
          return { receipt, executed };
        };
        const system = [
          policy.system,
          ...(guidance.placement === "system"
            ? guidance.sources.map((s) => s.content)
            : []),
        ].join("\n\n");
        const loop = await toolLoop(
          client,
          JSON.stringify({
            ...(guidance.placement === "user"
              ? { engineeringGuidance: guidance.sources.map((s) => s.content) }
              : {}),
            initialRequirements: scenario.project.initialRequirements,
            projectId: scenario.project.id,
            stageId: definition.id,
            requirements: definition.requirements,
            workspaceFiles: Object.keys((await workspace.snapshot()).files),
            priorStages: stages.slice(0, -1).map((s) => ({
              id: s.id,
              requirements: s.requirements,
              completionStatus: s.completionStatus,
            })),
            output:
              "Modify the actual workspace using granted tools, verify, then give a concise final reply.",
          }),
          card.requirements.tools,
          "fixture",
          budget,
          [],
          policy.maxTurns,
          {
            maxToolInvocations: policy.maxInvocations,
            port: {
              definitions: Object.values(
                policy.tools,
              ) as CanonicalToolDefinition[],
              system,
              maxInvocations: policy.maxInvocations,
              execute,
            },
            ...(signal ? { signal } : {}),
          },
        );
        stage.loop = loop;
        stage.execution = {
          terminalReply:
            !!loop.generations.at(-1)?.final?.trim() &&
            !loop.generations.at(-1)?.toolHistoryCalls?.length &&
            loop.generations.at(-1)?.turn?.type !== "tool_call",
          verificationInvocations: verifies,
          counts: loop.counts,
        };
        const acceptanceStarted = performance.now();
        stage.checks = await assess(
          workspace,
          definition.checks,
          signal,
          (stage.before as { files: Record<string, string> }).files,
        );
        stage.acceptanceMs = performance.now() - acceptanceStarted;
        const checks = stage.checks as { passed: boolean | null }[];
        stage.passed = checks.some((c) => c.passed === null)
          ? null
          : checks.every((c) => c.passed === true) &&
            (!policy.executionAcceptance.visibleVerificationRequired ||
              verifies > 0) &&
            (!policy.executionAcceptance.terminalReplyRequired ||
              (stage.execution as { terminalReply: boolean }).terminalReply);
        stage.completionStatus = checks.some((c) => c.passed === null)
          ? checks.some(
              (c) =>
                (c as { status?: string }).status !== "human-review-required" &&
                c.passed === null,
            )
            ? "partial"
            : "human-review-required"
          : stage.passed
            ? "correct-completion"
            : "completed-with-failed-cases";
        if (definition.blockOnFailure && !stage.passed) blocked = true;
      } catch (error) {
        const partial = partialField(error, "partialToolLoop");
        if (partial) stage.loop = partial;
        stage.failure = {
          classification: signal?.aborted
            ? "cancellation"
            : /UNSUPPORTED_EVALUATION/.test(String(error))
              ? "unsupported-condition"
              : "partial",
          message: error instanceof Error ? error.message : String(error),
        };
        stage.completionStatus = "partial";
        blocked = true;
      } finally {
        stage.wallMs = performance.now() - stageStarted;
        stage.after = await workspace.snapshot();
        stage.changes = await workspace.diff(
          (stage.before as { files: Record<string, string> }).files,
        );
        onEvidence?.({
          event: "engineering-stage",
          testId: card.id,
          stage: structuredClone(stage),
        });
      }
    }
  } catch (error) {
    observation.failure = {
      classification: signal?.aborted
        ? "cancellation"
        : /UNSUPPORTED_EVALUATION/.test(String(error))
          ? "unsupported-condition"
          : /RESOURCE_FAILURE/.test(String(error))
            ? "resource-failure"
            : "harness-failure",
      message: error instanceof Error ? error.message : String(error),
    };
    blocked = true;
  } finally {
    observation.final = await workspace.snapshot();
    observation.changes = await workspace.diff();
    await workspace.dispose();
    observation.cleanup = { workspaceRemoved: true };
  }
  const complete =
    stages.length === scenario.stages.length &&
    stages.every((s) =>
      [
        "correct-completion",
        "completed-with-failed-cases",
        "human-review-required",
      ].includes(String(s.completionStatus)),
    );
  const passed = complete && stages.every((s) => s.passed === true);
  return {
    passed: complete ? passed : null,
    completionStatus: blocked
      ? "partial"
      : passed
        ? "correct-completion"
        : complete
          ? "completed-with-failed-cases"
          : "partial",
    engineering: observation,
  };
}
