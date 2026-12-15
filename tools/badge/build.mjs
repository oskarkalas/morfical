#!/usr/bin/env node
// Builds the "Built with Morphical" badge set for the website (docs/brand.md):
//
//   node tools/badge/build.mjs [--out build/badge]
//     svg/<shape>-<size>-<theme>.svg  standalone images (light, dark, one per platform), served at morphical.io/badge/
//     badges.json                     options, availability and every snippet per stack and variant
//     preview.html                    all variants on light and dark backgrounds, for review
//
//   node tools/badge/build.mjs --import-mark <mark.svg>
//     regenerates tools/badge/mark.mjs from the master artwork (one path of absolute M/C commands)
//
// Fails when a theme with fixed colors falls under 4.5:1 for text or 3:1 for the mark.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SHAPES, SIZES, THEMES, STACKS, PLATFORMS, URL, HOSTED, LABEL, variantId, snippet, svgFile, contrastReport,
} from './badge.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };

if (opt('import-mark')) {
  importMark(path.resolve(opt('import-mark')));
  process.exit(0);
}

const OUT = path.resolve(ROOT, opt('out', 'build/badge'));

const report = contrastReport();
for (const r of report) console.log(`${r.ok ? '✓' : '✗'} ${r.theme}: text ${r.text}:1, mark ${r.mark}:1`);
if (report.some((r) => !r.ok)) {
  console.error('Badge contrast below WCAG AA (text 4.5:1, mark 3:1).');
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'svg'), { recursive: true });

const variants = [];
for (const shape of Object.keys(SHAPES)) for (const size of Object.keys(SIZES)) for (const theme of Object.keys(THEMES)) {
  if (theme === 'platform') for (const platform of Object.keys(PLATFORMS)) variants.push({ shape, size, theme, platform });
  else variants.push({ shape, size, theme });
}

const hosted = STACKS.markdown.themes;
for (const v of variants.filter((x) => hosted.includes(x.theme))) {
  fs.writeFileSync(path.join(OUT, 'svg', `${variantId(v)}.svg`), svgFile(v));
}

const snippets = {};
for (const stack of Object.keys(STACKS)) {
  snippets[stack] = {};
  for (const v of variants.filter((x) => STACKS[stack].themes.includes(x.theme))) {
    snippets[stack][variantId(v)] = snippet({ ...v, stack });
  }
}

const describe = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, text: undefined }]));
fs.writeFileSync(path.join(OUT, 'badges.json'), `${JSON.stringify({
  label: LABEL,
  url: URL,
  hosted: `${HOSTED}/<shape>-<size>-<theme or platform>.svg`,
  shapes: describe(SHAPES),
  sizes: SIZES,
  themes: THEMES,
  platforms: PLATFORMS,
  stacks: STACKS,
  defaults: { shape: 'full', size: 'md', theme: 'tokens', stack: 'html' },
  contrast: report,
  snippets,
}, null, 2)}\n`);

// Preview: the html snippets on a light and a dark background (mono follows the text color of each).
const cell = (v) => snippet({ ...v, stack: 'html' });
const rowsFor = Object.keys(THEMES).flatMap((theme) => (theme === 'platform'
  ? Object.keys(PLATFORMS).map((platform) => ({ theme, platform, title: platform }))
  : [{ theme, title: theme }]));
const rows = rowsFor.map(({ theme, platform, title }) => `<tr><th>${title}</th>${['light', 'dark'].map((bgName) => `<td class="${bgName}">${
  Object.keys(SHAPES).map((shape) => Object.keys(SIZES).map((size) => cell({ shape, size, theme, platform })).join(' ')).join('<br>')
}</td>`).join('')}</tr>`).join('\n');
fs.writeFileSync(path.join(OUT, 'preview.html'), `<!doctype html><meta charset="utf-8"><title>${LABEL}: badge preview</title>
<style>body{font-family:system-ui;margin:24px}td{padding:16px;vertical-align:top}td a{display:inline-block;line-height:0;margin:4px}
.light{background:#fff;color:#111827}.dark{background:#0b0f19;color:#e5e7eb}th{text-align:left;padding-right:16px}
.dark{--mf-color-fg-default:#EFEDE7;--mf-color-bg-default:#0b0f19;--mf-color-border-default:#2C2C29}</style>
<table>${rows}</table>
`);

console.log(`Badges: ${variants.length} variants, ${Object.values(snippets).reduce((n, s) => n + Object.keys(s).length, 0)} snippets → ${path.relative(ROOT, OUT)}`);

function importMark(file) {
  const svg = fs.readFileSync(file, 'utf8');
  const paths = [...svg.matchAll(/<path[^>]* d="([^"]*)"/g)].map((m) => m[1]);
  if (paths.length !== 1) throw new Error(`Expected one <path>, found ${paths.length}`);
  const d = paths[0];
  if (/[^MCZz\d\s.,-]/.test(d) || !/^\s*M/.test(d)) throw new Error('Expected only absolute M and C commands');
  const scale = Number(svg.match(/scale\(([\d.]+)\)/)?.[1] ?? 1);
  const nums = d.match(/-?\d+(\.\d+)?/g).map(Number);
  const pts = [];
  for (let i = 0; i < nums.length; i += 2) pts.push([nums[i] * scale, nums[i + 1] * scale]);
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const minX = Math.min(...xs); const minY = Math.min(...ys);
  const H = 400; // integer units: smooth at any badge size, about 2.6 kB of path data
  const s = H / (Math.max(...ys) - minY);
  const r = pts.map(([x, y]) => [Math.round((x - minX) * s), Math.round((y - minY) * s)]);
  const W = Math.round((Math.max(...xs) - minX) * s);
  const fmt = (a) => a.map((v, i) => (i && v >= 0 ? ' ' : '') + v).join('');
  let cur = r[0];
  const segs = [];
  for (let i = 1; i + 2 < r.length; i += 3) {
    segs.push(fmt([r[i], r[i + 1], r[i + 2]].flatMap(([x, y]) => [x - cur[0], y - cur[1]])));
    cur = r[i + 2];
  }
  const rel = `M${r[0][0]} ${r[0][1]}c${segs.join(' ')}z`;
  const target = path.join(HERE, 'mark.mjs');
  fs.writeFileSync(target, `// The Morphical butterfly mark for the attribution badge (see docs/brand.md). Generated by
// \`node tools/badge/build.mjs --import-mark <mark.svg>\` from the master artwork; do not edit by hand.
// The mark is a trademark outside the Apache 2.0 license (NOTICE): use it only through the official badge.

export const MARK = {
  width: ${W},
  height: ${H},
  // One closed outline: M + cubic segments (relative), for SVG and react-native-svg.
  d: ${JSON.stringify(rel)},
  // The same outline as absolute points: x0 y0, then (c1x c1y c2x c2y x y) per cubic segment, for SwiftUI and Compose.
  points: [${r.flat().join(',')}],
};
`);
  console.log(`Mark ${W}×${H}, ${rel.length} characters of path data → ${path.relative(ROOT, target)}`);
}
