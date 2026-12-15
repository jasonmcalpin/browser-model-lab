import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  lstat,
  writeFile,
  unlink,
  rm,
  open,
} from "node:fs/promises";
import { constants } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const exec = promisify(execFile);
const startToken = (text: string) =>
  text
    .slice(text.lastIndexOf(")") + 1)
    .trim()
    .split(/\s+/)[19];
import { assertIsolationReady } from "./lifecycle";
import policy from "../../../gauntlets/engineering/policy.json";
export const hash = (v: unknown) =>
  createHash("sha256")
    .update(typeof v === "string" ? v : JSON.stringify(v))
    .digest("hex");
/** Only observed filesystem facts produce this type; message prefixes never establish a violation. */
export class WorkspaceInvariantViolation extends Error {
  readonly classification = "workspace-invariant-violation";
  constructor(
    readonly rule: string,
    readonly path: string,
    message: string,
  ) {
    super(message);
    this.name = "WorkspaceInvariantViolation";
  }
}
export function assertWorkspacePath(
  relative: unknown,
): asserts relative is string {
  if (
    typeof relative !== "string" ||
    !relative ||
    relative.length > 160 ||
    relative.includes("\\") ||
    relative.startsWith("/") ||
    relative.split("/").length > policy.maxPathDepth ||
    relative
      .split("/")
      .some(
        (x) =>
          !x ||
          x === "." ||
          x === ".." ||
          ["__proto__", "constructor", "prototype"].includes(x),
      ) ||
    !/^[-A-Za-z0-9_. /]+$/.test(relative)
  )
    throw Error("DENIED: invalid workspace path");
}
/** Sequential tools only. Untrusted execution receives a read-only bind of this tree. */
export class EngineeringWorkspace {
  private constructor(
    readonly root: string,
    readonly initial: Record<string, string>,
    readonly sessionRoot: string,
  ) {}
  static async create(
    files: Record<string, string>,
    directories: readonly string[] = [],
  ) {
    const session = await mkdtemp(path.join(tmpdir(), "bml-engineering-"));
    try {
      const project = path.join(session, "project");
      await mkdir(project);
      const lease = {
        schemaVersion: 1,
        kind: "bml-engineering-workspace",
        ownerPid: process.pid,
        ownerStart: startToken(await readFile("/proc/self/stat", "utf8")),
        createdAt: new Date().toISOString(),
      };
      await writeFile(
        path.join(session, "lease.json"),
        JSON.stringify(lease) + "\n",
        { flag: "wx" },
      );
      const w = new EngineeringWorkspace(
        project,
        structuredClone(files),
        session,
      );
      for (const d of directories) await w.file(d + "/placeholder", true);
      for (const [p, c] of Object.entries(files)) await w.write(p, c);
      return w;
    } catch (error) {
      try {
        await rm(session, { recursive: true, force: true });
      } catch (cleanup) {
        throw new AggregateError(
          [error, cleanup],
          "Workspace creation and cleanup failed",
          { cause: error },
        );
      }
      throw error;
    }
  }
  async file(relative: string, create = false) {
    assertWorkspacePath(relative);
    let current = this.root;
    const parts = relative.split("/");
    for (let i = 0; i < parts.length; i++) {
      current = path.join(current, parts[i]!);
      try {
        const stat = await lstat(current);
        if (stat.isSymbolicLink() || (stat.nlink > 1 && !stat.isDirectory()))
          throw new WorkspaceInvariantViolation(
            "linked-path",
            relative,
            "DENIED: linked workspace path",
          );
        if (i < parts.length - 1 && !stat.isDirectory())
          throw new WorkspaceInvariantViolation(
            "non-directory-parent",
            relative,
            "DENIED: parent is not a directory",
          );
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
        if (i < parts.length - 1 && create) {
          if (
            (await this.snapshot()).directories.length >= policy.maxDirectories
          )
            throw Error("RESOURCE_FAILURE: directory ceiling");
          await mkdir(current);
        } else if (i < parts.length - 1) throw e;
      }
    }
    return current;
  }
  async snapshot() {
    const files: Record<string, string> = Object.create(null);
    const directories: string[] = [];
    const visit = async (dir: string) => {
      for (const e of (
        await readdir(path.join(this.root, dir), { withFileTypes: true })
      ).sort((a, b) => a.name.localeCompare(b.name))) {
        const rel = dir ? dir + "/" + e.name : e.name;
        if (e.isSymbolicLink() || (!e.isFile() && !e.isDirectory()))
          throw new WorkspaceInvariantViolation(
            "special-node",
            rel,
            "DENIED: special workspace node",
          );
        if (e.isDirectory()) {
          directories.push(rel);
          if (directories.length > policy.maxDirectories)
            throw Error("RESOURCE_FAILURE: directory ceiling");
          await visit(rel);
        } else {
          const file = await this.file(rel),
            stat = await lstat(file);
          if (stat.size > policy.maxFileBytes)
            throw Error("RESOURCE_FAILURE: file ceiling");
          files[rel] = await readFile(file, "utf8");
        }
      }
    };
    await visit("");
    if (
      Object.keys(files).length > policy.maxFiles ||
      Object.values(files).reduce((s, v) => s + Buffer.byteLength(v), 0) >
        policy.maxWorkspaceBytes
    )
      throw Error("RESOURCE_FAILURE: workspace ceiling");
    return { files, directories, digest: hash({ files, directories }) };
  }
  async read(p: string) {
    const f = await this.file(p);
    const st = await lstat(f);
    if (!st.isFile() || st.size > policy.maxFileBytes)
      throw Error("DENIED: not a bounded file");
    const handle = await open(f, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      return await handle.readFile("utf8");
    } finally {
      await handle.close();
    }
  }
  async write(p: string, c: string) {
    if (typeof c !== "string" || Buffer.byteLength(c) > policy.maxFileBytes)
      throw Error("RESOURCE_FAILURE: file ceiling");
    const before = await this.snapshot(),
      next = { ...before.files, [p]: c };
    if (
      Object.keys(next).length > policy.maxFiles ||
      Object.values(next).reduce((s, v) => s + Buffer.byteLength(v), 0) >
        policy.maxWorkspaceBytes
    )
      throw Error("RESOURCE_FAILURE: workspace ceiling");
    await writeFile(await this.file(p, true), c, {
      flag:
        constants.O_NOFOLLOW |
        constants.O_WRONLY |
        constants.O_CREAT |
        constants.O_TRUNC,
    });
  }
  async remove(p: string) {
    await unlink(await this.file(p));
  }
  async diff(baseline: Record<string, string> = this.initial) {
    const { files } = await this.snapshot();
    return [...new Set([...Object.keys(baseline), ...Object.keys(files)])]
      .filter((p) => files[p] !== baseline[p])
      .map((p) => ({
        path: p,
        before: baseline[p] ?? null,
        after: files[p] ?? null,
        kind: p.endsWith(".json")
          ? "definition"
          : p.endsWith(".mjs")
            ? "executable"
            : "other",
      }));
  }
  async dispose() {
    await rm(this.sessionRoot, { recursive: true, force: true });
  }
  static async recoverAbandoned(evidenceDirectory: string) {
    await assertIsolationReady();
    const active = await exec(
      "systemctl",
      [
        "--user",
        "list-units",
        "--state=active,activating,deactivating",
        "--no-legend",
        "--plain",
        "bml-engineering-*.service",
      ],
      { timeout: 10000 },
    );
    if (active.stdout.trim())
      throw Error(
        "Recovery refused while experimental execution units are active",
      );
    const recovered = [];
    await mkdir(evidenceDirectory, { recursive: true });
    for (const name of await readdir(tmpdir())) {
      if (!/^bml-engineering-[A-Za-z0-9]+$/.test(name)) continue;
      const session = path.join(tmpdir(), name),
        leasePath = path.join(session, "lease.json");
      try {
        const st = await lstat(session);
        if (
          !st.isDirectory() ||
          st.isSymbolicLink() ||
          st.uid !== process.getuid?.()
        )
          continue;
        const ls = await lstat(leasePath);
        if (
          !ls.isFile() ||
          ls.isSymbolicLink() ||
          ls.nlink !== 1 ||
          ls.size > 4096
        )
          continue;
        const lease = JSON.parse(await readFile(leasePath, "utf8"));
        if (
          lease.schemaVersion !== 1 ||
          lease.kind !== "bml-engineering-workspace" ||
          !Number.isSafeInteger(lease.ownerPid) ||
          lease.ownerPid < 1 ||
          typeof lease.ownerStart !== "string"
        )
          continue;
        try {
          const current = startToken(
            await readFile("/proc/" + lease.ownerPid + "/stat", "utf8"),
          );
          if (current === lease.ownerStart) continue;
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        }
        const workspace = new EngineeringWorkspace(
            path.join(session, "project"),
            {},
            session,
          ),
          snapshot = await workspace.snapshot();
        const file = path.join(
          evidenceDirectory,
          "engineering-recovery-" + Date.now() + "-" + randomUUID() + ".jsonl",
        );
        const handle = await open(file, "wx");
        try {
          await handle.writeFile(
            JSON.stringify({
              event: "engineering-workspace-recovery",
              sessionId: name,
              lease,
              snapshot,
              completionStatus: "partial-crash-recovery",
              qualification: false,
            }) + "\n",
          );
          await handle.sync();
        } finally {
          await handle.close();
        }
        await workspace.dispose();
        recovered.push({ sessionId: name, evidence: file });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
    return recovered;
  }
}
