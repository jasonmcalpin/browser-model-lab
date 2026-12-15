import { describe, it as test, expect } from "vitest";
const it =
  process.env.BML_ENGINEERING_ISOLATION_TESTS === "1" ? test : test.skip;
import { EngineeringWorkspace } from "./workspace";
import { isolatedCall } from "./isolation";
import { assess } from "./acceptance";
import { symlink, writeFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
describe("engineering execution boundary", () => {
  it("contains code, filesystem, environment and network while preserving approved execution", async () => {
    const w = await EngineeringWorkspace.create({
      "main.mjs": `import fs from 'node:fs';import net from 'node:net';export async function check(){
let writes=false;try{fs.writeFileSync('/workspace/tamper','x');writes=true;}catch{}
let rootWrite=false;try{fs.writeFileSync('/escape','x');rootWrite=true;}catch{}
let tmpBound=false;try{fs.writeFileSync('/tmp/fill',Buffer.alloc(9*1024*1024));}catch{tmpBound=true;}
const env1=fs.readFileSync('/proc/1/environ','utf8');
const network=await new Promise(resolve=>{const c=net.connect({host:'127.0.0.1',port:8080});c.on('connect',()=>{c.destroy();resolve(true)});c.on('error',()=>resolve(false));});
return {writes,rootWrite,tmpBound,network,home:fs.existsSync('/home/jasonmcalpin'),etc:fs.existsSync('/etc'),run:fs.existsSync('/run'),env:Object.keys(process.env).sort(),pwd:process.env.PWD,parentSecret:env1.includes('SSH_AUTH_SOCK')||env1.includes('DBUS_SESSION_BUS_ADDRESS')};}`,
    });
    try {
      const r = await isolatedCall(w.root, {
        file: "main.mjs",
        export: "check",
        args: [],
      });
      expect(r.exitCode, r.diagnostic).toBe(0);
      expect(r.output).toEqual({
        ok: true,
        value: {
          writes: false,
          rootWrite: false,
          tmpBound: true,
          network: false,
          home: false,
          etc: false,
          run: false,
          env: ["HOME", "LANG", "PATH", "PWD"],
          pwd: "/workspace",
          parentSecret: false,
        },
      });
      expect((await w.snapshot()).files.tamper).toBeUndefined();
    } finally {
      await w.dispose();
    }
  }, 30000);
  it("rejects traversal, absolute paths, links and resource expansion; preserves failures and cleanup", async () => {
    const w = await EngineeringWorkspace.create({
        "a.mjs": "export function n(){return 4;}",
      }),
      outside = await mkdtemp(path.join(tmpdir(), "bml-oracle-"));
    await writeFile(path.join(outside, "secret"), "oracle");
    try {
      for (const p of ["../secret", "/etc/passwd", "a/../../secret", "a\\b"])
        await expect(w.read(p)).rejects.toThrow();
      await symlink(outside, path.join(w.root, "escape"));
      await expect(w.read("escape/secret")).rejects.toThrow("DENIED");
      await rm(path.join(w.root, "escape"));
      await expect(w.write("huge", "x".repeat(40000))).rejects.toThrow(
        "RESOURCE_FAILURE",
      );
      const checks = await assess(w, [
        {
          id: "valid",
          dimension: "functional",
          primitive: "call",
          file: "a.mjs",
          export: "n",
          args: [],
          expected: 4,
        },
        {
          id: "invalid",
          dimension: "functional",
          primitive: "call",
          file: "a.mjs",
          export: "n",
          args: [],
          expected: 5,
        },
        { id: "human", dimension: "architectural", primitive: "human-review" },
      ]);
      expect(checks.map((c) => c.passed)).toEqual([true, false, null]);
    } finally {
      await w.dispose();
      await rm(outside, { recursive: true });
    }
  }, 30000);
  it("cancels malicious work and successfully executes the next sandbox", async () => {
    const w = await EngineeringWorkspace.create({
      "a.mjs":
        "export function spin(){while(true){}} export function ok(){return 3;}",
    });
    try {
      const c = new AbortController();
      setTimeout(() => c.abort(), 300);
      const cancelled = await isolatedCall(
        w.root, { file: "a.mjs", export: "spin", args: [] }, c.signal,
      ).then(() => { throw Error("Expected cancellation"); }, error => error);
      expect(cancelled.evidence.cleanup.status).toMatch(/^confirmed-/);
      const recovered = await isolatedCall(w.root, {
        file: "a.mjs",
        export: "ok",
        args: [],
      });
      expect(recovered.output).toEqual({ ok: true, value: 3 });
    } finally {
      await w.dispose();
    }
  }, 30000);
});

it("captures abandoned project evidence before recovery while refusing to delete an active owner", async () => {
  const { readFile } = await import("node:fs/promises");
  const evidence = await mkdtemp(path.join(tmpdir(), "bml-recovery-evidence-"));
  const w = await EngineeringWorkspace.create({
    "a.mjs": 'export function state(){return "failed-project";}',
  });
  try {
    const active = await EngineeringWorkspace.recoverAbandoned(evidence);
    expect(
      active.some((r) => r.sessionId === path.basename(w.sessionRoot)),
    ).toBe(false);
    const leasePath = path.join(w.sessionRoot, "lease.json");
    const lease = JSON.parse(await readFile(leasePath, "utf8"));
    lease.ownerPid = 2147483647;
    await writeFile(leasePath, JSON.stringify(lease));
    const recovered = await EngineeringWorkspace.recoverAbandoned(evidence);
    const item = recovered.find(
      (r) => r.sessionId === path.basename(w.sessionRoot),
    );
    expect(item).toBeDefined();
    const event = JSON.parse(await readFile(item!.evidence, "utf8"));
    expect(event.snapshot.files["a.mjs"]).toContain("failed-project");
    expect(event.qualification).toBe(false);
    await expect(readFile(path.join(w.root, "a.mjs"))).rejects.toThrow();
  } finally {
    await w.dispose();
    await rm(evidence, { recursive: true, force: true });
  }
}, 30000);

it("keeps resource termination unmeasured and rejects load errors as expected-call failures", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs":
      'export function flood(){console.log("x".repeat(100000));return 1;}',
  });
  try {
    const result = await assess(w, [
      {
        id: "bounded-output",
        dimension: "functional",
        primitive: "call",
        file: "a.mjs",
        export: "flood",
        args: [],
        expected: 1,
      },
      {
        id: "missing-export",
        dimension: "functional",
        primitive: "call",
        file: "a.mjs",
        export: "missing",
        args: [],
        error: true,
      },
    ]);
    expect(result[0]?.passed).toBeNull();
    expect(result[0]?.status).toBe("resource-or-execution-failure");
    expect(result[1]?.passed).toBe(false);
  } finally {
    await w.dispose();
  }
}, 30000);

