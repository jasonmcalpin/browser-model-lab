import { it, expect } from "vitest";
import { parseCallReport, callIntegrity } from "./resultProtocol";
const encode = (value: unknown) => "BML_RESULT:" + JSON.stringify(value) + "\n";
it("validates report shape and ambiguity without inventing authorship", () => {
  const good = { protocol: "bml-call-v2", ok: true, value: 4 };
  expect(parseCallReport(encode(good))).toMatchObject({
    status: "valid-unverified",
    output: { ok: true, value: 4 },
  });
  expect(callIntegrity.adversarialReturnProvenance).toBe("not-established");
  for (const s of [
    "",
    encode(good) + encode(good),
    'BML_RESULT:{"protocol":"bml-call-v2","ok":true,"ok":false,"value":4}\n',
    "BML_RESULT:garbage\n",
    encode({ ok: true, value: 4 }),
    encode({ ...good, extra: true }),
    encode({ protocol: "bml-call-v2", ok: false, phase: "call" }),
  ])
    expect(parseCallReport(s).status).toBe("invalid");
  expect(
    parseCallReport(
      encode({
        protocol: "bml-call-v2",
        ok: false,
        phase: "call",
        error: "application error",
      }),
    ).status,
  ).toBe("valid-unverified");
});

it("retains original parser error details without turning malformed protocol into a model verdict",()=>{
  expect(parseCallReport('BML_RESULT:{broken\n')).toMatchObject({status:"invalid",output:null,error:{name:"SyntaxError"}});
});
