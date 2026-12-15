import guidanceSchema from "../../../schemas/engineering/guidance.schema.json" with {type:"json"};
import engineeringPolicy from "../../../gauntlets/engineering/policy.json" with {type:"json"};
import engineeringSchema from "../../../schemas/engineering/scenario.schema.json" with {type:"json"};
import collectionSchema from "../../../schemas/test-collection.schema.json" with { type: "json" };
import collectionPolicy from "../../../gauntlets/test-collection-policy.json" with { type: "json" };
import Ajv2020 from "ajv/dist/2020.js";
import bindings from "../../../schemas/test-card-bindings.json" with { type: "json" };
import fragmentSchemas from "../../../schemas/legacy-test-fragments.json" with { type: "json" };
import reasoningCaseSchema from "../../../schemas/reasoning-cases.schema.json" with { type: "json" };
import published from "../../../test-cards/published.json" with { type: "json" };
import cardSchema from "../../../schemas/test-card.schema.json" with { type: "json" };
import gauntletSchema from "../../../schemas/test-gauntlet.schema.json" with { type: "json" };
const ajv = new Ajv2020({ allErrors: true, strict: true });
ajv.addSchema(engineeringSchema);
const validateGuidanceSchema=ajv.compile(guidanceSchema);
const fragmentValidators = new Map();
const validateReasoningCase = ajv.compile(reasoningCaseSchema.items);
const validateCardSchema = ajv.compile(cardSchema),
  validateGauntletSchema = ajv.compile(gauntletSchema);
const validateCollectionSchema = ajv.compile(collectionSchema);
export const schemas = {
  card: cardSchema,
  engineering:engineeringSchema,
  gauntlet: gauntletSchema,
  collection: collectionSchema,
};
export const key = (value) => `${value.id}@${value.revision}`;
export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.keys(value)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
export async function digest(value) {
  const bytes = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(canonical(value)),
  );
  return Array.from(new Uint8Array(bytes), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}
const errors = (validator) =>
  (validator.errors ?? [])
    .slice(0, 12)
    .map(
      (e) =>
        `${e.instancePath || "/"} ${e.message}${e.params.additionalProperty ? `: ${e.params.additionalProperty}` : ""}`,
    );
