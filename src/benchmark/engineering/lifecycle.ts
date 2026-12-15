import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdir, lstat, readFile, open, rename, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
const exec = promisify(execFile);
export type Control = (
  args: string[],
) => Promise<{ code: number; stdout: string; stderr?: string }>;
export const control: Control = async (args) => {
  try {
    const r = await exec("systemctl", ["--user", ...args], {
      timeout: 15000,
      maxBuffer: 16384,
    });
    return { code: 0, stdout: r.stdout };
  } catch (e: any) {
    return {
      code: typeof e.code === "number" ? e.code : -1,
      stdout: String(e.stdout ?? ""),
      stderr: String(e.stderr ?? e.message).slice(0, 4096),
    };
  }
};
export const isolationLeaseDirectory = path.join(
  tmpdir(),
  "bml-engineering-isolation-" + process.getuid?.(),
);
const startToken = (s: string) =>
  s
    .slice(s.lastIndexOf(")") + 1)
    .trim()
    .split(/\s+/)[19];
export async function durableJson(file: string, value: unknown) {
  const temporary = file + "." + randomUUID();
  const handle = await open(temporary, "wx", 0o600);
  try {
    await handle.writeFile(JSON.stringify(value, null, 2) + "\n");
    await handle.sync();
  } finally {
    await handle.close();
  }
  await rename(temporary, file);
  const dir = await open(path.dirname(file), "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
}
export interface CleanupEvidence {
  unit: string;
  status:
    | "confirmed-terminated"
    | "confirmed-absent"
    | "failed-termination"
    | "unknown";
  stop: { code: number; stdout: string; stderr?: string };
  query: { code: number; stdout: string; stderr?: string };
  cgroup: "empty" | "absent" | "populated" | "unknown";
}
/** A successful stop command or an empty error message is never proof of cleanup. */
export async function terminateSandbox(
  unit: string,
  command: Control = control,
  group?: string,
  groupEmpty: (
    group: string,
  ) => Promise<"empty" | "absent" | "populated" | "unknown"> = inspectGroup,
): Promise<CleanupEvidence> {
  const invoke = async (args: string[]) => {
    try {
      return await command(args);
    } catch (e) {
      return { code: -1, stdout: "", stderr: String(e) };
    }
  };
  const stop = await invoke(["stop", unit]);
  const query = await invoke([
    "show",
    unit,
    "--property=LoadState,ActiveState,SubState,MainPID,ControlGroup",
  ]);
  const pairs = query.stdout
    .trim()
    .split("\n")
    .map((s) => s.split(/=(.*)/s).slice(0, 2));
  const values = Object.fromEntries(pairs);
  const exact =
    pairs.length === 5 &&
    new Set(pairs.map(([k]) => k)).size === 5 &&
    ["LoadState", "ActiveState", "SubState", "MainPID", "ControlGroup"].every(
      (k) => typeof values[k] === "string",
    );
  const observedGroup = values.ControlGroup;
  const cgroup =
    group || observedGroup
      ? await groupEmpty(group || observedGroup!).catch(
          () => "unknown" as const,
        )
      : "absent";
  let status: CleanupEvidence["status"] = "unknown";
  if (
    (!group || !observedGroup || group === observedGroup) &&
    exact &&
    (query.code === 0 || (query.code === 1 && values.LoadState === "not-found"))
  ) {
    if (
      cgroup === "populated" ||
      ["active", "activating", "deactivating", "reloading"].includes(
        values.ActiveState!,
      )
    )
      status = "failed-termination";
    else if (values.MainPID === "0" && ["empty", "absent"].includes(cgroup)) {
      if (
        values.LoadState === "not-found" &&
        observedGroup === "" &&
        values.ActiveState === "inactive" &&
        values.SubState === "dead"
      )
        status = "confirmed-absent";
      else if (
        values.LoadState === "loaded" &&
        ((values.ActiveState === "inactive" && values.SubState === "dead") ||
          (values.ActiveState === "failed" && values.SubState === "failed"))
      )
        status = "confirmed-terminated";
    }
  }
  return { unit, status, stop, query, cgroup };
}
async function inspectGroup(
  group: string,
): Promise<"empty" | "absent" | "populated" | "unknown"> {
  if (!group.startsWith("/") || group.split("/").includes(".."))
    return "unknown";
  try {
    const events = await readFile(
      "/sys/fs/cgroup" + group + "/cgroup.events",
      "utf8",
    );
    return /^populated 1$/m.test(events)
      ? "populated"
      : /^populated 0$/m.test(events)
        ? "empty"
        : "unknown";
  } catch (e: any) {
    return e.code === "ENOENT" ? "absent" : "unknown";
  }
}
export function cleanupConfirmed(e: CleanupEvidence) {
  return e.status === "confirmed-absent" || e.status === "confirmed-terminated";
}
export async function assertIsolationReady(
  directory = isolationLeaseDirectory,
) {
  let blocked = false;
  for (const target of [directory, directory + "-recovering"]) {
    try {
      await lstat(target);
      blocked = true;
    } catch (e: any) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  if (!blocked) return;
  throw Object.assign(
    new Error(
      "RESOURCE_FAILURE: sandbox cleanup/ownership unresolved; recover lease at " +
        directory,
    ),
    {
      recoveryDirectory: directory,
      evidence: { cleanup: "unresolved", recoveryDirectory: directory },
    },
  );
}
export async function acquireIsolationLease(
  unit: string,
  temporary: string,
  workspace: string,
  directory = isolationLeaseDirectory,
) {
  await assertIsolationReady(directory);
  await mkdir(directory, { mode: 0o700 }); // Exclusive across processes, including concurrent launch attempts.
  const lease = {
    schemaVersion: 1,
    kind: "bml-engineering-isolation",
    unit,
    temporary,
    workspace,
    ownerPid: process.pid,
    ownerStart: startToken(await readFile("/proc/self/stat", "utf8")),
    phase: "running",
    createdAt: new Date().toISOString(),
  };
  // Publication failure leaves the directory as a fail-closed gate, never as implicit permission.
  await durableJson(path.join(directory, "lease.json"), lease);
  return lease;
}
export async function finishIsolationLease(
  lease: Awaited<ReturnType<typeof acquireIsolationLease>>,
  evidence: CleanupEvidence,
  directory = isolationLeaseDirectory,
) {
  try {
    await durableJson(path.join(directory, "lease.json"), {
      ...lease,
      phase: cleanupConfirmed(evidence)
        ? "cleanup-confirmed"
        : "cleanup-uncertain",
      cleanup: evidence,
    });
    if (!cleanupConfirmed(evidence))
      throw Error("sandbox termination " + evidence.status);
    await rm(lease.temporary, { recursive: true, force: true });
    await rm(directory, { recursive: true });
  } catch (cause) {
    throw Object.assign(
      new Error(
        "RESOURCE_FAILURE: sandbox cleanup unresolved; retained recovery lease " +
          directory,
        { cause },
      ),
      {
        cleanup: evidence,
        recoveryDirectory: directory,
        evidence: { cleanup: evidence, recoveryDirectory: directory },
      },
    );
  }
}
/** Explicit operator recovery, with a durable event before releasing the execution gate. */
export async function recoverIsolation(
  evidenceDirectory: string,
  directory = isolationLeaseDirectory,
  command: Control = control,
) {
  const lock = directory + "-recovering";
  // Separate from the launch lease lifetime: two recoverers must never release a newer execution's gate.
  await mkdir(lock, { mode: 0o700 });
  try {
    await durableJson(path.join(lock, "owner.json"), {
      ownerPid: process.pid,
      ownerStart: startToken(await readFile("/proc/self/stat", "utf8")),
      operation: "sandbox-recovery",
    });
    return await recoverLeasedIsolation(evidenceDirectory, directory, command);
  } finally {
    await rm(lock, { recursive: true });
  }
}
async function recoverLeasedIsolation(
  evidenceDirectory: string,
  directory: string,
  command: Control,
) {
  try {
    await lstat(directory);
  } catch (e: any) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
  const st = await lstat(directory);
  if (
    !st.isDirectory() ||
    st.isSymbolicLink() ||
    st.uid !== process.getuid?.() ||
    st.mode & 0o077
  )
    throw Error("DENIED: unsafe isolation lease directory");
  const leaseFile = path.join(directory, "lease.json"),
    ls = await lstat(leaseFile);
  if (!ls.isFile() || ls.isSymbolicLink() || ls.nlink !== 1 || ls.size > 32768)
    throw Error("DENIED: unsafe isolation lease");
  const lease = JSON.parse(await readFile(leaseFile, "utf8"));
  if (
    lease.schemaVersion !== 1 ||
    lease.kind !== "bml-engineering-isolation" ||
    !/^bml-engineering-[0-9a-f-]{36}$/.test(lease.unit) ||
    path.dirname(lease.temporary) !== tmpdir() ||
    !/^bml-engineering-runner-[A-Za-z0-9]+$/.test(
      path.basename(lease.temporary),
    ) ||
    !Number.isSafeInteger(lease.ownerPid) ||
    lease.ownerPid < 1 ||
    typeof lease.ownerStart !== "string" ||
    !["running", "cleanup-uncertain", "cleanup-confirmed"].includes(lease.phase)
  )
    throw Error("DENIED: invalid isolation recovery identity");
  try {
    const active =
      startToken(
        await readFile("/proc/" + lease.ownerPid + "/stat", "utf8"),
      ) === lease.ownerStart;
    if (active && lease.phase !== "cleanup-uncertain")
      throw Error("Recovery refused: sandbox owner still executing");
  } catch (e: any) {
    if (e.code !== "ENOENT") throw e;
  }
  const cleanup = await terminateSandbox(lease.unit, command, lease.group);
  await durableJson(leaseFile, {
    ...lease,
    phase: cleanupConfirmed(cleanup)
      ? "cleanup-confirmed"
      : "cleanup-uncertain",
    cleanup,
  });
  await mkdir(evidenceDirectory, { recursive: true });
  const evidence = path.join(
    evidenceDirectory,
    "engineering-isolation-recovery-" + randomUUID() + ".json",
  );
  await durableJson(evidence, {
    event: "engineering-isolation-recovery",
    lease,
    cleanup,
    observedAt: new Date().toISOString(),
  });
  if (!cleanupConfirmed(cleanup))
    throw Error(
      "RESOURCE_FAILURE: recovery termination " +
        cleanup.status +
        "; lease retained",
    );
  await finishIsolationLease(lease, cleanup, directory);
  return { evidence, cleanup };
}
