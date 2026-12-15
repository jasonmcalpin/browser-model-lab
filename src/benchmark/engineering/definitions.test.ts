import { it, expect } from "vitest";
import cardData from "../../../test-cards/builtin/engineering/ENG-evolution.json";
import {
  assertCard,
  resolveEngineering,
  preview,
  validateCard,
  digest,
} from "../test-cards/core.mjs";
import { previewTestRun } from "../test-cards/execution";
import { toolLoop } from "../controlledToolLoop";
import type { BenchmarkRuntimeClient } from "../runtimeClient";
it("validates ordered project definitions and excludes evaluator-owned checks from model preview", async () => {
  const card = assertCard(cardData);
  expect(card.input.kind).toBe("engineering");
  const view = JSON.stringify(preview(card));
  expect(view).toContain("S9-extension");
  expect(view).not.toContain("definition-only-change");
  expect(view).not.toContain("replaceable-render");
  const renamed = structuredClone(card);
  renamed.id = "ENG-user-authored";
  expect(assertCard(renamed).id).toBe("ENG-user-authored");
  expect(await digest(card)).not.toBe(await digest(renamed));
  const invalid = structuredClone(card);
  if (invalid.input.kind !== "engineering") throw Error("fixture");
  invalid.input.stages[1]!.id = invalid.input.stages[0]!.id;
  expect(validateCard(invalid)).toContain(
    "Engineering stage IDs must be unique",
  );
  const unsupported = await previewTestRun({
    selection: { cards: [card], ids: [card.id] },
    budget: 512,
    purpose: "discovery",
    runtime: "browser",
  });
  expect(unsupported.knownIncompatibilities.join(" ")).toContain(
    "Node workspace isolation",
  );
});
it("granted batches retain per-call authorization and do not bypass invocation limits", async () => {
  let turn = 0,
    executed = 0;
  const messages: unknown[] = [];
  const client = {
    generate: async (r: unknown) => {
      messages.push(r);
      return turn++
        ? {
            raw: "done",
            final: "done",
            turn: { type: "final", answer: "done" },
            metrics: {
              generatedTokens: 1,
              generationMs: 1,
              tokensPerSecond: 1,
              termination: "EOS",
            },
          }
        : {
            raw: "",
            final: "",
            toolHistoryCalls: [
              { id: "a", name: "allowed", arguments: {} },
              { id: "b", name: "denied", arguments: {} },
              { id: "c", name: "allowed", arguments: {} },
            ],
            metrics: {
              generatedTokens: 1,
              generationMs: 1,
              tokensPerSecond: 1,
              termination: "EOS",
            },
          };
    },
    cancel() {},
  } as unknown as BenchmarkRuntimeClient;
  const loop = await toolLoop(
    client,
    "controlled fixture",
    ["allowed"],
    "fixture",
    256,
    [],
    3,
    {
      maxToolInvocations: 2,
      port: {
        maxInvocations: 2,
        system: "fixture",
        definitions: [
          {
            name: "allowed",
            description: "fixture",
            inputSchema: {
              type: "object",
              properties: {},
              required: [],
              additionalProperties: false,
            },
          },
        ],
        execute: async (call) => {
          executed++;
          return {
            receipt: { tool: call.tool, ok: true, result: "ok" },
            executed: true,
          };
        },
      },
    },
  );
  expect(executed).toBe(1);
  expect(loop.receipts.map((r) => r.ok)).toEqual([true, false, false]);
  expect(loop.counts.attemptedInvocations).toBe(3);
  expect(JSON.stringify(messages[1])).toContain("toolCallId");
});

it("rejects ambiguous per-stage check identities before execution", () => {
  const c = assertCard(structuredClone(cardData));
  if (c.input.kind !== "engineering") throw Error("fixture");
  c.input.stages[0]!.checks.push(
    structuredClone(c.input.stages[0]!.checks[0]!),
  );
  expect(validateCard(c)).toContain(
    "Engineering check IDs must be unique within each stage and visibility",
  );
});

it("refuses engineering qualification when adversarial result provenance is unavailable", async () => {
  const card = assertCard(cardData);
  const result = await previewTestRun({selection:{cards:[card],ids:[card.id]},budget:512,purpose:"qualification",runtime:"node"});
  expect(JSON.stringify(result)).toContain("cooperative-only result provenance");
});