export function validateCard(card) {
  if (!validateCardSchema(card)) return errors(validateCardSchema);
  const issues = [];
  const bounded = (v, depth = 0) => {
    if (depth > collectionPolicy.limits.maxNestingDepth) return false;
    if (v && typeof v === "object")
      return Object.entries(v).every(
        ([k, x]) =>
          !["__proto__", "constructor", "prototype"].includes(k) &&
          bounded(x, depth + 1),
      );
    return (
      v === null ||
      ["string", "boolean"].includes(typeof v) ||
      (typeof v === "number" && Number.isFinite(v))
    );
  };
  if (!bounded(card))
    return [
      "nested data exceeds safe depth or contains unsafe property names/non-JSON values",
    ];
  if (
    new TextEncoder().encode(JSON.stringify(card)).length >
    collectionPolicy.limits.maxCardBytes
  )
    issues.push("card exceeds 2 MiB");

  if (card.input.kind === "legacy") {
    const meta = card.input.fragments.find(
      (f) => f.target === "src/benchmark/fixtures/cases.json",
    )?.value;
    const spec = bindings[meta?.id ?? card.id];
    const seen = new Set();
    if (
      card.input.task !== undefined &&
      (meta?.id !== "G3" || card.input.task.split("{{evidence}}").length !== 2)
    )
      issues.push(
        "Only the grounded-evidence driver supports its single literal {{evidence}} task placeholder",
      );
    for (const f of card.input.fragments) {
      const genericReasoning =
        card.input.family === "reasoning" &&
        [
          "gauntlets/advanced-reasoning/cases.json",
          "gauntlets/advanced-reasoning/reference-fixtures.json",
        ].includes(f.target) &&
        f.path.length === 1 &&
        /^\d+$/.test(f.path[0]);
      const matching =
        spec?.family === card.input.family &&
        spec.bindings.some(
          (b) =>
            b.target === f.target && canonical(b.path) === canonical(f.path),
        );
      // Character cards do not have case metadata; identify their one declared finite fixture family.
      const character =
        card.input.family === "character" &&
        f.path.length === 0 &&
        [
          "src/benchmark/fixtures/vince-character.json",
          "src/benchmark/fixtures/mara-character.json",
        ].includes(f.target);
      if (!genericReasoning && !matching && !character) {
        issues.push(
          "fixture binding is not authorized for this specialized driver: " +
            f.target +
            ":" +
            f.path.join("/"),
        );
        continue;
      }
      let schema = fragmentSchemas[f.target];
      const binding = f.target + ":" + f.path.join("/");
      if (seen.has(binding)) issues.push("duplicate fragment " + binding);
      seen.add(binding);
      for (const part of f.path) {
        if (schema?.type === "array") schema = schema.items;
        else schema = schema?.properties?.[part];
      }
      if (!schema) {
        issues.push("unsupported fixture target/path " + binding);
        continue;
      }
      let validator = fragmentValidators.get(binding);
      if (!validator) {
        validator = ajv.compile(schema);
        fragmentValidators.set(binding, validator);
      }
      if (!validator(f.value))
        issues.push(...errors(validator).map((e) => binding + e));
      if (
        f.target === "gauntlets/advanced-reasoning/cases.json" &&
        !validateReasoningCase(f.value)
      )
        issues.push(...errors(validateReasoningCase));
    }
    const family = card.input.family;
    if (
      family === "production" &&
      !card.input.fragments.some((f) => f.target.endsWith("/production.json"))
    )
      issues.push("production scenario fragment required");
    if (
      family === "reasoning" &&
      !card.input.fragments.some(
        (f) => f.target === "gauntlets/advanced-reasoning/cases.json",
      )
    )
      issues.push("finite reasoning case definition required");
    if (
      ["advanced", "diagnostic"].includes(family) &&
      !card.input.fragments.some(
        (f) => f.target === "src/benchmark/fixtures/cases.json",
      )
    )
      issues.push("specialized case identity required");
    if (
      family === "vision" &&
      !card.input.fragments.some((f) => f.target.startsWith("fixtures/vision/"))
    )
      issues.push("vision fixture required");
    if (
      family === "character" &&
      !card.input.fragments.some((f) => f.target.endsWith("-character.json"))
    )
      issues.push("character scenario required");
  }
  if (
    card.requirements.maximumOutputTokens &&
    card.requirements.minimumOutputTokens >
      card.requirements.maximumOutputTokens
  )
    issues.push("/requirements minimum output exceeds maximum");
  if (card.requirements.contextTokens <= card.requirements.minimumOutputTokens)
    issues.push("/requirements context must leave room for input and output");
  if (card.dependencies.some((d) => key(d) === key(card)))
    issues.push("/dependencies cannot depend on itself");
  if (
    card.scoring.aggregation === "specialized" &&
    (!card.scoring.driver || !["legacy","engineering"].includes(card.input.kind))
  )
    issues.push(
      "/scoring specialized contracts require a supported execution driver",
    );
  if(card.input.kind==="engineering"){if(new Set((card.input.variants??[]).map(v=>v.id)).size!==(card.input.variants??[]).length)issues.push("Duplicate engineering variant");for(const v of card.input.variants??[]){if(v.id==="reference"||v.stageIds.some(id=>!card.input.stages.some(s=>s.id===id)))issues.push("Invalid engineering variant stage selection");}if(new Set(card.input.stages.map(s=>s.id)).size!==card.input.stages.length)issues.push("Engineering stage IDs must be unique");if(card.requirements.tools.some(t=>!Object.hasOwn(engineeringPolicy.tools,t))||!card.requirements.tools.includes("workspace_verify"))issues.push("Engineering grants must select supported tools including workspace_verify");}
  if(card.input.kind==='engineering'&&card.input.stages.some(s=>[s.checks,s.visibleChecks].some(checks=>new Set(checks.map(c=>c.id)).size!==checks.length)))issues.push('Engineering check IDs must be unique within each stage and visibility');
  if(card.input.kind==="engineering" && (card.scoring.driver!=="engineering" || card.scoring.revision!=="engineering-v1"))issues.push("Engineering cards require engineering-v1 specialized scoring");
  if (card.input.kind === "legacy" && card.scoring.driver !== card.input.family)
    issues.push("/scoring driver must match input family");
  if (card.input.kind === "conversation" && card.requirements.tools.length)
    issues.push(
      "/requirements/tools conversation cards do not execute tools; use a reviewed specialized tool driver",
    );
  if (
    card.input.kind === "conversation" &&
    new Set((card.input.sources ?? []).map((s) => s.id)).size !==
      (card.input.sources ?? []).length
  )
    issues.push("/input/sources source IDs must be unique");
  if (
    card.scoring.aggregation !== "specialized" &&
    card.scoring.aggregation !== "human-review"
  ) {
    if (!card.scoring.rules.length)
      issues.push("/scoring/rules at least one rule required");
    if (card.input.kind === "conversation" && card.scoring.driver)
      issues.push(
        "/scoring conversation rules do not accept specialized drivers",
      );
    const total = card.scoring.rules.reduce((s, r) => s + r.points, 0);
    if (
      card.scoring.aggregation === "weighted" &&
      total !== card.scoring.maximum
    )
      issues.push("/scoring/maximum must equal rule points");
    for (const [index, r] of card.scoring.rules.entries()) {
      const path = `/scoring/rules/${index}`;
      if (
        card.input.kind === "conversation" &&
        (r.turn ?? card.input.turns.length - 1) >= card.input.turns.length
      )
        issues.push(`${path}/turn is outside conversation`);
      if (["tool-call", "verified-receipt"].includes(r.primitive) && !r.tool)
        issues.push(`${path}/tool is required`);
      if (
        r.primitive === "tool-call" &&
        r.minimum === undefined &&
        r.maximum === undefined
      )
        issues.push(`${path} tool-call requires minimum/maximum`);
      if (r.primitive === "verified-receipt" && !r.values?.length)
        issues.push(`${path}/values is required`);
      if (
        card.input.kind === "conversation" &&
        ["tool-call", "terminal-reply", "verified-receipt"].includes(
          r.primitive,
        )
      )
        issues.push(
          `${path} native tool evidence requires a specialized execution driver`,
        );
      if (r.primitive === "match" && !r.alternatives?.length)
        issues.push(`${path}/alternatives is required`);
      if (r.negate && !["exact", "match"].includes(r.primitive))
        issues.push(`${path}/negate supports only exact and match primitives`);
      if (
        ["exact", "json-field", "set"].includes(r.primitive) &&
        !Object.hasOwn(r, "expected")
      )
        issues.push(`${path}/expected is required`);
      if (
        ["contains", "forbidden", "evidence"].includes(r.primitive) &&
        !r.values?.length
      )
        issues.push(`${path}/values is required`);
      if (
        ["range", "length"].includes(r.primitive) &&
        r.minimum === undefined &&
        r.maximum === undefined
      )
        issues.push(`${path} minimum or maximum is required`);
      if (
        r.minimum !== undefined &&
        r.maximum !== undefined &&
        r.minimum > r.maximum
      )
        issues.push(`${path} minimum exceeds maximum`);
      if (r.primitive === "set" && !Array.isArray(r.expected))
        issues.push(`${path}/expected must be an array`);
      if (r.primitive === "json-field" && !Array.isArray(r.path))
        issues.push(`${path}/path is required`);
    }
  }
  return issues;
}
export function assertCard(value) {
  const issues = validateCard(value);
  if (issues.length) throw new Error(`Invalid test card: ${issues.join("; ")}`);
  return value;
}
export function validateCollection(cards) {
  if (!validateCollectionSchema(cards)) return errors(validateCollectionSchema);
  const issues = [],
    map = new Map();
  for (const card of cards) {
    issues.push(...validateCard(card).map((e) => `${card?.id ?? "?"}: ${e}`));
    if (map.has(key(card)))
      issues.push(
        `${key(card)} duplicate identity/revision (including conflicting content)`,
      );
    map.set(key(card), card);
  }
  const visited = new Set(),
    active = new Set();
  function visit(card) {
    const k = key(card);
    if (active.has(k)) {
      issues.push(`${k}: dependency cycle`);
      return;
    }
    if (visited.has(k)) return;
    active.add(k);
    for (const d of card.dependencies ?? []) {
      const dependency = map.get(key(d));
      if (!dependency) issues.push(`${k}: missing dependency ${key(d)}`);
      else visit(dependency);
    }
    active.delete(k);
    visited.add(k);
  }
  for (const card of cards) visit(card);
  return issues;
}
export async function resolveGauntlet(gauntlet, cards) {
  if (!validateGauntletSchema(gauntlet))
    throw new Error(
      `Invalid gauntlet: ${errors(validateGauntletSchema).join("; ")}`,
    );
  const issues = validateCollection(cards);
  if (issues.length) throw new Error(issues.join("; "));
  const map = new Map(cards.map((c) => [key(c), c])),
    selected = [],
    seen = new Set();
  for (const ref of gauntlet.tests) {
    if (seen.has(key(ref)))
      throw new Error(`Duplicate gauntlet reference ${key(ref)}`);
    seen.add(key(ref));
    const card = map.get(key(ref));
    if (!card) throw new Error(`Missing test reference ${key(ref)}`);
    if (card.status !== "active")
      throw new Error(
        `Inactive test ${key(ref)} requires activation before execution`,
      );
    const hash = await digest(card);
    if (ref.digest && ref.digest !== hash)
      throw new Error(
        `Definition digest conflict for ${key(ref)}; publish a new revision`,
      );
    if(ref.variants){if(card.input.kind!=="engineering")throw new Error("Gauntlet variants currently require engineering input");for(const v of ref.variants)resolveEngineering(card,v);}
    selected.push({ card, digest: hash, required: ref.required });
  }
  for (const { card } of selected)
    for (const d of card.dependencies)
      if (!seen.has(key(d)))
        throw new Error(
          `Gauntlet missing prerequisite ${key(d)} for ${key(card)}`,
        );
  const required = selected.filter((s) => s.required).map((s) => s.card);
  for (const category of gauntlet.qualification.categories)
    if (!required.some((c) => c.categories.includes(category)))
      throw new Error(
        `Qualification coverage missing required category ${category}`,
      );
  for (const level of gauntlet.qualification.difficulties)
    if (!required.some((c) => c.difficulty === level))
      throw new Error(
        `Qualification coverage missing required difficulty ${level}`,
      );
  return selected;
}
export function preview(card,variant="reference") {
  assertCard(card);
  if(card.input.kind==="engineering"){card=resolveEngineering(card,variant);return {kind:"engineering",project:card.input.project,priorStages:card.input.priorStages??[],stages:card.input.stages.map(({id,requirements,visibleChecks})=>({id,requirements,visibleChecks})),note:"Hidden acceptance and scoring are evaluator-owned; Node isolation required."};}
  if (card.input.kind !== "conversation")
    return {
      specialized: card.input.family,
      definition: card.input.fragments.filter(
        (f) =>
          !["cases.json", "reference-fixtures.json"].some((p) =>
            f.target.endsWith(p),
          ),
      ),
      note: "Use the specialized driver preview; oracle fragments are excluded.",
    };
  const sources = card.input.sources?.length
    ? `\nSupplied sources:\n${JSON.stringify(card.input.sources)}`
    : "";
  return card.input.turns.map((turn) =>
    turn.map((m, i) => ({
      ...m,
      content: m.content + (i === turn.length - 1 ? sources : ""),
    })),
  );
}
const normalize = (value, mode) =>
  mode === "casefold"
    ? String(value).trim().toLowerCase()
    : mode === "trim"
      ? String(value).trim()
      : value;
