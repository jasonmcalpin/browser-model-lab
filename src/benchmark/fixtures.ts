import fixture from "../../generated/test-definitions/src/benchmark/fixtures/technical.json";
export const KANT_QUESTIONS: readonly string[] = fixture.KANT_QUESTIONS;
export const GROUNDED_EVIDENCE = fixture.GROUNDED_EVIDENCE;
export const PINNED_WIKIPEDIA_FIXTURE = { ...fixture.PINNED_WIKIPEDIA_FIXTURE,
  pages: fixture.PINNED_WIKIPEDIA_FIXTURE.pages as Readonly<Record<string, string>> };
