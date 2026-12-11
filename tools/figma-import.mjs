// Reverse import from Figma (D5, role 3): builds a review diff from the results of the build/figma/import/*.js scripts.
//
//   node tools/figma-import.mjs [directory]            review diff into <directory>/review.md (default build/figma-import)
//   node tools/figma-import.mjs [directory] --apply    also writes approved token changes into brand/seed.yaml (overrides)
//
// Input: tokens.json (result of import/tokens.js) and <group>.json (result of import/<group>.js), as use_figma returned them.
// Component appearance changes are not written automatically: a spec change means a new version and regenerated implementations,
// so the diff says where in the spec the value is defined and what changed in Figma.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { ROOT, MODES, loadSpecs, tokenIndex } from './generate/lib.mjs';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const dir = path.resolve(ROOT, args.find((a) => !a.startsWith('--')) ?? 'build/figma-import');
if (!fs.existsSync(dir)) { console.error(`Missing ${path.relative(ROOT, dir)}: save the results of the build/figma/import/*.js scripts into it.`); process.exit(1); }

const read = (f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
const MODE_KEY = { Light: 'light', Dark: 'dark', 'High contrast': 'highContrast' };
const tokens = tokenIndex('light');
const md = [];
const overrides = {};

// --- tokens ---------------------------------------------------------------------------------------------------------

/** A Figma variable value as an override value in the seed (alias {path}, px number, hex, opacity 0–1). */
function overrideValue(name, v) {
  if (typeof v === 'string' && v.startsWith('@')) return `{${v.slice(1).replace(/\//g, '.')}}`;
  if (name.startsWith('opacity/') && typeof v === 'number') return Math.round(v * 10) / 1000;
  return v;
}

if (fs.existsSync(path.join(dir, 'tokens.json'))) {
  const t = read('tokens.json');
  md.push('## Tokens', '');
  if (!t.diffs.length && !t.missing.length && !t.extra.length && !t.text.length) md.push('No changes.', '');
  const byToken = new Map();
  for (const d of t.diffs) {
    const p = d.name.replace(/\//g, '.');
    if (!tokens.has(p)) { md.push(`- \`${p}\` (${d.mode}): ${JSON.stringify(d.tokens)} → ${JSON.stringify(d.figma)}. Field of a composite token (shadow, focus), write it by hand into the seed or a recipe.`); continue; }
    if (!byToken.has(p)) byToken.set(p, []);
    byToken.get(p).push(d);
  }
  if (byToken.size) {
    md.push('| Token | Mode | Tokens | Figma | Entry in `brand/seed.yaml` |', '|---|---|---|---|---|');
    for (const [p, ds] of byToken) {
      const single = ds.length === 1 && ds[0].mode === 'Value';
      const val = single ? overrideValue(ds[0].name, ds[0].figma) : Object.fromEntries(ds.map((d) => [MODE_KEY[d.mode], overrideValue(d.name, d.figma)]));
      overrides[p] = val;
      for (const d of ds) md.push(`| \`${p}\` | ${d.mode} | ${JSON.stringify(d.tokens)} | ${JSON.stringify(d.figma)} | \`overrides.${p}: ${JSON.stringify(val)}\` |`);
    }
    md.push('');
  }
  if (t.missing.length) md.push(`Variables missing in Figma (run \`build/figma/tokens.js\`): ${t.missing.map((x) => `\`${x}\``).join(', ')}.`, '');
  if (t.extra.length) md.push(`**New variables in Figma** (proposal for a new token, review): ${t.extra.map((x) => `\`${x}\``).join(', ')}.`, '');
  for (const s of t.text) md.push(`- Text style \`${s.name}\` ${s.prop}: ${JSON.stringify(s.tokens)} → ${JSON.stringify(s.figma)} (type scale in the seed, by hand).`);
  if (t.text.length) md.push('');
}

// --- components -----------------------------------------------------------------------------------------------------

const specs = loadSpecs();
const matchWhen = (when, axes) => Object.entries(when ?? {}).every(([k, v]) => k === '$state' || (v && typeof v === 'object' ? ('in' in v ? v.in.includes(axes[k]) : axes[k] !== v.not) : axes[k] === v));
const parseVariant = (name) => Object.fromEntries(name.split(', ').filter((x) => x.includes('=')).map((x) => x.split('=')));

/** Where in the spec the value of a part's property is defined for a given variant (the last layer wins, like mfStyle). */
function locate(spec, part, prop, variant) {
  const axes = parseVariant(variant);
  const v = spec.visual ?? {};
  let loc = v.base?.[part]?.[prop] !== undefined ? { path: `visual.base.${part}.${prop}`, value: v.base[part][prop] } : null;
  (v.variants ?? []).forEach((x, i) => { if (matchWhen(x.when, axes) && x.parts?.[part]?.[prop] !== undefined) loc = { path: `visual.variants[${i}].parts.${part}.${prop}`, value: x.parts[part][prop] }; });
  if (axes.state && v.states?.[axes.state]?.[part]?.[prop] !== undefined) loc = { path: `visual.states.${axes.state}.${part}.${prop}`, value: v.states[axes.state][part][prop] };
  return loc;
}

/** Tokens with the same value as the raw value from Figma (the designer detached the variable and entered a number or color). */
function candidates(raw, prop) {
  const val = raw.replace(/^raw:/, '');
  const kinds = { background: 'color', foreground: 'color', borderColor: 'color' };
  const out = [];
  for (const [p, t] of tokens) {
    if (kinds[prop] === 'color' ? t.type === 'color' && String(t.value).toUpperCase() === val.toUpperCase() && !p.startsWith('color.palette')
      : t.type === 'dimension' && typeof t.value === 'object' && String(t.value.value) === val) out.push(`{${p}}`);
  }
  return out.slice(0, 4);
}

