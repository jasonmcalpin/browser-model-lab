import { it, expect } from "vitest";
import { mkdtemp, readFile, rm, lstat, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  acquireIsolationLease,
  assertIsolationReady,
  cleanupConfirmed,
  finishIsolationLease,
  recoverIsolation,
  terminateSandbox,
  type Control,
} from "./lifecycle";
const unit = "bml-engineering-11111111-1111-1111-1111-111111111111";
const state = (
  load = "loaded",
  active = "inactive",
  sub = "dead",
  pid = "0",
  group = "",
) =>
  `LoadState=${load}\nActiveState=${active}\nSubState=${sub}\nMainPID=${pid}\nControlGroup=${group}\n`;
const command =
  (stdout: string, queryCode = 0, stopCode = 0): Control =>
  async (args) =>
    args[0] === "stop"
      ? { code: stopCode, stdout: "", stderr: stopCode ? "stop rejected" : "" }
      : { code: queryCode, stdout };
it("requires affirmative terminal/absent state and retains stop errors separately", async () => {
  expect((await terminateSandbox(unit, command(state()))).status).toBe(
    "confirmed-terminated",
  );
  const absent = await terminateSandbox(
    unit,
    command(state("not-found"), 1, 5),
  );
  expect(absent.status).toBe("confirmed-absent");
  expect(absent.stop.code).toBe(5);
  expect(
    (await terminateSandbox(unit, command(state("loaded", "failed", "failed"))))
      .status,
  ).toBe("confirmed-terminated");
  for (const stdout of [
    "",
    "unknown",
    state("mystery"),
    state("loaded", "inactive", "mystery"),
    state() + "LoadState=loaded\n",
  ]) {
    expect((await terminateSandbox(unit, command(stdout))).status).toBe(
      "unknown",
    );
  }
  expect((await terminateSandbox(unit, command(state(), 5))).status).toBe(
    "unknown",
  );
  expect(
    (
      await terminateSandbox(unit, async () => {
        throw Error("DBus unavailable");
      })
    ).status,
  ).toBe("unknown");
  expect(
    (
      await terminateSandbox(
        unit,
        command(state("loaded", "active", "running", "123"), 0, 1),
      )
    ).status,
  ).toBe("failed-termination");
});
it("checks cgroup emptiness and rejects unavailable or changed cgroup observations", async () => {
  for (const outcome of ["unknown", "populated"] as const) {
    const e = await terminateSandbox(
      unit,
      command(state("loaded", "inactive", "dead", "0", "/owned")),
      "/owned",
      async () => outcome,
    );
    expect(cleanupConfirmed(e)).toBe(false);
  }
  const unavailable = await terminateSandbox(
    unit,
    command(state()),
    "/owned",
    async () => {
      throw Error("cgroup access unavailable");
    },
  );
  expect(unavailable.status).toBe("unknown");
  const changed = await terminateSandbox(
    unit,
    command(state("loaded", "inactive", "dead", "0", "/other")),
    "/owned",
    async () => "empty",
  );
  expect(changed.status).toBe("unknown");
});
it("blocks subsequent execution and preserves recovery information until confirmed cleanup is durably recorded", async () => {
  const parent = await mkdtemp(path.join(tmpdir(), "bml-lease-test-")),
    directory = path.join(parent, "gate");
  const temporary = await mkdtemp(
    path.join(tmpdir(), "bml-engineering-runner-"),
  );
  const evidence = path.join(parent, "evidence");
  try {
    const lease = await acquireIsolationLease(
      unit,
      temporary,
      "/declared-project",
      directory,
    );
    await expect(
      recoverIsolation(evidence, directory, command(state())),
    ).rejects.toThrow("still executing");
    const failed = await terminateSandbox(unit, command("", 1, 1));
    await expect(
      finishIsolationLease(lease, failed, directory),
    ).rejects.toThrow("retained recovery lease");
    await expect(assertIsolationReady(directory)).rejects.toThrow("unresolved");
    await expect(
      acquireIsolationLease(unit, temporary, "/other", directory),
    ).rejects.toThrow("unresolved");
    expect(
      JSON.parse(await readFile(path.join(directory, "lease.json"), "utf8"))
        .cleanup.status,
    ).toBe("unknown");
    await expect(
      recoverIsolation(evidence, directory, command("", 1, 1)),
    ).rejects.toThrow("lease retained");
    await expect(lstat(temporary)).resolves.toBeDefined();
    const recovered = await recoverIsolation(
      evidence,
      directory,
      command(state("not-found"), 1, 1),
    );
    expect(recovered!.cleanup.status).toBe("confirmed-absent");
    expect(JSON.parse(await readFile(recovered!.evidence, "utf8")).event).toBe(
      "engineering-isolation-recovery",
    );
    await expect(assertIsolationReady(directory)).resolves.toBeUndefined();
    await expect(lstat(temporary)).rejects.toThrow();
    const next = await acquireIsolationLease(
      unit,
      temporary,
      "/next",
      directory,
    );
    await finishIsolationLease(
      next,
      await terminateSandbox(unit, command(state())),
      directory,
    );
  } finally {
    await rm(parent, { recursive: true, force: true });
    await rm(temporary, { recursive: true, force: true });
  }
});

it("refuses execution and concurrent recovery while an operator recovery owns the separate gate", async () => {
  const parent = await mkdtemp(path.join(tmpdir(), "bml-recovery-lock-test-")),
    directory = path.join(parent, "gate");
  try {
    await mkdir(directory + "-recovering", { mode: 0o700 });
    await expect(assertIsolationReady(directory)).rejects.toThrow("unresolved");
    await expect(
      recoverIsolation(parent, directory, command(state())),
    ).rejects.toThrow();
    await expect(lstat(directory + "-recovering")).resolves.toBeDefined();
    await rm(directory + "-recovering", { recursive: true });
    await expect(assertIsolationReady(directory)).resolves.toBeUndefined();
  } finally {
    await rm(parent, { recursive: true, force: true });
  }
});
