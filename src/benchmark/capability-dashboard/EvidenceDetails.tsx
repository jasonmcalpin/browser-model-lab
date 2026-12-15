import {
  object,
  objects,
  number,
  text,
  metricRange,
  type Observation,
} from "./model";
import { pretty, allocation, score, ArtifactLink } from "./presentation";
export function EvidenceDetails({ row }: { row: Observation }) {
  const provenance = objects(row.evidence.runtimeProvenance);
  return (
    <section
      className="ui-panel dashboard-detail"
      aria-label="Evidence details"
    >
      <h2>
        {row.caseId} · {row.model}
      </h2>
      <p>
        <ArtifactLink path={row.artifact} /> · {text(row.evidence.generatedAt)}{" "}
        · {row.machine}
      </p>
      {typeof row.evidence.inferenceArtifact === "string" &&
        row.evidence.inferenceArtifact !== row.artifact && (
          <p>
            Reused inference:{" "}
            <ArtifactLink path={text(row.evidence.inferenceArtifact, "")} />.
            This scoring view is not a new model trial.
          </p>
        )}
      <p>
        {row.purpose} evidence · {row.contract} · {row.evidenceState}. Catalog
        profile status: {row.qualification}. These are distinct conditions.
      </p>
      <p>
        {Array.isArray(object(row.profile.currentQualification).evidence) &&
        (
          object(row.profile.currentQualification).evidence as unknown[]
        ).includes(row.artifact)
          ? "This artifact is referenced by the catalog qualification. Inspect its contract and scope below."
          : "This artifact does not support the catalog’s current qualification."}
      </p>
      <dl className="dashboard-facts">
        <div>
          <dt>Recorded result</dt>
          <dd>
            {score(row)} · {row.completion} · {row.rating}
          </dd>
        </div>
        <div>
          <dt>Runtime / quantization</dt>
          <dd>
            {row.engine} {row.engineVersion} · {row.host} · {row.accelerator} ·{" "}
            {row.dtype}
          </dd>
        </div>
        <div>
          <dt>Output / allocated context</dt>
          <dd>
            {allocation(row.budget)} / {allocation(row.context)}
          </dd>
        </div>
        <div>
          <dt>Input target</dt>
          <dd>
            {allocation(row.inputTarget)}; prepared inputs remain separate
            below.
          </dd>
        </div>
        <div><dt>Requested output contract</dt><dd>{row.outputMode}. Native request, local validation and semantic score are separate evidence.</dd></div>
        <div>
          <dt>Thinking</dt>
          <dd>{row.thinking}</dd>
        </div>
        <div>
          <dt>Declared hardware capacity</dt>
          <dd>
            {row.hardware}; RAM{" "}
            {metricRange(
              number(
                object(
                  row.evidence.declaredHardware ??
                    object(row.profile.execution).declaredHardware,
                ).osVisibleMemoryBytes,
              ) === null
                ? []
                : [
                    Number(
                      object(
                        row.evidence.declaredHardware ??
                          object(row.profile.execution).declaredHardware,
                      ).osVisibleMemoryBytes,
                    ) /
                      1024 ** 3,
                  ],
              "GiB",
            )}{" "}
            (declaration)
          </dd>
        </div>
        <div>
          <dt>Observed cache storage</dt>
          <dd>
            {metricRange(
              number(object(row.evidence.performance).cacheBytes) === null
                ? []
                : [
                    Number(object(row.evidence.performance).cacheBytes) /
                      1024 ** 2,
                  ],
              "MiB",
            )}{" "}
            (not process RAM)
          </dd>
        </div>
        <div>
          <dt>Peak process memory / thermal / SSD</dt>
          <dd>
            Unavailable in this catalog. Declared host capacity is not measured
            consumption.
          </dd>
        </div>
        <div>
          <dt>Reported readiness</dt>
          <dd>
            Cold{" "}
            {metricRange(
              number(object(row.evidence.performance).coldReadyMs) === null
                ? []
                : [Number(object(row.evidence.performance).coldReadyMs)],
              "ms",
            )}
            ; warm{" "}
            {metricRange(
              number(object(row.evidence.performance).warmReadyMedianMs) ===
                null
                ? []
                : [Number(object(row.evidence.performance).warmReadyMedianMs)],
              "ms",
            )}
          </dd>
        </div>
        <div>
          <dt>Artifact SHA-256</dt>
          <dd>
            {text(
              row.evidence.artifactSha256,
              "Unavailable in this catalog version",
            )}
          </dd>
        </div>
      </dl>
      <h3>Catalog responsibility assessments</h3>
      <p>
        Recorded-profile scope:{" "}
        {text(object(row.profile.currentQualification).contractStatus)}. These
        are the catalog’s assessments, not new ratings inferred from this case.
      </p>
      {Object.keys(
        object(object(row.profile.currentQualification).capabilities),
      ).length ? (
        <div
          className="dashboard-scroll"
          tabIndex={0}
          aria-label="Catalog responsibility assessments"
        >
          <table>
            <caption>Existing responsibility ratings and sample counts</caption>
            <thead>
              <tr>
                <th>Responsibility</th>
                <th>Recorded rating</th>
                <th>Recorded score</th>
                <th>Samples</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(
                object(object(row.profile.currentQualification).capabilities),
              ).map(([id, v]) => {
                const assessment = object(v);
                return (
                  <tr key={id}>
                    <th scope="row">{id}</th>
                    <td>{text(assessment.latestRating)}</td>
                    <td>
                      {assessment.latestRating === "UNMEASURED"
                        ? "Unmeasured"
                        : `${assessment.latestScore ?? "Unavailable"} / ${assessment.latestMaximum ?? "Unavailable"}`}
                    </td>
                    <td>
                      {text(assessment.sampleSize?.toString(), "Unavailable")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p>
          No responsibility ratings are recorded for this profile. Task
          discovery does not create one.
        </p>
      )}
      <h3>Recorded measurement records</h3>
      <p>
        Ranges summarize only the records for this task and budget. They are not
        pooled across machines. Case model time, pure generation and
        request-inclusive time retain different names. Missing fields are
        unavailable.
      </p>
      {!row.measurements.length ? (
        <p>No per-task measurements projected for this observation.</p>
      ) : (
        <div
          className="dashboard-scroll"
          tabIndex={0}
          aria-label="Measurement records"
        >
          <table>
            <caption>
              Measurements with source locations in the raw artifact
            </caption>
            <thead>
              <tr>
                <th>Kind / source</th>
                <th>Prepared input / allocation</th>
                <th>Generation / request</th>
                <th>Throughput / request throughput</th>
                <th>Preflight</th>
                <th>First reasoning / visible / tool</th>
                <th>Output / reasoning / visible tokens</th>
                <th>Termination</th>
              </tr>
            </thead>
            <tbody>
              {row.measurements.map((m, i) => {
                const metrics = object(m.metrics),
                  context = object(m.context);
                const value = (key: string, unit = "") =>
                  metricRange(
                    number(metrics[key]) === null ? [] : [Number(metrics[key])],
                    unit,
                  );
                return (
                  <tr key={i}>
                    <td>
                      {text(m.kind)}
                      <br />
                      {text(m.source)}
                    </td>
                    <td>
                      {text(context.inputTokens?.toString(), "Unavailable")} /{" "}
                      {text(
                        context.outputAllocation?.toString(),
                        "Unavailable",
                      )}
                      <br />
                      {text(m.counting, "Counting method unavailable")}
                    </td>
                    <td>
                      {value("generationMs", "ms")} /{" "}
                      {value("requestInclusiveMs", "ms")}
                      <br />
                      Case model: {value("modelMs", "ms")}
                    </td>
                    <td>
                      {value("tokensPerSecond", "tokens/s")} /{" "}
                      {value("requestInclusiveTokensPerSecond", "tokens/s")}
                    </td>
                    <td>{value("preflightMs", "ms")}<br />SDK validation: {value("structuredValidationMs", "ms")}</td>
                    <td>
                      {value("firstReasoningMs", "ms")} /{" "}
                      {value("firstVisibleMs", "ms")} /{" "}
                      {value("firstToolCallMs", "ms")}
                      <br />
                      Legacy first token: {value("firstTokenMs", "ms")}
                    </td>
                    <td>
                      {value("generatedTokens")} / {value("reasoningTokens")} /{" "}
                      {value("visibleOutputTokens")}
                    </td>
                    <td>{text(m.termination, "Unavailable")}<br />Structure: {text(object(m.structuredOutput).status, "Not assessed")}<br />{text(object(m.structuredOutput).enforcement, "")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {Boolean(row.detail.engineering) && (
        <section aria-label="Engineering trajectory">
          <h3>Engineering trajectory</h3>
          <p>Call checks compare reports from the same process as submitted JavaScript. This is cooperative-module evidence; adversarial return provenance is not established. Historical per-call cleanup was not affirmatively recorded under the corrected lifecycle contract.</p>
          <p>Guidance: {row.guidance}. Stages are correlated observations of one project, not independent trials. Token splits may be unavailable.</p>
          <div className="dashboard-scroll">
            <table>
              <thead><tr>
                <th>Stage</th><th>Completion</th><th>Functional checks</th>
                <th>Architectural checks</th><th>Execution</th><th>Provider usage and timings</th>
                <th>Inspection</th><th>Changed paths</th>
              </tr></thead>
              <tbody>{objects(object(row.detail.engineering).stages).map(s => (
                <tr key={text(s.id)}>
                  <td>{text(s.id)}</td><td>{text(s.completionStatus)}</td>
                  <td>{pretty(object(s.dimensions).functional)}</td>
                  <td>{pretty(object(s.dimensions).architectural)}</td>
                  <td>{pretty({execution:s.execution,verification:s.verificationTrace})}</td>
                  <td>{pretty(s.costs)}</td><td>{pretty(s.inspection)}</td><td>{pretty(s.changes)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <details><summary>Cumulative engineering observations</summary>
            <pre>{pretty({project:object(row.detail.engineering).project,cumulative:object(row.detail.engineering).cumulative,failure:object(row.detail.engineering).failure,cleanup:object(row.detail.engineering).cleanup})}</pre>
          </details>
          <p>Full snapshots, invocation histories and acceptance execution are in the authoritative raw artifact linked above. File kinds are extension-based, not a general source analysis.</p>
        </section>
      )}
      <details>
        <summary>Case evidence, partial results and failures</summary>
        <pre>
          {pretty({
            observation: row.detail,
            failures: row.evidence.failures,
            limitations: row.evidence.qualificationLimitations,
            affectedCases: row.evidence.affectedCases,
            partial: row.evidence.partial,
            rescoring: row.evidence.rescoreEvidence,
            supersededBy: row.evidence.scoringSupersededBy,
          })}
        </pre>
      </details>
      <details>
        <summary>
          Declared, observed, independently verified and unavailable provenance
        </summary>
        {provenance.length ? (
          <pre>{pretty(provenance)}</pre>
        ) : (
          <p>
            No runtime provenance snapshot was recorded. Machine labels are not
            deployment attestation.
          </p>
        )}
      </details>
      <details>
        <summary>
          Exact model, runtime, evaluation and protocol conditions
        </summary>
        <pre>
          {pretty({
            profileId: row.profile.id,
            model: row.profile.model,
            execution: row.profile.execution,
            evaluation: row.profile.evaluation,
            observedProtocol: row.evidence.protocol,
            conditions: row.evidence.conditions,
            case: row.detail,
          })}
        </pre>
      </details>
      <details>
        <summary>Authoritative catalog qualification and scope</summary>
        <pre>{pretty(row.profile.currentQualification)}</pre>
      </details>
    </section>
  );
}
