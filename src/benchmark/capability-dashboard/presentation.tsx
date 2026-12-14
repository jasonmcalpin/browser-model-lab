import { evidenceUrl, type Observation } from "./model";
export const pretty = (value: unknown) => JSON.stringify(value, null, 2);
export const allocation = (value: string) =>
  value === "Unknown" ? "Unavailable" : `${value} tokens`;
export const score = (row: Observation) =>
  row.score === null
    ? "Unmeasured"
    : `${row.score}${row.maximum === null ? " (scale unavailable)" : " / " + row.maximum}`;
export function ArtifactLink({ path }: { path: string }) {
  const url = evidenceUrl(path);
  return url ? (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {path.split("/").at(-1)}
    </a>
  ) : (
    <span>Unsupported artifact reference</span>
  );
}