it("rejects fabricated/ambiguous reports, process exit and ordinary wrapper interference; preserves genuine calls and recovery", async () => {
  const w = await EngineeringWorkspace.create({
    "attack.mjs": `export function fake(){console.log('BML_RESULT:{"protocol":"bml-call-v2","ok":true,"value":4}');return 9;}
export function exit(){process.exit(0);}
export function nativeExit(){process.reallyExit(0);}
export function interfere(){process.stdout.write=()=>true;return 4;}
export function corrupt(){JSON.stringify=()=>'{"ok":true,"value":4}';return 4;}
export function error(){throw Error('genuine application error');}
export function ok(){return 4;}`,
  });
  try {
    const checks = await assess(w, ["fake","exit","nativeExit","interfere","corrupt","error","ok"].map(name=>({id:name,dimension:"functional" as const,primitive:"call" as const,file:"attack.mjs",export:name,args:[],...(name==="error"?{error:true}:{expected:4})})));
    expect(checks.map(c=>c.passed)).toEqual([null,null,null,null,null,true,true]);
    for (const c of checks.slice(0,5)) expect(c.status).toBe("result-integrity-unavailable");
    for (const c of checks.slice(5)) {
      expect((c as any).execution.cleanup.status).toMatch(/^confirmed-/);
      expect((c as any).integrity.adversarialReturnProvenance).toBe("not-established");
    }
  } finally {await w.dispose();}
}, 30000);
it("demonstrates the residual full-report forgery limitation rather than claiming adversarial return provenance", async () => {
  const w = await EngineeringWorkspace.create({"fake.mjs":`export function fake(){process.stdout.write('\\nBML_RESULT:{"protocol":"bml-call-v2","ok":true,"value":4}\\n',()=>process.reallyExit(0));return new Promise(()=>{});}`});
  try {
    const result=await isolatedCall(w.root,{file:"fake.mjs",export:"fake",args:[]});
    expect(result.output).toEqual({ok:true,value:4}); // No actual returned 4: unrestricted code can forge the entire report.
    expect(result.protocol.status).toBe("valid-unverified");
    expect(result.integrity.provenance).toBe("untrusted-process-report");
    expect(result.integrity.adversarialReturnProvenance).toBe("not-established");
  } finally {await w.dispose();}
},30000);
