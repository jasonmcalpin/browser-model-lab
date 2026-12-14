import type { BrowserModelCandidate, GenerationProfileSpec, GenerationSettings,
  ModelCompatibilityProfile } from "./types";

export function validateGenerationProfile(spec: GenerationProfileSpec, label = "generation profile"): void {
  const allowed = new Set(["doSample", "temperature", "topP", "topK", "presencePenalty", "repetitionPenalty", "minP"]);
  for (const [key, value] of Object.entries(spec)) {
    if (!allowed.has(key)) throw new Error(`ADAPTER_FAILURE: ${label} contains unsupported setting ${key}`);
    if (value === undefined || value === "auto") continue;
    if (key === "doSample") { if (typeof value !== "boolean") throw new Error(`ADAPTER_FAILURE: invalid ${label}.${key}`); continue; }
    if (typeof value !== "number" || !Number.isFinite(value)
      || (key === "temperature" && (value < 0 || value > 2))
      || (["topP", "minP"].includes(key) && (value < 0 || value > 1))
      || (key === "topK" && (!Number.isInteger(value) || value < 0))
      || (key === "repetitionPenalty" && value <= 0))
      throw new Error(`ADAPTER_FAILURE: invalid ${label}.${key}`);
  }
}

export function resolveGenerationProfile(spec: GenerationProfileSpec): Omit<GenerationSettings, "maxNewTokens"> {
  validateGenerationProfile(spec);
  const resolved: Record<string, boolean | number> = {};
  for (const [key, value] of Object.entries(spec)) {
    if (value === undefined || value === "auto") continue;
    resolved[key] = value;
  }
  return resolved as Omit<GenerationSettings, "maxNewTokens">;
}

export function compatibilityProfileFor(candidate: BrowserModelCandidate): ModelCompatibilityProfile {
  const profile = candidate.compatibilityProfile;
  if (!profile) throw new Error(`Candidate has no embedded compatibility profile: ${candidate.id}`);
  if (profile.id !== candidate.compatibilityProfileId)
    throw new Error(`Embedded compatibility profile id mismatch: ${candidate.id}`);
  if (profile.adapterId !== candidate.adapterId)
    throw new Error(`Embedded compatibility profile adapter mismatch: ${candidate.id}`);
  if (profile.family !== candidate.family)
    throw new Error(`Embedded compatibility profile family mismatch: ${candidate.id}`);
  return profile;
}
