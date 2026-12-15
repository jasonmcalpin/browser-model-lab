import { it, expect, vi } from "vitest";
import { EngineeringWorkspace } from "./workspace";
import * as isolation from "./isolation";
import { assess } from "./acceptance";
it("preserves completed checks and stops acceptance when sandbox cleanup is uncertain", async () => {
  const workspace = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  const mock = vi.spyOn(isolation, "isolatedCall").mockRejectedValue(
    Object.assign(new Error("RESOURCE_FAILURE: unknown cleanup"), {
      recoveryDirectory: "/declared/recovery",
      evidence: { cleanup: { status: "unknown" } },
    }),
  );
  try {
    const error = await assess(workspace, [
      {
        id: "exists",
        dimension: "architectural",
        primitive: "file",
        file: "a.mjs",
      },
      {
        id: "call",
        dimension: "functional",
        primitive: "call",
        file: "a.mjs",
        export: "a",
        expected: 1,
      },
      {
        id: "never",
        dimension: "functional",
        primitive: "call",
        file: "a.mjs",
        export: "a",
        expected: 1,
      },
    ]).then(
      () => {
        throw Error("Expected blocked acceptance");
      },
      (error) => error,
    );
    expect(error.partialAcceptance.map((r: any) => r.passed)).toEqual([
      true,
      null,
    ]);
    expect(error.partialAcceptance[1].status).toBe(
      "sandbox-cleanup-unresolved",
    );
    expect(mock).toHaveBeenCalledTimes(1);
  } finally {
    mock.mockRestore();
    await workspace.dispose();
  }
});

it("does not score evaluator I/O or unknown exceptions as demonstrated violations", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  try {
    for (const error of [
      Object.assign(
        new Error("snapshot read failed", {
          cause: new Error("disk unavailable"),
        }),
        { code: "EIO", classification: "storage-unavailable", retryable: true },
      ),
      new TypeError("evaluator bug"),
      Object.assign(new Error("DENIED: linked workspace path"), {
        classification: "model-failure",
      }),
    ]) {
      const mock = vi.spyOn(w, "snapshot").mockRejectedValueOnce(error);
      const r = await assess(w, [
        {
          id: "file",
          dimension: "functional",
          primitive: "file",
          file: "a.mjs",
        },
      ]);
      expect(r[0]?.passed).toBeNull();
      expect((r[0] as any).failure.original).toMatchObject({
        name: error.name,
        message: error.message,
      });
      if ("code" in error)
        expect((r[0] as any).failure.original).toMatchObject({
          code: "EIO",
          classification: "storage-unavailable",
          retryable: true,
          cause: { message: "disk unavailable" },
        });
      mock.mockRestore();
    }
    expect(
      (
        await assess(w, [
          {
            id: "next",
            dimension: "functional",
            primitive: "file",
            file: "a.mjs",
          },
        ])
      )[0]?.passed,
    ).toBe(true);
  } finally {
    await w.dispose();
  }
});
it("keeps missing baselines and unsupported/malformed predicates unmeasured", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  try {
    for (const check of [
      {
        id: "missing",
        dimension: "architectural",
        primitive: "unchanged-executable",
      },
      { id: "unknown", dimension: "functional", primitive: "unknown" },
      {
        id: "missing-text",
        dimension: "functional",
        primitive: "contains",
        file: "a.mjs",
      },
    ]) {
      const r = await assess(w, [check as any]);
      expect(r[0]?.passed).toBeNull();
      expect((r[0] as any).failure.classification).toBe("evaluator-failure");
    }
    const before = (await w.snapshot()).files;
    expect(
      (
        await assess(
          w,
          [
            {
              id: "known",
              dimension: "architectural",
              primitive: "unchanged-executable",
            },
          ],
          undefined,
          before,
        )
      )[0]?.passed,
    ).toBe(true);
  } finally {
    await w.dispose();
  }
});
it("retains evaluator and overlay cleanup causes without losing completed checks", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  const probe = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 2}",
  });
  const create = vi
    .spyOn(EngineeringWorkspace, "create")
    .mockResolvedValueOnce(probe);
  const read = vi.spyOn(probe, "snapshot").mockRejectedValueOnce(
    Object.assign(new Error("oracle probe unavailable"), {
      code: "EIO",
      classification: "probe-io",
    }),
  );
  const dispose = vi.spyOn(probe, "dispose").mockRejectedValueOnce(
    Object.assign(new Error("cleanup unavailable"), {
      code: "EACCES",
      classification: "probe-cleanup",
    }),
  );
  try {
    const e = await assess(w, [
      { id: "done", dimension: "functional", primitive: "file", file: "a.mjs" },
      {
        id: "probe",
        dimension: "functional",
        primitive: "file",
        file: "a.mjs",
        overlay: { "a.mjs": "x" },
      },
    ]).then(
      () => {
        throw Error("Expected unresolved cleanup");
      },
      (e) => e,
    );
    expect(e.partialAcceptance.map((r: any) => r.passed)).toEqual([true, null]);
    const result = e.partialAcceptance[1];
    expect(result.failure.original).toMatchObject({
      code: "EIO",
      classification: "probe-io",
    });
    expect(result.secondaryFailures[0].original).toMatchObject({
      code: "EACCES",
      classification: "probe-cleanup",
    });
  } finally {
    create.mockRestore();
    read.mockRestore();
    dispose.mockRestore();
    await probe.dispose();
    await w.dispose();
  }
});

