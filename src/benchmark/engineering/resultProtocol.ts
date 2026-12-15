/** This validates syntax, not the authorship of a report from an untrusted process. */
export const callIntegrity = {
  revision: "engineering-call-observation-v3",
  failureSemantics: "measured-predicates-only",
  threatModel: "cooperative-module",
  provenance: "untrusted-process-report",
  adversarialReturnProvenance: "not-established",
  authority:
    "host owns expected values and comparison; process reports values/exceptions",
} as const;
export function parseCallReport(output: string) {
  const records = output
    .split("\n")
    .filter((line) => line.startsWith("BML_RESULT:"));
  if (records.length !== 1)
    return {
      status: "invalid" as const,
      reason: "Expected exactly one result record",
      output: null,
    };
  try {
    const raw = records[0]!.slice(11);
    const value = JSON.parse(raw);
    // Canonical encoding also rejects duplicate keys, whitespace ambiguity and alternate numeric encodings.
    if (
      JSON.stringify(value) !== raw ||
      !value ||
      Array.isArray(value) ||
      typeof value !== "object"
    )
      throw Error("Noncanonical record");
    const keys = Object.keys(value).sort().join(",");
    if (value.protocol !== "bml-call-v2" || typeof value.ok !== "boolean")
      throw Error("Wrong protocol");
    if (value.ok) {
      if (keys !== "ok,protocol,value") throw Error("Invalid returned value");
    } else if (
      keys !== "error,ok,phase,protocol" ||
      typeof value.error !== "string" ||
      !["load", "contract", "call", "serialize", "interference"].includes(
        value.phase,
      )
    )
      throw Error("Invalid exception report");
    const { protocol: _protocol, ...report } = value;
    return {
      status:
        value.phase === "interference"
          ? ("interference" as const)
          : ("valid-unverified" as const),
      output: report,
      reason: null,
    };
  } catch (error) {
    return {
      error: {name:error instanceof Error ? error.name : typeof error,message:error instanceof Error ? error.message.slice(0,4096) : String(error).slice(0,4096)},
      status: "invalid" as const,
      reason: "Invalid or ambiguous result protocol",
      output: null,
    };
  }
}
