import { metricRange, metricValues, type Observation } from "./model";
import { score, allocation, ArtifactLink } from "./presentation";
export function Comparison({
  compared,
  warnings,
  onClear,
  onRemove,
  onInspect,
}: {
  compared: Observation[];
  warnings: string[];
  onClear: () => void;
  onRemove: (id: string) => void;
  onInspect: (id: string) => void;
}) {
  return (
    <section className="ui-panel" aria-label="Selected comparison">
      <h2>Selected comparison</h2>
      <button className="ui-quiet" onClick={() => onClear()}>
        Clear comparison
      </button>
      <p>
        Selections remain explicit when filters change. Differences below
        prevent treating these as interchangeable qualifications or directly
        comparable timings.
      </p>
      {warnings.length ? (
        <ul aria-label="Comparison limitations">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : (
        <p>
          No differences in the inspected fields. This is not independent
          deployment attestation or statistical reliability evidence.
        </p>
      )}
      <div
        className="dashboard-scroll"
        tabIndex={0}
        aria-label="Side-by-side comparison"
      >
        <table>
          <caption>
            Selected task observations, with original conditions
          </caption>
          <thead>
            <tr>
              <th>Condition</th>
              {compared.map((r) => (
                <th key={r.id}>
                  {r.model}
                  <br />
                  {r.caseId}
                  <br />
                  <button
                    className="ui-quiet"
                    aria-label={`Remove ${r.model} ${r.caseId} from comparison`}
                    onClick={() => onRemove(r.id)}
                  >
                    Remove
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Score", (r: Observation) => score(r)],
              ["Recorded role rating", (r: Observation) => r.rating],
              ["Completion", (r: Observation) => r.completion],
              ["Output budget", (r: Observation) => allocation(r.budget)],
              ["Context", (r: Observation) => allocation(r.context)],
              ["Difficulty", (r: Observation) => r.difficulty],
              ["Engineering guidance",(r:Observation)=>r.guidance],
              [
                "Purpose / scorer",
                (r: Observation) => r.purpose + " / " + r.scorer,
              ],
              [
                "Machine / declared hardware",
                (r: Observation) => r.machine + " / " + r.hardware,
              ],
              ["Thinking", (r: Observation) => r.thinking],
              ["Output contract",(r:Observation)=>r.outputMode],
              [
                "Prepared input",
                (r: Observation) =>
                  metricRange(
                    metricValues(r, "inputTokens", "context"),
                    "tokens",
                  ),
              ],
              [
                "Generated output",
                (r: Observation) =>
                  metricRange(metricValues(r, "generatedTokens"), "tokens"),
              ],
              [
                "Reported reasoning",
                (r: Observation) =>
                  metricRange(metricValues(r, "reasoningTokens"), "tokens"),
              ],
              [
                "Reported visible output",
                (r: Observation) =>
                  metricRange(metricValues(r, "visibleOutputTokens"), "tokens"),
              ],
              [
                "Request latency",
                (r: Observation) =>
                  metricRange(metricValues(r, "requestInclusiveMs"), "ms"),
              ],
              [
                "Pure generation",
                (r: Observation) =>
                  metricRange(metricValues(r, "generationMs"), "ms"),
              ],
              [
                "Generation throughput",
                (r: Observation) =>
                  metricRange(metricValues(r, "tokensPerSecond"), "tokens/s"),
              ],
              [
                "Request throughput",
                (r: Observation) =>
                  metricRange(
                    metricValues(r, "requestInclusiveTokensPerSecond"),
                    "tokens/s",
                  ),
              ],
              ["SDK JSON validation",(r:Observation)=>metricRange(metricValues(r,"structuredValidationMs"),"ms")],
              [
                "Preflight",
                (r: Observation) =>
                  metricRange(metricValues(r, "preflightMs"), "ms"),
              ],
            ].map(([label, render]) => (
              <tr key={String(label)}>
                <th scope="row">{String(label)}</th>
                {compared.map((row) => (
                  <td key={row.id}>
                    {(render as (r: Observation) => string)(row)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">Evidence</th>
              {compared.map((row) => (
                <td key={row.id}>
                  <ArtifactLink path={row.artifact} />
                  <br />
                  <button
                    className="ui-secondary"
                    onClick={() => onInspect(row.id)}
                  >
                    Inspect selected evidence
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}
