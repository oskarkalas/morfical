#!/usr/bin/env node
// Data for the documentation website: one JSON with the catalog, every spec (components and behaviors) and the
// conformance results per target. The website renders it; the repository stays the single source of truth.
//
//   node tools/docs-data.mjs [--out build/docs/morphical-docs.json]
//
// Reads core/components, core/behaviors, CATALOG.md, build/conformance/<target>.json (run `npm run generate` first)
// and packages/figma/components (Figma library coverage). Writes nothing else.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, loadSpecs } from './generate/lib.mjs';

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const OUT = path.resolve(process.env.INIT_CWD ?? process.cwd(), opt('out', path.join(ROOT, 'build/docs/morphical-docs.json')));

// Catalog: sections with their items (ID, name, description, dependencies, phase, status).
function parseCatalog() {
  const sections = [];
  let current = null;
  for (const line of fs.readFileSync(path.join(ROOT, 'CATALOG.md'), 'utf8').split('\n')) {
    const h = line.match(/^## \d+\.\s+(.*?)\s+\(([A-Z]{3})\)\s*$/);
    if (h) { current = { prefix: h[2], title: h[1], items: [] }; sections.push(current); continue; }
    if (line.startsWith('## ')) { current = null; continue; }
    const m = line.match(/^\|\s*([A-Z]{3}-\d{2})\s*\|/);
    if (!m || !current) continue;
    const [id, name, description, deps, phase, status] = line.split('|').slice(1, -1).map((c) => c.trim());
    current.items.push({ id, name, description, dependsOn: deps === '–' ? [] : deps.split(',').map((d) => d.trim()), phase, status });
  }
  return sections;
}

const TARGETS = ['react', 'angular', 'swiftui', 'compose', 'react-native'];
const conformance = {};
for (const t of TARGETS) {
  const p = path.join(ROOT, 'build/conformance', `${t}.json`);
  conformance[t] = fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
}
const figmaDir = path.join(ROOT, 'packages/figma/components');
const inFigma = new Set(fs.existsSync(figmaDir) ? fs.readdirSync(figmaDir).map((f) => f.replace(/\.js$/, '')) : []);

const specs = loadSpecs();
const dependents = {};
for (const [id, { spec }] of specs) for (const d of spec.dependsOn ?? []) (dependents[d] ??= []).push(id);

const items = [...specs.values()].map(({ spec, file }) => {
  const results = {};
  for (const t of TARGETS) {
    const c = conformance[t]?.components?.[spec.id];
    if (c) results[t] = { stats: c.stats, ready: c.ready, scenarios: c.scenarios };
  }
  if (spec.anatomy) results.figma = { inLibrary: inFigma.has(spec.name) };
  return {
    ...spec,
    file: path.relative(ROOT, path.isAbsolute(file) ? file : path.join(ROOT, file)),
    dependents: (dependents[spec.id] ?? []).sort(),
    results,
  };
}).sort((a, b) => a.id.localeCompare(b.id));

let commit = 'unknown';
try { commit = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim(); } catch {}

const data = {
  generatedFrom: { repository: 'https://github.com/oskarkalas/morphical', commit },
  targets: Object.fromEntries(TARGETS.map((t) => [t, conformance[t]?.stats ?? null])),
  catalog: parseCatalog(),
  specs: items,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(data, null, 2)}\n`);
const comps = items.filter((s) => s.anatomy).length;
console.log(`docs data → ${path.relative(process.cwd(), OUT)}  (${comps} components, ${items.length - comps} behaviors, ${data.catalog.reduce((n, s) => n + s.items.length, 0)} catalog items, commit ${commit})`);