function parsed(text, parser) {
  if (parser === "legacy-object") {
    const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim(),
      first = text.indexOf("{"),
      last = text.lastIndexOf("}");
    const value = JSON.parse(
      fenced ??
        (first >= 0 && last > first ? text.slice(first, last + 1) : "null"),
    );
    if (!value || typeof value !== "object" || Array.isArray(value))
      throw new Error("Expected object");
    return value;
  }
  return JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  );
}
function field(value, path = []) {
  for (const part of path) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, part))
      return undefined;
    value = value[part];
  }
  return value;
}
export function scoreAnswer(card, answers, execution = []) {
  assertCard(card);
  if (card.scoring.aggregation === "human-review" || !card.scoring.rules.length)
    throw new Error(
      "This contract requires its specialized scorer or human review.",
    );
  const list = Array.isArray(answers) ? answers : [answers];
  const turns =
    card.input.kind === "conversation"
      ? card.input.turns
      : (card.input.fragments.find((f) => f.target.endsWith("/production.json"))
          ?.value.turns ?? list.map(() => []));
  const components = card.scoring.rules.map((rule) => {
    const text = list[rule.turn ?? turns.length - 1] ?? "",
      n = normalize(text, rule.normalize);
    let passed = false;
    try {
      const value = ["json-field", "set", "range", "evidence"].includes(
        rule.primitive,
      )
        ? field(parsed(text, rule.parser), rule.path)
        : n;
      const observed = execution[rule.turn ?? list.length - 1];
      if (rule.primitive === "tool-call" && observed) {
        const count = observed.calls.filter(
          (c) =>
            c.tool === rule.tool &&
            (!rule.args || canonical(c.args) === canonical(rule.args)),
        ).length;
        passed =
          (rule.minimum === undefined || count >= rule.minimum) &&
          (rule.maximum === undefined || count <= rule.maximum) &&
          (rule.totalMinimum === undefined ||
            observed.calls.length >= rule.totalMinimum) &&
          (rule.totalMaximum === undefined ||
            observed.calls.length <= rule.totalMaximum);
      }
      if (rule.primitive === "terminal-reply" && observed)
        passed =
          observed.answer !== undefined &&
          (rule.totalMaximum === undefined ||
            observed.calls.length <= rule.totalMaximum);
      if (rule.primitive === "verified-receipt" && observed)
        passed =
          observed.receipts.some((r) => r.tool === rule.tool && r.ok) &&
          rule.values.some((v) => text.toLowerCase().includes(v.toLowerCase()));
      if (rule.primitive === "match")
        passed = rule.alternatives.some((a) =>
          text
            .replace(/[A-Z]/g, (c) => c.toLowerCase())
            .split(/[\n\r\u2028\u2029]/)
            .some((line) => {
              const memo = new Map();
              function matches(index, from) {
                const key = index + ":" + from;
                if (memo.has(key)) return memo.get(key);
                const segment = a.segments[index].toLowerCase();
                let at = line.indexOf(segment, from);
                while (at >= 0) {
                  const end = at + segment.length;
                  const startOkay =
                    index !== 0 ||
                    !a.wordStart ||
                    at === 0 ||
                    !/[a-z0-9_]/i.test(line[at - 1]);
                  const last = index === a.segments.length - 1;
                  if (
                    startOkay &&
                    (last
                      ? !a.wordEnd ||
                        end === line.length ||
                        !/[a-z0-9_]/i.test(line[end])
                      : matches(index + 1, end))
                  ) {
                    memo.set(key, true);
                    return true;
                  }
                  at = line.indexOf(segment, at + 1);
                }
                memo.set(key, false);
                return false;
              }
              return matches(0, 0);
            }),
        );
      if (rule.primitive === "exact")
        passed =
          canonical(n) === canonical(normalize(rule.expected, rule.normalize));
      if (rule.primitive === "json-field")
        passed = canonical(value) === canonical(rule.expected);
      if (rule.primitive === "contains")
        passed = rule.values.every((v) =>
          String(n).includes(String(normalize(v, rule.normalize))),
        );
      if (rule.primitive === "forbidden")
        passed = rule.values.every(
          (v) => !String(n).includes(String(normalize(v, rule.normalize))),
        );
      if (rule.primitive === "set")
        passed =
          Array.isArray(value) &&
          new Set(value.map(canonical)).size === value.length &&
          canonical([...value].map(canonical).sort()) ===
            canonical([...rule.expected].map(canonical).sort());
      if (rule.primitive === "evidence")
        passed =
          Array.isArray(value) &&
          value.every((v) => rule.values.includes(v)) &&
          rule.values.every((v) => value.includes(v));
      if (rule.primitive === "range")
        passed =
          typeof value === "number" &&
          Number.isFinite(value) &&
          (rule.minimum === undefined || value >= rule.minimum) &&
          (rule.maximum === undefined || value <= rule.maximum);
      if (rule.primitive === "length")
        passed =
          (rule.minimum === undefined || text.length >= rule.minimum) &&
          (rule.maximum === undefined || text.length <= rule.maximum);
    } catch {
      passed = false;
    }
    if (rule.negate) passed = !passed;
    return {
      description: rule.description,
      passed,
      points: passed ? rule.points : 0,
      critical: !!rule.critical && !passed,
    };
  });
  const critical = components.filter((c) => c.critical),
    all = components.every((c) => c.passed);
  return {
    score:
      critical.length || (card.scoring.aggregation === "all" && !all)
        ? 0
        : card.scoring.aggregation === "all"
          ? card.scoring.maximum
          : components.reduce((s, c) => s + c.points, 0),
    maximum: card.scoring.maximum,
    passed: all,
    critical,
    components,
  };
}

