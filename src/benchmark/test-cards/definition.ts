import type { TestCard } from "./core.mjs";
/** A finite literal evidence slot, not an expression or executable template. */
export function groundedTask(card: TestCard, evidence: unknown): string {
  if (card.input.kind !== "legacy" || !card.input.task)
    throw new Error("HARNESS_FAILURE: grounded task definition missing");
  return card.input.task.replace("{{evidence}}", JSON.stringify(evidence));
}
