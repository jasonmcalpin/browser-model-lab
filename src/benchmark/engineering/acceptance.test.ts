import { it, expect, vi } from "vitest";
import { EngineeringWorkspace } from "./workspace";
import * as isolation from "./isolation";
import { assess } from "./acceptance";
it("preserves completed checks and stops acceptance when sandbox cleanup is uncertain", async () => {
  const workspace = await EngineeringWorkspace.create({"a.mjs":"export function a(){return 1}"});
  const mock = vi.spyOn(isolation,"isolatedCall").mockRejectedValue(Object.assign(new Error("RESOURCE_FAILURE: unknown cleanup"),{recoveryDirectory:"/declared/recovery",evidence:{cleanup:{status:"unknown"}}}));
  try {
    const error = await assess(workspace,[
      {id:"exists",dimension:"architectural",primitive:"file",file:"a.mjs"},
      {id:"call",dimension:"functional",primitive:"call",file:"a.mjs",export:"a",expected:1},
      {id:"never",dimension:"functional",primitive:"call",file:"a.mjs",export:"a",expected:1},
    ]).then(()=>{throw Error("Expected blocked acceptance")}, error=>error);
    expect(error.partialAcceptance.map((r:any)=>r.passed)).toEqual([true,null]);
    expect(error.partialAcceptance[1].status).toBe("sandbox-cleanup-unresolved");
    expect(mock).toHaveBeenCalledTimes(1);
  } finally {mock.mockRestore();await workspace.dispose();}
});
