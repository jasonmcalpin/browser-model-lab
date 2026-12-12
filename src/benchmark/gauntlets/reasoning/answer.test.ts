import { expect, it } from "vitest";
import { generateFixture } from "./fixtures";
import { scoreReasoning, scoreGeneration, referenceAnswer } from "./validators";
import { selectReasoningAnswer } from "./answer";
import type { GenerationResult } from "../../types";
import { reasoningTrialOutcome } from "./aggregation";

it("preserves mean trajectory credit, all-stage passing and critical-failure precedence", () => {
  const fixture = generateFixture("AR-2-1");
  const full = scoreReasoning(
    fixture,
    JSON.stringify(referenceAnswer(fixture)),
  );
  expect(
    reasoningTrialOutcome([full, { ...full, score: 60, passed: false }]),
  ).toEqual({ score: 80, passed: false });
  expect(
    reasoningTrialOutcome([full, { ...full, critical: ["invariant"] }]),
  ).toEqual({ score: 0, passed: false });
  expect(() => reasoningTrialOutcome([])).toThrow(/unmeasured/);
});

it("does not score a proposal that is present only in raw or reasoning output", () => {
  const fixture = generateFixture("AR-2-1");
  const raw = JSON.stringify(referenceAnswer(fixture));
  const result = {
    raw,
    final: "",
    metrics: {
      generatedTokens: 10,
      generationMs: 1,
      tokensPerSecond: 10000,
      termination: "TOKEN_LIMIT",
    },
    providerResponse: { status: "success", text: "", reasoning: { text: raw } },
  } as unknown as GenerationResult;
  expect(scoreGeneration(fixture, result)).toMatchObject({
    score: 0,
    passed: false,
    classification: "invalid-answer-format",
  });
});

it("scores a complete verified proposal independently of a surrounding explanation", () => {
  const fixture = generateFixture("AR-2-1");
  const proposal = JSON.stringify(referenceAnswer(fixture));
  expect(scoreReasoning(fixture, proposal).score).toBe(100);
  expect(
    scoreReasoning(
      fixture,
      "Solution:\n```json\n" +
        proposal +
        "\n```\nThe time intervals [0,1) and [1,3) satisfy the dependencies.",
    ).score,
  ).toBe(100);
  expect(scoreReasoning(fixture, "```json\n" + proposal).score).toBe(100);
  expect(
    scoreReasoning(
      fixture,
      "The proposed schedule is:\n" +
        proposal +
        "\nThis is the complete proposal.",
    ).score,
  ).toBe(100);
});

it("records format adherence separately and preserves JSON string escaping", () => {
  const proposal = {
    note: 'A brace }, an escaped "quote" and literal ``` markers',
    nested: { values: [1, 2] },
  };
  const text = JSON.stringify(proposal);
  expect(selectReasoningAnswer(text)).toEqual({
    answer: proposal,
    format: { selection: "bare-object", strictJson: true },
  });
  expect(selectReasoningAnswer("Answer:\n" + text + "\nEnd.")).toEqual({
    answer: proposal,
    format: { selection: "single-embedded-object", strictJson: false },
  });
  expect(
    selectReasoningAnswer("```json\n" + text + "\n```\nNotes.").format,
  ).toEqual({
    selection: "single-fenced-object",
    strictJson: false,
    wrapperComplete: true,
  });
  expect(selectReasoningAnswer("```json\n" + text)).toEqual({
    answer: proposal,
    format: {
      selection: "single-fenced-object",
      strictJson: false,
      wrapperComplete: false,
    },
  });
  for (const invalid of [
    "[]",
    "null",
    '"string"',
    "",
    "Prefix [" + text + "]",
    "```json\n" + text + "\n```\n" + text,
  ])
    expect(selectReasoningAnswer(invalid).answer, invalid).toBeUndefined();
});

it("does not select one convenient answer from ambiguous or incomplete proposals", () => {
  const fixture = generateFixture("AR-2-1"),
    proposal = JSON.stringify(referenceAnswer(fixture));
  for (const text of [
    proposal + "\n" + proposal,
    "```json\n" + proposal + "\n```\n```json\n" + proposal + "\n```",
    proposal + '\n{"status":',
    '[{ "status": "infeasible" }]',
    "```json\n" + proposal.slice(0, -1),
  ]) {
    expect(scoreReasoning(fixture, text).classification, text).toBe(
      "invalid-answer-format",
    );
  }
});

it("ignores non-JSON set notation in prose without choosing among JSON proposals", () => {
  const fixture = generateFixture("AR-2-1");
  const proposal = JSON.stringify(referenceAnswer(fixture));
  expect(scoreReasoning(fixture, "```json\n" + proposal + "\n```\nDependencies T1≻{T2,T3} and T4≻{T5,T6} are satisfied.").score).toBe(100);
  expect(scoreReasoning(fixture, proposal + '\n{"status": }').classification).toBe("invalid-answer-format");
});
