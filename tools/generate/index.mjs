#!/usr/bin/env node
// Builds targets from spec and tokens (process B in docs/generation-flow.md).
// Usage: node tools/generate/index.mjs [--strict]
//   --strict  a stale implementation (input hash does not match) is an error, not a warning
import { generateTokens } from './tokens.mjs';
import { generateReact } from './react.mjs';
import { generateSwift } from './swiftui.mjs';
import { generateFigma } from './figma.mjs';
import { generateCompose } from './compose.mjs';
import { generateReactNative } from './react-native.mjs';
import { generateAngular } from './angular.mjs';
import { statsLine } from './lib.mjs';
import fs from 'node:fs';
import YAML from 'yaml';

// A paused target (core/platforms/<id>.yaml status: paused) keeps its components generated and tested; components it
// does not have yet are deferred, not missing.
const paused = (id) => YAML.parse(fs.readFileSync(new URL(`../../core/platforms/${id}.yaml`, import.meta.url), 'utf8')).status === 'paused';
const missing = (id, r) => (paused(id) ? `${r.missing.length} deferred (paused target)` : `${r.missing.length} missing`);

const ready = (c) => `${Object.values(c).filter((x) => x.ready).length}/${Object.keys(c).length} ready for ☑`;

const strict = process.argv.includes('--strict');
try {
  const tokens = generateTokens();
  const { written, report, stats: rs, conformance: rc } = generateReact();
  const swift = generateSwift();
  const compose = generateCompose();
  const rn = generateReactNative();
  const ng = generateAngular();
  const figma = await generateFigma();
  console.log(`tokens      ${tokens.length} files (CSS, Swift)`);
  console.log(`react       ${written.length} files (CSS, contracts, tests, index)`);
  console.log(`implementations ${report.ok.length} current, ${report.stale.length} stale, ${report.missing.length} missing`);
  console.log(`scenarios   ${statsLine(rs)} (${ready(rc)})`);
  for (const s of report.stale) console.log(`  ⚠ stale: ${s}`);
  const st = swift.stats;
  console.log(`swiftui     ${swift.written.length} files (contracts, registry, tests)`);
  console.log(`implementations ${swift.report.ok.length} current, ${swift.report.stale.length} stale, ${missing('swiftui', swift.report)}`);
  console.log(`scenarios   ${statsLine(st)} (${ready(swift.conformance)})`);
  for (const s of swift.report.stale) console.log(`  ⚠ stale: ${s}`);
  console.log(`compose     ${compose.written.length} files (tokens, icons, contracts, tests)`);
  console.log(`implementations ${compose.report.ok.length} current, ${compose.report.stale.length} stale, ${missing('compose', compose.report)}`);
  console.log(`scenarios   ${statsLine(compose.stats)} (${ready(compose.conformance)})`);
  for (const s of compose.report.stale) console.log(`  ⚠ stale: ${s}`);
  console.log(`react-native ${rn.written.length} files (tokens, icons, contracts, tests, index)`);
  console.log(`implementations ${rn.report.ok.length} current, ${rn.report.stale.length} stale, ${rn.report.missing.length} missing`);
  console.log(`scenarios   ${statsLine(rn.stats)} (${ready(rn.conformance)})`);
  for (const s of rn.report.stale) console.log(`  ⚠ stale: ${s}`);
  console.log(`angular     ${ng.written.length} files (tokens, CSS, contracts, tests, index)`);
  console.log(`implementations ${ng.report.ok.length} current, ${ng.report.stale.length} stale, ${ng.report.missing.length} missing`);
  console.log(`scenarios   ${statsLine(ng.stats)} (${ready(ng.conformance)})`);
  for (const s of ng.report.stale) console.log(`  ⚠ stale: ${s}`);
  const fr = figma.report;
  console.log(`figma       ${figma.written.length} scripts (tokens, library sections) in build/figma/`);
  console.log(`implementations ${fr.ok.length} current, ${fr.stale.length} stale, ${fr.missing.length} missing; scenarios ${fr.scenarios}`);
  for (const s of fr.stale) console.log(`  ⚠ stale: ${s}`);
  if (strict && (report.stale.length || swift.report.stale.length || compose.report.stale.length || rn.report.stale.length || ng.report.stale.length || fr.stale.length)) process.exit(1);
} catch (e) {
  console.error(`✗ ${e.message}`);
  process.exit(1);
}