export async function assertPublishedIdentity(card) {
  const locked = published[key(card)];
  if (locked && locked !== (await digest(card)))
    throw new Error(
      `Published definition conflict ${key(card)}; increment revision or use a new draft identity`,
    );
}

export async function validateGuidance(value){
 if(!validateGuidanceSchema(value))return errors(validateGuidanceSchema);
 const issues=[];
 for(const source of value.sources){const raw=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source.content));const observed=Array.from(new Uint8Array(raw),b=>b.toString(16).padStart(2,'0')).join('');if(observed!==source.sha256)issues.push('Guidance source digest mismatch: '+source.path);}
 return issues;
}

export function resolveEngineering(card,variant='reference'){
 if(card.input.kind!=='engineering')throw new Error('Not an engineering definition');
 const resolved=structuredClone(card),input=resolved.input;
 if(variant!=='reference'){
  const v=input.variants?.find(v=>v.id===variant);if(!v)throw new Error('Unknown engineering variant '+variant);
  input.project.files=v.files;input.project.architecture=v.title;input.project.id+='--'+variant;
  input.stages=input.stages.filter(s=>v.stageIds.includes(s.id));
  if(input.stages.length!==v.stageIds.length)throw new Error('Variant references missing stage');
 }
 delete input.variants;return resolved;
}
