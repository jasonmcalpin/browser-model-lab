import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import policy from "../../../gauntlets/engineering/policy.json";
import runner from "./sandbox-runner.mjs?raw";
import { callIntegrity, parseCallReport } from "./resultProtocol";
import {
  acquireIsolationLease,
  assertIsolationReady,
  control,
  durableJson,
  finishIsolationLease,
  isolationLeaseDirectory,
  terminateSandbox,
} from "./lifecycle";
const exec = promisify(execFile);
/** Linux namespace boundary + kernel resource ceilings. No host-root, HOME, socket or oracle mount. */
export async function isolatedCall(
  workspace: string,
  input: { file: string; export: string; args: unknown[] },
  signal?: AbortSignal,
) {
  if (process.platform !== "linux")
    throw Error(
      "UNSUPPORTED_EVALUATION: engineering execution requires Linux bubblewrap and user systemd",
    );
  signal?.throwIfAborted();
  await assertIsolationReady();
  if (
    !input.file ||
    input.file.startsWith("/") ||
    input.file.includes("\\") ||
    input.file.split("/").some((p) => !p || p === "." || p === "..") ||
    !/^[-A-Za-z0-9_. /]+$/.test(input.file) ||
    !/^[$A-Za-z_][$A-Za-z0-9_]*$/.test(input.export)
  )
    throw Error("DENIED: invalid isolated entry point");
  const temporary = await mkdtemp(
    path.join(tmpdir(), "bml-engineering-runner-"),
  );
  const wrapper = path.join(temporary, "runner.mjs");
  await writeFile(wrapper, runner);
  const unit = "bml-engineering-" + randomUUID();
  let lease;
  try {
    lease = await acquireIsolationLease(unit, temporary, workspace);
  } catch (error) {
    await rm(temporary, { recursive: true, force: true });
    throw error;
  }
  const started = performance.now();
  const args = [
    "--user",
    "--wait",
    "--pipe",
    "--collect",
    "--quiet",
    "--unit=" + unit,
    "-p",
    "MemoryMax=" + policy.sandbox.memoryBytes,
    "-p",
    "MemorySwapMax=0",
    "-p",
    "TasksMax=" + policy.sandbox.tasks,
    "-p",
    "RuntimeMaxSec=" + policy.sandbox.seconds,
    "-p",
    "CPUQuota=100%",
    "-p",
    "KillMode=control-group",
    "-p",
    "OOMPolicy=kill",
    "/usr/bin/env",
    "-i",
    "PATH=/usr/bin",
    "/usr/bin/bwrap",
    "--unshare-all",
    "--unshare-user",
    "--disable-userns",
    "--assert-userns-disabled",
    "--cap-drop",
    "ALL",
    "--new-session",
    "--die-with-parent",
    "--clearenv",
    "--setenv",
    "PATH",
    "/usr/bin",
    "--setenv",
    "HOME",
    "/tmp",
    "--setenv",
    "LANG",
    "C",
    "--ro-bind",
    "/usr/bin/node",
    "/usr/bin/node",
    "--ro-bind",
    "/usr/lib64",
    "/usr/lib64",
    "--symlink",
    "usr/lib64",
    "/lib64",
    "--proc",
    "/proc",
    "--dev",
    "/dev",
    "--size",
    String(policy.sandbox.tmpBytes),
    "--tmpfs",
    "/tmp",
    "--ro-bind",
    workspace,
    "/workspace",
    "--ro-bind",
    wrapper,
    "/runner.mjs",
    "--remount-ro",
    "/dev",
    "--remount-ro",
    "/",
    "--chdir",
    "/workspace",
    "/usr/bin/node",
    "--max-old-space-size=128",
    "/runner.mjs",
  ];
  let output = "",
    errors = "",
    limited = false,
    receivedBytes = 0;
  let kernelLimits: Record<string, string> | undefined;
  let group: string | undefined;
  let preparation: Promise<void> | undefined;
  let requestedStop: Promise<unknown> | undefined;
  let execution: any;
  let failure: unknown;
  let launcherClosed: Promise<void> | undefined;
  let launcherSettled = false;
  const stop = () => (requestedStop ??= control(["stop", unit]));
  try {
    const code = await new Promise<number>((resolve, reject) => {
      const child = spawn("systemd-run", args, {
        stdio: ["pipe", "pipe", "pipe"],
      });
      launcherClosed = new Promise<void>((done) =>
        child.once("close", () => {
          launcherSettled = true;
          done();
        }),
      );
      const abort = () => {
        void stop();
        child.kill("SIGTERM");
      };
      signal?.addEventListener("abort", abort, { once: true });
      const timer = setTimeout(
        () => {
          limited = true;
          abort();
        },
        (policy.sandbox.seconds + 10) * 1000,
      );
      child.stdout.on("data", (chunk) => {
        receivedBytes += chunk.length;
        output = (output + chunk.toString()).slice(
          0,
          policy.sandbox.outputBytes,
        );
        if (!limited && receivedBytes > policy.sandbox.outputBytes) {
          limited = true;
          child.stdout.pause();
          abort();
        }
      });
      child.stderr.on("data", (chunk) => {
        receivedBytes += chunk.length;
        errors = (errors + chunk.toString()).slice(0, 4096);
        if (!limited && receivedBytes > policy.sandbox.outputBytes) {
          limited = true;
          child.stderr.pause();
          abort();
        }
      });
      child.on("error", reject);
      child.on("close", (code) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", abort);
        resolve(code ?? -1);
      });
      child.stdin.on("error", () => {});
      // The trusted wrapper blocks on stdin. Do not release untrusted imports until
      // the actual kernel cgroup ceilings (not just unit declarations) are verified.
      preparation = (async () => {
        try {
          group = "";
          for (let attempt = 0; attempt < 30 && !group; attempt++) {
            group = await exec(
              "systemctl",
              ["--user", "show", unit, "-p", "ControlGroup", "--value"],
              { timeout: 1000 },
            )
              .then((r) => r.stdout.trim())
              .catch(() => "");
            if (!group) await new Promise((resolve) => setTimeout(resolve, 10));
          }
          if (!group.startsWith("/") || group.split("/").includes(".."))
            throw Error("UNSUPPORTED_EVALUATION: cgroup unavailable");
          const base = "/sys/fs/cgroup" + group;
          const names = [
            "memory.max",
            "memory.swap.max",
            "pids.max",
            "cpu.max",
          ];
          kernelLimits = Object.fromEntries(
            await Promise.all(
              names.map(async (name) => [
                name,
                (await readFile(base + "/" + name, "utf8")).trim(),
              ]),
            ),
          );
          const [quota, period] = kernelLimits!
            ["cpu.max"]!.split(" ")
            .map(Number);
          if (
            Number(kernelLimits!["memory.max"]) !==
              policy.sandbox.memoryBytes ||
            kernelLimits!["memory.swap.max"] !== "0" ||
            Number(kernelLimits!["pids.max"]) !== policy.sandbox.tasks ||
            !Number.isFinite(quota) ||
            !period ||
            quota! / period > 1
          )
            throw Error(
              "UNSUPPORTED_EVALUATION: kernel resource ceilings differ",
            );
          signal?.throwIfAborted();
          await durableJson(path.join(isolationLeaseDirectory, "lease.json"), {
            ...lease,
            group,
          });
          signal?.throwIfAborted();
          if (child.exitCode !== null || child.signalCode !== null)
            throw Error(
              "RESOURCE_FAILURE: sandbox closed before request release",
            );
          child.stdin.end(JSON.stringify(input));
        } catch (error) {
          abort();
          reject(error);
        }
      })();
    });
    signal?.throwIfAborted();
    const report = parseCallReport(output);
    execution = {
      unit,
      exitCode: code,
      wallMs: performance.now() - started,
      output: report.output,
      protocol: { status: report.status, reason: report.reason, ...("error" in report ? {error:report.error} : {}) },
      integrity: callIntegrity,
      rawOutput: output,
      cleanup: null,
      diagnostic: errors,
      limited,
      kernelLimits,
      policy: policy.sandbox,
      measurement: {
        peakMemoryBytes: null,
        cpuTimeNs: null,
        reason:
          "per-invocation kernel ceilings enforced; peak sampling unavailable after transient unit collection",
      },
    };
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    // Settle request preparation and earlier stop attempts before obtaining fresh affirmative state.
    await preparation?.catch(() => undefined);
    await requestedStop;
    if (launcherClosed)
      await Promise.race([
        launcherClosed,
        new Promise((resolve) => setTimeout(resolve, 1000)),
      ]);
    const cleanup = await terminateSandbox(unit, control, group);
    // Absence is insufficient while a launch request may still be in flight.
    if (!launcherSettled || (!group && !execution)) cleanup.status = "unknown";
    if (execution) execution.cleanup = cleanup;
    if (failure && typeof failure === "object") {
      try {
        Object.assign(failure, { evidence: { cleanup } });
      } catch {
        /* Nonextensible caller cancellation reason; retained lease still enforces safety. */
      }
    }
    try {
      await finishIsolationLease(
        { ...lease, ...(group ? { group } : {}) },
        cleanup,
      );
    } catch (error) {
      if (error && typeof error === "object" && "evidence" in error)
        Object.assign(error, {
          evidence: {
            ...(error.evidence as object),
            execution: execution ?? null,
            originalFailure: failure ? String(failure) : null,
          },
        });
      throw error;
    }
  }
  return execution;
}
export async function inspectIsolation() {
  await assertIsolationReady();
  const [bubblewrap, systemd] = await Promise.all([
    exec("bwrap", ["--version"]),
    exec("systemd-run", ["--version"]),
  ]);
  return {
    callIntegrity,
    bubblewrap: bubblewrap.stdout.trim(),
    systemd: systemd.stdout.split("\n")[0],
    platform: process.platform,
    policy: policy.sandbox,
  };
}