const groups = fs.readdirSync(dir).filter((f) => /^\d-.*\.json$/.test(f)).sort();
let changed = 0;
const outdated = [];
for (const g of groups) {
  for (const r of read(g)) {
    const spec = specs.get(r.id)?.spec;
    const issues = r.diffs.length + r.variants.missing.length + r.variants.extra.length + r.layers.length + (r.missingSet ? 1 : 0);
    if (!issues) { if (r.built && r.built !== r.spec) outdated.push(`${r.id} ${r.set} (${r.built} → ${r.spec})`); continue; }
    changed++;
    md.push(`## ${r.id} ${r.set}`, '');
    if (r.missingSet) { md.push('The component set is missing in Figma (deleted or renamed). Rebuild the group.', ''); continue; }
    if (r.built !== r.spec) md.push(`**Conflict:** the library was built from spec ${r.built ?? '?'}, the current spec is ${r.spec}. Differences may come from the spec change, not from the designer: decide by hand, or rebuild the group first and repeat the edits in Figma.`, '');
    if (r.diffs.length) {
      md.push('| Part | Property | Variants | Spec | Figma | Source in spec | Proposal |', '|---|---|---|---|---|---|---|');
      for (const d of r.diffs) {
        const v0 = d.variants[0] === '*' ? '' : d.variants[0];
        const loc = d.prop === '(layer)' ? null : locate(spec, d.part.replace(/#\d+$/, ''), d.prop, v0);
        let hint;
        if (d.prop === '(layer)') hint = 'layer missing: proposal to change the anatomy or the builder (review)';
        else if (d.figma.startsWith('raw:')) {
          const c = candidates(d.figma, d.prop);
          hint = `detached variable, ${c.length ? `token with the same value: ${c.join(', ')}` : 'no token has this value (new token, or revert)'}`;
        } else if (!loc) hint = `add \`${d.prop}: "${d.figma}"\` to \`visual\` (part ${d.part})`;
        else if (/\$[a-z]/.test(String(loc.value))) hint = 'the spec value is a pattern with $prop: change the pattern or add an exception in `visual.variants`';
        else if (d.variants[0] === '*' || d.variants.length > 1 && !v0.includes('state=')) hint = `\`${loc.path}: "${d.figma}"\``;
        else hint = `only in a variant: exception in \`visual.variants\` with \`when\` per \`${d.variants.join('`, `')}\``;
        md.push(`| ${d.part} | ${d.prop} | ${d.variants.join(', ')} | \`${d.spec}\` | \`${d.figma}\` | ${loc ? `\`${loc.path}\`` : '–'} | ${hint} |`);
      }
      md.push('');
    }
    if (r.variants.missing.length) md.push(`Missing variants: ${r.variants.missing.join('; ')} (rebuild the group).`, '');
    if (r.variants.extra.length) md.push(`**New variants in Figma** (proposal to change axes or states in the spec, review): ${r.variants.extra.join('; ')}.`, '');
    if (r.layers.length) md.push(`**New layers** (proposal to change the anatomy, review): ${r.layers.join('; ')}.`, '');
  }
}
if (groups.length && !changed) md.push('## Components', '', 'No changes.', '');
if (outdated.length) md.push('## Built from an older spec', '', `No appearance differences, they will align at the next rebuild of the group: ${outdated.join(', ')}.`, '');

const head = [
  '# Review diff: Figma → project', '',
  `Generated by \`node tools/figma-import.mjs\` from ${['tokens.json', ...groups].filter((f) => fs.existsSync(path.join(dir, f))).map((f) => `\`${f}\``).join(', ')}.`,
  '`--apply` writes token changes into `brand/seed.yaml` (overrides), component changes go into the spec by hand (new version, regeneration).', '',
];
const out = [...head, ...md].join('\n');
fs.writeFileSync(path.join(dir, 'review.md'), out);
console.log(out);

if (apply) {
  if (!Object.keys(overrides).length) { console.log('\n--apply: no token changes to write.'); process.exit(0); }
  const seedPath = path.join(ROOT, 'brand/seed.yaml');
  // Targeted write into the overrides block: the rest of the seed (comments, formatting) stays as it is.
  const src = fs.readFileSync(seedPath, 'utf8');
  const cur = YAML.parse(src).overrides ?? {};
  for (const [p, v] of Object.entries(overrides)) {
    const merged = v && typeof v === 'object' && cur[p] && typeof cur[p] === 'object' ? { ...cur[p], ...v } : v;
    cur[p] = merged && typeof merged === 'object' && MODES.every((m) => m in merged) && MODES.every((m) => merged[m] === merged.light) ? merged.light : merged;
  }
  const block = 'overrides:\n' + Object.entries(cur).map(([k, v]) => `  ${k}: ${JSON.stringify(v).replace(/"([a-zA-Z]+)":/g, '$1: ')}`).join('\n') + '\n';
  const lines = src.split('\n');
  const i = lines.findIndex((l) => /^overrides:/.test(l));
  let j = i + 1;
  if (i >= 0 && !/^overrides:\s*\{\s*\}/.test(lines[i])) while (j < lines.length && /^\s+\S|^\s*$/.test(lines[j]) && !(lines[j] === '' && j === lines.length - 1)) j++;
  const out = i < 0 ? src.replace(/\n?$/, '\n\n') + block : [...lines.slice(0, i), ...block.trimEnd().split('\n'), ...lines.slice(j)].join('\n');
  fs.writeFileSync(seedPath, out);
  console.log(`\n--apply: ${Object.keys(overrides).length} token changes written to brand/seed.yaml (overrides). Next: npm run check, tests, rebuild the library.`);
}
