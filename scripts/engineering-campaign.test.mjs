import { strict as assert } from "node:assert";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { checkEngineeringCampaign, engineeringCampaigns } from "./engineering-campaign.mjs";

test("supplemental campaign selection stays separate and frozen inputs fail closed", () => {
  const root = mkdtempSync(path.join(tmpdir(), "bml-campaign-"));
  try {
    mkdirSync(path.join(root, "experiment"));
    const definition = {revision:"supplemental-v1", groups:[{plans:["supplemental-none"]}]};
    writeFileSync(path.join(root,"experiment/campaign.json"),JSON.stringify(definition));
    assert.equal(engineeringCampaigns(root,"experiment/campaign.json")[0].definition.revision,"supplemental-v1");
    assert.throws(()=>engineeringCampaigns(root,"../campaign.json"), /path|escape|repository|traversal/i);
    writeFileSync(path.join(root,"experiment/input.json"),"original");
    const manifest = {schemaVersion:1, revision:"supplemental-v1", plans:[{id:"supplemental-none"}],
      files:{"experiment/input.json":createHash("sha256").update("original").digest("hex")}};
    writeFileSync(path.join(root,"experiment/freeze.json"),JSON.stringify(manifest));
    assert.equal(checkEngineeringCampaign(root,"experiment/freeze.json","supplemental-none").revision,"supplemental-v1");
    assert.throws(()=>checkEngineeringCampaign(root,"experiment/freeze.json","historical-plan"),/outside frozen/);
    writeFileSync(path.join(root,"experiment/input.json"),"modified");
    assert.throws(()=>checkEngineeringCampaign(root,"experiment/freeze.json"),/Frozen engineering input changed/);
    manifest.revision="";
    writeFileSync(path.join(root,"experiment/freeze.json"),JSON.stringify(manifest));
    assert.throws(()=>checkEngineeringCampaign(root,"experiment/freeze.json"),/Invalid engineering/);
  } finally {rmSync(root,{recursive:true,force:true});}
});
