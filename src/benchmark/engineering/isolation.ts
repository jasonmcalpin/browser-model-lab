import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import policy from "../../../gauntlets/engineering/policy.json";
import runner from "./sandbox-runner.mjs?raw";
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
  const stop = () =>
    exec("systemctl", ["--user", "stop", unit], { timeout: 15000 }).catch(
      () => undefined,
    );
  try {
    const code = await new Promise<number>((resolve, reject) => {
      const child = spawn("systemd-run", args, {
        stdio: ["pipe", "pipe", "pipe"],
      });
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
      void (async () => {
        try {
          let group = "";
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
          child.stdin.end(JSON.stringify(input));
        } catch (error) {
          abort();
          reject(error);
        }
      })();
    });
    signal?.throwIfAborted();
    let result: unknown;
    try {
      const lines = output
        .split("\n")
        .filter((s) => s.startsWith("BML_RESULT:"));
      if (lines.length === 1) result = JSON.parse(lines[0]!.slice(11));
    } catch {}
    return {
      unit,
      exitCode: code,
      wallMs: performance.now() - started,
      output: result ?? null,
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
  } finally {
    await stop();
    await rm(temporary, { recursive: true, force: true });
    const state = await exec("systemctl", ["--user", "is-active", unit], {
      timeout: 10000,
    })
      .then((r) => r.stdout.trim())
      .catch((e) => String(e.stdout ?? "").trim());
    if (["active", "activating", "deactivating"].includes(state))
      throw Error("RESOURCE_FAILURE: experimental sandbox unit did not stop");
  }
}
export async function inspectIsolation() {
  const [bubblewrap, systemd] = await Promise.all([
    exec("bwrap", ["--version"]),
    exec("systemd-run", ["--version"]),
  ]);
  return {
    bubblewrap: bubblewrap.stdout.trim(),
    systemd: systemd.stdout.split("\n")[0],
    platform: process.platform,
    policy: policy.sandbox,
  };
}