it("distinguishes measured predicate violations from unrelated workspace invariant observations", async () => {
  const { symlink, unlink } = await import("node:fs/promises");
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  try {
    const missing = await assess(w, [
      {
        id: "file",
        dimension: "functional",
        primitive: "file",
        file: "missing.mjs",
      },
      {
        id: "entry",
        dimension: "functional",
        primitive: "call",
        file: "missing.mjs",
        export: "a",
        error: true,
      },
    ]);
    expect(missing.map((c) => c.passed)).toEqual([false, false]);
    expect(missing[1]?.status).toBe("demonstrated-call-contract-violation");
    await symlink("missing-target", w.root + "/unrelated-link");
    const [r] = await assess(w, [
      { id: "file", dimension: "functional", primitive: "file", file: "a.mjs" },
    ]);
    expect(r?.passed).toBeNull();
    expect(r?.invariantViolation).toMatchObject({
      scope: "workspace",
      passed: false,
      path: "unrelated-link",
      rule: "special-node",
    });
    await unlink(w.root + "/unrelated-link");
    expect(
      (
        await assess(w, [
          {
            id: "next",
            dimension: "functional",
            primitive: "file",
            file: "a.mjs",
          },
        ])
      )[0]?.passed,
    ).toBe(true);
  } finally {
    await w.dispose();
  }
});
it("preserves load/serialization uncertainty and distinguishes application exceptions and returned mismatches", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  const mock = vi.spyOn(isolation, "isolatedCall");
  try {
    for (const phase of ["load", "serialize"]) {
      mock.mockResolvedValueOnce({
        exitCode: 0,
        limited: false,
        protocol: { status: "valid-unverified" },
        output: { ok: false, phase, error: "original failure" },
      });
      const [r] = await assess(w, [
        {
          id: phase,
          dimension: "functional",
          primitive: "call",
          file: "a.mjs",
          export: "a",
          error: true,
        },
      ]);
      expect(r?.passed).toBeNull();
      expect(r?.failure.original).toEqual({ phase, error: "original failure" });
    }
    mock.mockRejectedValueOnce(
      Object.assign(new Error("executor unavailable"), {
        classification: "adapter-failure",
        code: "EIO",
      }),
    );
    expect(
      (
        await assess(w, [
          {
            id: "executor",
            dimension: "functional",
            primitive: "call",
            file: "a.mjs",
            export: "a",
            expected: 1,
          },
        ])
      )[0]?.passed,
    ).toBeNull();
    mock.mockResolvedValueOnce({
      exitCode: 0,
      limited: false,
      protocol: { status: "valid-unverified" },
      output: { ok: false, phase: "call", error: "application exception" },
    });
    expect(
      (
        await assess(w, [
          {
            id: "expected-error",
            dimension: "functional",
            primitive: "call",
            file: "a.mjs",
            export: "a",
            error: true,
          },
        ])
      )[0]?.passed,
    ).toBe(true);
    mock.mockResolvedValueOnce({
      exitCode: 0,
      limited: false,
      protocol: { status: "valid-unverified" },
      output: { ok: true, value: 2 },
    });
    expect(
      (
        await assess(w, [
          {
            id: "mismatch",
            dimension: "functional",
            primitive: "call",
            file: "a.mjs",
            export: "a",
            expected: 1,
          },
        ])
      )[0]?.passed,
    ).toBe(false);
  } finally {
    mock.mockRestore();
    await w.dispose();
  }
});
it("retains a primary evaluator error and cancellation reason with completed observations", async () => {
  const w = await EngineeringWorkspace.create({
      "a.mjs": "export function a(){return 1}",
    }),
    controller = new AbortController();
  const snapshot = w.snapshot.bind(w);
  const mock = vi
    .spyOn(w, "snapshot")
    .mockImplementationOnce(snapshot)
    .mockImplementationOnce(async () => {
      controller.abort(Object.freeze(new Error("caller abort reason")));
      throw Object.assign(new Error("primary IO failure"), { code: "EIO" });
    });
  try {
    const e = await assess(
      w,
      [
        {
          id: "first",
          dimension: "functional",
          primitive: "file",
          file: "a.mjs",
        },
        { id: "io", dimension: "functional", primitive: "file", file: "a.mjs" },
        {
          id: "never",
          dimension: "functional",
          primitive: "file",
          file: "a.mjs",
        },
      ],
      controller.signal,
    ).then(
      () => {
        throw Error("Expected cancellation");
      },
      (e) => e,
    );
    expect(e.partialAcceptance.map((r: any) => r.passed)).toEqual([true, null]);
    expect(e.evidence.acceptanceError).toMatchObject({
      message: "primary IO failure",
      code: "EIO",
    });
    expect(e.evidence.cancellation.message).toBe("caller abort reason");
  } finally {
    mock.mockRestore();
    await w.dispose();
  }
});
it("keeps overlay initialization failures and thrown non-Error values unmeasured", async () => {
  const w = await EngineeringWorkspace.create({
    "a.mjs": "export function a(){return 1}",
  });
  try {
    const create = vi
      .spyOn(EngineeringWorkspace, "create")
      .mockRejectedValueOnce(
        Object.assign(new Error("probe creation denied"), { code: "EACCES" }),
      );
    const [r] = await assess(w, [
      {
        id: "probe",
        dimension: "functional",
        primitive: "file",
        file: "a.mjs",
        overlay: { x: "x" },
      },
    ]);
    expect(r?.passed).toBeNull();
    expect(r?.failure.original.code).toBe("EACCES");
    create.mockRestore();
    const snapshot = vi.spyOn(w, "snapshot").mockRejectedValueOnce(undefined);
    expect(
      (
        await assess(w, [
          {
            id: "unknown",
            dimension: "functional",
            primitive: "file",
            file: "a.mjs",
          },
        ])
      )[0]?.passed,
    ).toBeNull();
    snapshot.mockRestore();
  } finally {
    await w.dispose();
  }
});

it("does not turn a measured pass into a failure when only probe disposal fails", async () => {
  const w = await EngineeringWorkspace.create({ "a.mjs": "x" }),
    probe = await EngineeringWorkspace.create({ "a.mjs": "x" });
  const create = vi
    .spyOn(EngineeringWorkspace, "create")
    .mockResolvedValueOnce(probe);
  const dispose = vi
    .spyOn(probe, "dispose")
    .mockRejectedValueOnce(
      Object.assign(new Error("cleanup failed"), { code: "EIO" }),
    );
  try {
    const error = await assess(w, [
      {
        id: "observed",
        dimension: "functional",
        primitive: "file",
        file: "a.mjs",
        overlay: {},
      },
    ]).then(
      () => {
        throw Error("Expected incomplete cleanup");
      },
      (e) => e,
    );
    expect(error.partialAcceptance[0].passed).toBe(true);
    expect(error.partialAcceptance[0].secondaryFailures[0].original.code).toBe(
      "EIO",
    );
  } finally {
    create.mockRestore();
    dispose.mockRestore();
    await probe.dispose();
    await w.dispose();
  }
});
