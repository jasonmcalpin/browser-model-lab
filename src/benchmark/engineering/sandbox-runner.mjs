// Defensive cooperative-module runner. This process is NOT an adversarial return-value oracle.
// Expected values stay in the host. Captured references resist ordinary monkey-patching,
// but unrestricted JavaScript can still forge a complete process report or terminate natively.
import { readFileSync } from "node:fs";
const input = JSON.parse(readFileSync(0, "utf8"));
const stringify = JSON.stringify;
const finite = Number.isFinite;
const text = String;
const write = process.stdout.write.bind(process.stdout);
const exit = process.exit.bind(process);
const define = Object.defineProperty;
const stdoutWrite = process.stdout.write;
const originalStringify = JSON.stringify;
let interfered = false;
const rejectExit = () => {
  interfered = true;
  throw Error("Unsupported process termination");
};
// These are supported-contract guards, not a security compartment.
define(process, "exit", {
  value: rejectExit,
  writable: false,
  configurable: false,
});
const modified = () =>
  interfered ||
  process.stdout.write !== stdoutWrite ||
  JSON.stringify !== originalStringify;
const encode = (report) =>
  stringify({ protocol: "bml-call-v2", ...report }, (_k, v) => {
    if (typeof v === "number" && !finite(v)) throw Error("Non-finite result");
    return v;
  });
const emit = (encoded) =>
  write("\nBML_RESULT:" + encoded + "\n", () => exit(0));
let report;
let phase = "load";
try {
  const module = await import("file:///workspace/" + input.file);
  phase = "contract";
  if (typeof module[input.export] !== "function")
    throw Error("Required export unavailable");
  phase = "call";
  const value = await module[input.export](...input.args);
  report = { ok: true, value: value === undefined ? null : value };
} catch (error) {
  report = { ok: false, phase, error: text(error) };
}
if (modified())
  report = {
    ok: false,
    phase: "interference",
    error: "Unsupported runner/process interference",
  };
try {
  // Serializing may itself execute submitted toJSON/getter code. Check guards again afterward.
  const encoded = encode(report);
  if (modified())
    emit(
      encode({
        ok: false,
        phase: "interference",
        error: "Unsupported serialization interference",
      }),
    );
  else emit(encoded);
} catch (error) {
  emit(
    encode({
      ok: false,
      phase: modified() ? "interference" : "serialize",
      error: text(error),
    }),
  );
}
