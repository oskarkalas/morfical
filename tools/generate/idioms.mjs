// Stack idioms (platform profile `idioms`, component `platforms.<target>.idioms`): API-shape choices a project makes for
// generated code. Pure functions shared by the validator, tools/project.mjs and the generators (no CTX).
//
// Resolution for one component on one target:
//   1. the component's platforms.<target>.idioms.<name>      (source: component)
//   2. the profile's idioms.<name>.chosen                    (source: chosen; written by the project in its copy)
//   3. unset: the generating AI inspects the project's code, picks an option and records it as chosen;
//      until it does, the generator uses
//   4. the profile's idioms.<name>.default                   (source: default)
// An idiom with fields (selector: kind, prefix) merges field by field in the same order.

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// Errors of one value against an idiom definition (empty = valid). partial: an override may set only some fields.
export function idiomValueErrors(def, value, { partial = false } = {}) {
  if (def.fields) {
    if (!isObj(value)) return [`must be an object with ${Object.keys(def.fields).join(', ')}`];
    const out = [];
    for (const [k, v] of Object.entries(value)) {
      const f = def.fields[k];
      if (!f) { out.push(`unknown field ${k} (${Object.keys(def.fields).join(', ')})`); continue; }
      if (typeof v !== 'string') out.push(`${k} must be a string`);
      else if (f.options && !f.options.includes(v)) out.push(`${k}: ${v} is not one of ${f.options.join(', ')}`);
      else if (f.pattern && !new RegExp(f.pattern).test(v)) out.push(`${k}: ${v} does not match ${f.pattern}`);
    }
    if (!partial) for (const k of Object.keys(def.fields)) if (!(k in value)) out.push(`missing field ${k}`);
    return out;
  }
  if (typeof value !== 'string') return ['must be a string'];
  if (def.options && !def.options.includes(value)) return [`${value} is not one of ${def.options.join(', ')}`];
  return [];
}

// Errors of a profile's idioms section: default and chosen among the options, scalar idioms have options.
export function profileIdiomErrors(profile) {
  const out = [];
  for (const [name, def] of Object.entries(profile.idioms ?? {})) {
    if (!def.fields && !def.options) out.push(`idioms.${name}: needs options (or fields)`);
    for (const e of idiomValueErrors(def, def.default)) out.push(`idioms.${name}.default: ${e}`);
    if (def.chosen !== undefined) for (const e of idiomValueErrors(def, def.chosen, { partial: true })) out.push(`idioms.${name}.chosen: ${e}`);
    for (const k of Object.keys(def.optionNotes ?? {})) if (!(def.options ?? []).includes(k)) out.push(`idioms.${name}.optionNotes: ${k} is not an option`);
  }
  return out;
}

// Errors of a component's platforms.<target>.idioms against the target profile.
export function overrideIdiomErrors(profile, overrides, where) {
  const out = [];
  for (const [name, v] of Object.entries(overrides ?? {})) {
    const def = profile?.idioms?.[name];
    if (!def) { out.push(`${where}.${name}: profile ${profile?.id} has no idiom ${name}${profile?.idioms ? ` (${Object.keys(profile.idioms).join(', ')})` : ''}`); continue; }
    for (const e of idiomValueErrors(def, v, { partial: true })) out.push(`${where}.${name}: ${e}`);
  }
  return out;
}

// Idioms in effect for a component (spec may be omitted: profile level only).
// → { name: { value, source: 'component' | 'chosen' | 'default', unset } }; unset = no chosen in the profile (the AI should decide).
export function resolveIdioms(profile, spec) {
  const over = spec?.platforms?.[profile.id]?.idioms ?? {};
  const out = {};
  for (const [name, def] of Object.entries(profile.idioms ?? {})) {
    const unset = def.chosen === undefined;
    if (def.fields) {
      const value = { ...def.default, ...(isObj(def.chosen) ? def.chosen : {}), ...(isObj(over[name]) ? over[name] : {}) };
      const source = name in over ? 'component' : unset ? 'default' : 'chosen';
      out[name] = { value, source, unset };
    } else {
      const source = name in over ? 'component' : unset ? 'default' : 'chosen';
      out[name] = { value: source === 'component' ? over[name] : unset ? def.default : def.chosen, source, unset };
    }
  }
  return out;
}

// Plain values: { name: value }.
export const idiomValues = (profile, spec) => Object.fromEntries(Object.entries(resolveIdioms(profile, spec)).map(([k, v]) => [k, v.value]));

// One line per idiom for `project.mjs check`: name = value (source), with a hint for unset ones.
export function describeIdioms(profile) {
  return Object.entries(resolveIdioms(profile)).map(([name, r]) => {
    const v = typeof r.value === 'string' ? r.value : JSON.stringify(r.value);
    return { name, value: v, source: r.source, unset: r.unset };
  });
}
