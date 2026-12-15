// Trusted protocol wrapper, NOT an acceptance oracle. Expected values never enter this process.
import { readFileSync } from "node:fs";
const input = JSON.parse(readFileSync(0, "utf8"));
const emit = (value) =>
  process.stdout.write(
    "\nBML_RESULT:" +
      JSON.stringify(value, (_k, v) => {
        if (typeof v === "number" && !Number.isFinite(v))
          throw Error("Non-finite result");
        return v;
      }) +
      "\n",
  );
let module;
try {
  module = await import("file:///workspace/" + input.file);
} catch (error) {
  emit({ ok: false, phase: "load", error: String(error) });
  process.exit(0);
}
if (typeof module[input.export] !== "function") {
  emit({ ok: false, phase: "contract", error: "Required export unavailable" });
  process.exit(0);
}
let value;
try {
  value = await module[input.export](...input.args);
} catch (error) {
  emit({ ok: false, phase: "call", error: String(error) });
  process.exit(0);
}
try {
  emit({ ok: true, value: value === undefined ? null : value });
} catch (error) {
  emit({ ok: false, phase: "serialize", error: String(error) });
}
