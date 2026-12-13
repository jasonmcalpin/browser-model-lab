import type { Rule, TestCard } from "../test-cards/core.mjs";
export function ConversationEditor({
  card,
  onChange,
}: {
  card: TestCard;
  onChange: (card: TestCard) => void;
}) {
  if (card.input.kind !== "conversation")
    return (
      <p>
        This test uses a specialized finite driver. Edit its preserved
        scenario/generator fields in the JSON editor; the schema constrains
        supported bindings and parameters.
      </p>
    );
  const input = card.input;
  const replaceRule = (index: number, patch: Partial<Rule>) =>
    onChange({
      ...card,
      scoring: {
        ...card.scoring,
        rules: card.scoring.rules.map((r, i) =>
          i === index ? { ...r, ...patch } : r,
        ),
      },
    });
  return (
    <>
      <fieldset>
        <legend>Conversation and source records</legend>
        <label>
          <input
            type="checkbox"
            checked={input.history ?? false}
            onChange={(e) =>
              onChange({
                ...card,
                input: { ...input, history: e.target.checked },
              })
            }
          />
          Carry assistant replies into following turns
        </label>
        {input.turns.map((turn, t) => (
          <fieldset key={t}>
            <legend>Turn {t + 1}</legend>
            {turn.map((m, i) => (
              <div key={i}>
                <label>
                  Message role
                  <select
                    aria-label="Message role"
                    value={m.role}
                    onChange={(e) =>
                      onChange({
                        ...card,
                        input: {
                          ...input,
                          turns: input.turns.map((row, n) =>
                            n === t
                              ? row.map((v, j) =>
                                  j === i
                                    ? {
                                        ...v,
                                        role: e.target.value as typeof m.role,
                                      }
                                    : v,
                                )
                              : row,
                          ),
                        },
                      })
                    }
                  >
                    {["system", "user", "assistant"].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Message content
                  <textarea
                    aria-label="Message content"
                    value={m.content}
                    onChange={(e) =>
                      onChange({
                        ...card,
                        input: {
                          ...input,
                          turns: input.turns.map((row, n) =>
                            n === t
                              ? row.map((v, j) =>
                                  j === i
                                    ? { ...v, content: e.target.value }
                                    : v,
                                )
                              : row,
                          ),
                        },
                      })
                    }
                  />
                </label>
              </div>
            ))}
            <button
              className="ui-secondary"
              onClick={() =>
                onChange({
                  ...card,
                  input: {
                    ...input,
                    turns: input.turns.map((row, n) =>
                      n === t ? [...row, { role: "user", content: "" }] : row,
                    ),
                  },
                })
              }
            >
              Add message to turn {t + 1}
            </button>
          </fieldset>
        ))}
        <button
          className="ui-secondary"
          onClick={() =>
            onChange({
              ...card,
              input: {
                ...input,
                turns: [...input.turns, [{ role: "user", content: "" }]],
              },
            })
          }
        >
          Add conversation turn
        </button>
        {(input.sources ?? []).map((s, i) => (
          <fieldset key={i}>
            <legend>Source {i + 1}</legend>
            <label>
              Source identity
              <input
                defaultValue={s.id}
                onBlur={(e) =>
                  onChange({
                    ...card,
                    input: {
                      ...input,
                      sources: input.sources!.map((v, j) =>
                        j === i ? { ...v, id: e.target.value } : v,
                      ),
                    },
                  })
                }
              />
            </label>
            <label>
              Source content
              <textarea
                aria-label="Source content"
                value={s.content}
                onChange={(e) =>
                  onChange({
                    ...card,
                    input: {
                      ...input,
                      sources: input.sources!.map((v, j) =>
                        j === i ? { ...v, content: e.target.value } : v,
                      ),
                    },
                  })
                }
              />
            </label>
          </fieldset>
        ))}
        <button
          className="ui-secondary"
          onClick={() =>
            onChange({
              ...card,
              input: {
                ...input,
                sources: [
                  ...(input.sources ?? []),
                  { id: "S" + ((input.sources?.length ?? 0) + 1), content: "" },
                ],
              },
            })
          }
        >
          Add source record
        </button>
      </fieldset>
      <fieldset>
        <legend>Output and scoring contract</legend>
        <label>
          Aggregation
          <select
            aria-label="Aggregation"
            value={card.scoring.aggregation}
            onChange={(e) =>
              onChange({
                ...card,
                scoring: {
                  ...card.scoring,
                  aggregation: e.target.value as
                    | "all"
                    | "weighted"
                    | "human-review",
                },
              })
            }
          >
            <option value="all">All conditions required</option>
            <option value="weighted">Partial credit by rule points</option>
            <option value="human-review">Human review, unscored</option>
          </select>
        </label>
        <label>
          Maximum points
          <input
            type="number"
            min="0"
            defaultValue={card.scoring.maximum}
            onBlur={(e) =>
              onChange({
                ...card,
                scoring: { ...card.scoring, maximum: Number(e.target.value) },
              })
            }
          />
        </label>
        {card.scoring.rules.map((rule, index) => (
          <fieldset key={index}>
            <legend>Scoring rule {index + 1}</legend>
            <label>
              Scoring primitive
              <select
                aria-label="Scoring primitive"
                value={rule.primitive}
                onChange={(e) => {
                  const primitive = e.target.value as Rule["primitive"];
                  const base = {
                    description: "Acceptance condition",
                    points: 1,
                  };
                  const defaults: Partial<Record<Rule["primitive"], Rule>> = {
                    exact: {
                      ...base,
                      primitive: "exact",
                      expected: "READY",
                      normalize: "trim",
                    },
                    contains: {
                      ...base,
                      primitive: "contains",
                      values: ["required"],
                    },
                    forbidden: {
                      ...base,
                      primitive: "forbidden",
                      values: ["forbidden"],
                    },
                    "json-field": {
                      ...base,
                      primitive: "json-field",
                      path: ["field"],
                      expected: "value",
                    },
                    set: { ...base, primitive: "set", expected: ["value"] },
                    range: {
                      ...base,
                      primitive: "range",
                      minimum: 0,
                      maximum: 1,
                    },
                    evidence: {
                      ...base,
                      primitive: "evidence",
                      path: ["evidence"],
                      values: ["S1"],
                    },
                    length: {
                      ...base,
                      primitive: "length",
                      minimum: 1,
                      maximum: 2000,
                    },
                    match: {
                      ...base,
                      primitive: "match",
                      alternatives: [{ segments: ["literal"] }],
                    },
                  };
                  onChange({
                    ...card,
                    scoring: {
                      ...card.scoring,
                      rules: card.scoring.rules.map((r, i) =>
                        i === index ? defaults[primitive]! : r,
                      ),
                    },
                  });
                }}
              >
                {[
                  "exact",
                  "contains",
                  "forbidden",
                  "json-field",
                  "set",
                  "range",
                  "evidence",
                  "length",
                  "match",
                ].map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <label>
              Rule description
              <input
                value={rule.description}
                onChange={(e) =>
                  replaceRule(index, { description: e.target.value })
                }
              />
            </label>
            <label>
              Rule points
              <input
                type="number"
                min="0.01"
                step="any"
                defaultValue={rule.points}
                onBlur={(e) =>
                  replaceRule(index, { points: Number(e.target.value) })
                }
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={rule.critical ?? false}
                onChange={(e) =>
                  replaceRule(index, { critical: e.target.checked })
                }
              />
              Critical: failure invalidates the solution
            </label>
            <label>
              Rule parameters (JSON)
              <textarea
                key={rule.primitive}
                aria-label="Rule parameters (JSON)"
                defaultValue={JSON.stringify(rule, null, 2)}
                onBlur={(e) => {
                  try {
                    replaceRule(index, JSON.parse(e.target.value) as Rule);
                    e.target.setCustomValidity("");
                  } catch {
                    e.target.setCustomValidity("Enter a valid JSON rule");
                    e.target.reportValidity();
                  }
                }}
              />
            </label>
            <button
              className="ui-secondary"
              onClick={() =>
                onChange({
                  ...card,
                  scoring: {
                    ...card.scoring,
                    rules: card.scoring.rules.filter((_, i) => i !== index),
                  },
                })
              }
            >
              Remove rule {index + 1}
            </button>
          </fieldset>
        ))}
        <button
          className="ui-secondary"
          onClick={() =>
            onChange({
              ...card,
              scoring: {
                ...card.scoring,
                rules: [
                  ...card.scoring.rules,
                  {
                    primitive: "exact",
                    expected: "READY",
                    normalize: "trim",
                    points: 1,
                    description: "Exact answer",
                  },
                ],
              },
            })
          }
        >
          Add scoring rule
        </button>
      </fieldset>
    </>
  );
}
