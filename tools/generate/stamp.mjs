// Stamping and verifying the LLM-written files (D1, D12). Each such file starts with the header
//   @morphical-generated <ID> <Name> <spec version> inputs:<hash> output:<hash>
// inputs = hash of the manifest and the interfaces of its direct dependencies (lib.mjs inputHash): which manifest state the
// code was written from. output = hash of the file itself: proof that nobody edited it after it was generated and reviewed.
//
//   npm run stamp [-- --reviewed ID…] [--model <id>] [--via <skill or prompt>]
//       Fills inputs:HASH in new files and the output hash of every file it touches, and records them in the lockfile
//       (morphical.lock.json). --reviewed: files of these IDs get the current spec version and hashes, only after the file was
//       reviewed or regenerated and matches the manifest (the tool does not check the content). --model and --via record
//       which model and which skill or prompt wrote the code (also MORPHICAL_MODEL, MORPHICAL_VIA). --target react,angular:
//       only the folders of these targets (parallel agents, one per target). --reviewed never marks files of a paused
//       target as reviewed unless --target names it (their stale files wait for the catch-up block).
//   npm run verify
//       Fails when a file was edited after stamping (output hash), is not in the lockfile, or is stale (manifest changed).
// In a project (D9) the same over the local set: node tools/project.mjs stamp|verify <project>.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { CTX, ROOT, inputHash, getSpec, morphicalSource } from './lib.mjs';

export const CORE_DIRS = [
  'packages/react/src/components', 'packages/react/src/fixtures', 'packages/react/src/behaviors',
  'packages/swiftui/Sources/Morphical/Components', 'packages/swiftui/Conformance/Host/Fixtures', 'packages/swiftui/Sources/Morphical/Behaviors', 'packages/figma/components',
  'packages/compose/morphical/src/main/kotlin/dev/morphical/components', 'packages/compose/morphical/src/main/kotlin/dev/morphical/behaviors', 'packages/compose/morphical/src/test/kotlin/dev/morphical/conformance/fixtures',
  'packages/react-native/src/components', 'packages/react-native/src/fixtures', 'packages/react-native/src/behaviors',
  'packages/angular/src/components', 'packages/angular/src/fixtures', 'packages/angular/src/behaviors',
];
export const LOCK = 'morphical.lock.json';
// Before the rename to Morphical (0.3.0) the lockfile was morfical.lock.json and headers said @morfical-generated.
// Both are still read; stamp migrates them (renames the lockfile, rewrites the header of a file it touches).
const LEGACY_LOCK = 'morfical.lock.json';
function migrateLock(lockPath) {
  const legacy = path.join(path.dirname(lockPath), LEGACY_LOCK);
  if (path.basename(lockPath) === LOCK && !fs.existsSync(lockPath) && fs.existsSync(legacy)) return legacy;
  return lockPath;
}

const HEADER = /@(?:morphical|morfical)-generated (\S+) (\S+) (\S+) inputs:(\S+)(?: output:(\S+))?/;
// Output hash: the file with its own output value blanked out, line endings normalized.
export function outputHash(text) {
  // The prefix is kept as written (legacy @morfical-generated files keep their hash).
  const norm = text.replace(/\r\n/g, '\n').replace(HEADER, (m) => `${m.replace(/ output:\S+$/, '')} output:-`);
  return crypto.createHash('sha256').update(norm).digest('hex').slice(0, 16);
}
const withOutput = (text, h) => text.replace(HEADER, (m) => `${m.replace(/ output:\S+$/, '')} output:${h}`);

function* headerFiles(dirs) {
  for (const d of dirs) {
    const dir = path.join(CTX.outRoot, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).sort()) {
      const p = path.join(dir, f);
      if (!fs.statSync(p).isFile()) continue;
      const text = fs.readFileSync(p, 'utf8');
      if (text.includes('@morphical-generated') || text.includes('@morfical-generated')) yield { rel: path.posix.join(d, f), p, text };
    }
  }
}

const readLock = (lockPath) => fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, 'utf8'))
  : { about: 'Morphical lockfile (D12): for each LLM-written file, the manifest state it was written from (inputs), the hash of the reviewed file (output), and the model and skill or prompt that wrote it. Written by stamp, checked by verify. Do not edit by hand.', files: {} };
const generatorCommit = morphicalSource;

// dirs: folders relative to CTX.outRoot. Returns the number of stamped files.
export function stamp(dirs, reviewed = [], { lockPath = path.join(CTX.outRoot, LOCK), model = process.env.MORPHICAL_MODEL ?? process.env.MORFICAL_MODEL, via = process.env.MORPHICAL_VIA ?? process.env.MORFICAL_VIA, skipReviewed = [] } = {}) {
  const legacyLock = migrateLock(lockPath);
  const lock = readLock(legacyLock);
  const today = new Date().toISOString().slice(0, 10);
  let n = 0;
  for (const { rel, p, text } of headerFiles(dirs)) {
    let s = text;
    const hm = s.match(HEADER);
    if (!hm) throw new Error(`${rel}: malformed @morphical-generated header (expected <ID> <Name> <version> inputs:<hash>).`);
    const id = hm[1];
    const isReviewed = reviewed.includes(id) && !skipReviewed.some((x) => rel.startsWith(x));
    // A touched legacy header is rewritten to the new prefix.
    if (s.includes('@morfical-generated')) s = s.replace('@morfical-generated', '@morphical-generated');
    if (isReviewed) {
      if (hm[4] === inputHash(id) && hm[5] && hm[5] === outputHash(s)) console.log(`  note: ${id} was not affected by a manifest change and the file is unchanged (${rel})`);
      else if (hm[4] === inputHash(id)) console.log(`  ⚠ ${id}: regenerated outside the impact set (no manifest change reached it): ${rel}`);
      s = s.replace(HEADER, () => `@morphical-generated ${id} ${hm[2]} ${getSpec(id).version} inputs:HASH${hm[5] ? ` output:${hm[5]}` : ''}`);
    }
    const fillInputs = s.includes('inputs:HASH');
    const entry = lock.files[rel];
    const touched = fillInputs || !hm[5] || hm[5] === 'HASH' || !entry;
    if (!touched) continue;
    if (fillInputs) s = s.split('inputs:HASH').join(`inputs:${inputHash(id)}`);
    const h = outputHash(s);
    s = withOutput(s, h);
    if (s !== text) fs.writeFileSync(p, s);
    const m = s.match(HEADER);
    const keep = entry && !isReviewed && !fillInputs ? { model: entry.model, via: entry.via } : {};
    lock.files[rel] = { id, version: m[3], inputs: m[4], output: h, model: model ?? keep.model ?? null, via: via ?? keep.via ?? null, stamped: today };
    console.log(`${rel} ${id}`);
    n++;
  }
  // entries of files that no longer exist
  for (const rel of Object.keys(lock.files)) if (dirs.some((d) => rel.startsWith(`${d}/`)) && !fs.existsSync(path.join(CTX.outRoot, rel))) delete lock.files[rel];
  if (n || !fs.existsSync(lockPath)) {
    lock.contractVersion = CTX.contractVersion;
    lock.generator = { morphical: generatorCommit() };
    lock.files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
    fs.writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
  }
  if (legacyLock !== lockPath && fs.existsSync(lockPath)) fs.rmSync(legacyLock);
  console.log(`stamped ${n} files, lockfile ${path.relative(CTX.outRoot, lockPath)}`);
  return n;
}

// A paused target (core/platforms/<id>.yaml status: paused) catches up later from the final specs: its stale files are
// deferred (listed, not a failure). Only in the core repository, where packages/<target> exist.
const TARGET_DIRS = { swiftui: 'packages/swiftui/', compose: 'packages/compose/', react: 'packages/react/', 'react-native': 'packages/react-native/', angular: 'packages/angular/' };
function pausedPrefixes() {
  const dir = path.join(ROOT, 'core/platforms');
  return Object.entries(TARGET_DIRS).filter(([id]) => {
    const f = path.join(dir, `${id}.yaml`);
    return fs.existsSync(f) && /^status:\s*paused\b/m.test(fs.readFileSync(f, 'utf8'));
  }).map(([, prefix]) => prefix);
}

// Returns { edited, unstamped, unlocked, stale, missing, deferred }; prints them. Edited = changed after stamping (by hand or
// outside the flow). deferred = stale files of a paused target; they do not fail verify.
export function verify(dirs, { lockPath = path.join(CTX.outRoot, LOCK), quiet = false } = {}) {
  const lock = readLock(migrateLock(lockPath));
  const r = { edited: [], unstamped: [], unlocked: [], stale: [], missing: [], deferred: [] };
  const paused = pausedPrefixes();
  const seen = new Set();
  for (const { rel, text } of headerFiles(dirs)) {
    seen.add(rel);
    const hm = text.match(HEADER);
    if (!hm || !hm[5] || hm[5] === 'HASH' || hm[4] === 'HASH') { r.unstamped.push(rel); continue; }
    if (outputHash(text) !== hm[5]) r.edited.push(rel);
    const e = lock.files[rel];
    if (!e || e.output !== hm[5] || e.inputs !== hm[4]) r.unlocked.push(rel);
    let current;
    try { current = inputHash(hm[1]); } catch { current = null; }
    if (current !== hm[4]) (paused.some((x) => rel.startsWith(x)) ? r.deferred : r.stale).push(`${rel} ${hm[1]} (${hm[4]} → ${current ?? 'no manifest'})`);
  }
  for (const rel of Object.keys(lock.files)) if (dirs.some((d) => rel.startsWith(`${d}/`)) && !seen.has(rel)) r.missing.push(rel);
  if (!quiet) {
    const total = seen.size;
    const bad = r.edited.length + r.unstamped.length + r.unlocked.length + r.stale.length + r.missing.length;
    console.log(`verify      ${total} LLM files: ${r.edited.length} edited after stamp, ${r.unstamped.length} unstamped, ${r.unlocked.length} not in the lockfile, ${r.stale.length} stale, ${r.missing.length} missing${r.deferred.length ? `, ${r.deferred.length} stale on a paused target (deferred)` : ''}`);
    for (const x of r.edited) console.log(`  ✗ edited: ${x} (change the manifest and regenerate, do not edit generated code; after review: stamp --reviewed <ID>)`);
    for (const x of r.unstamped) console.log(`  ✗ unstamped: ${x} (run stamp)`);
    for (const x of r.unlocked) console.log(`  ✗ not in the lockfile: ${x} (run stamp)`);
    for (const x of r.stale) console.log(`  ✗ stale: ${x} (regenerate from the manifest, then stamp --reviewed <ID>)`);
    for (const x of r.missing) console.log(`  ✗ missing: ${x} (in the lockfile, but the file is gone)`);
    if (!bad) console.log('  OK');
  }
  return r;
}
export const verifyFailed = ({ deferred, ...r }) => Object.values(r).some((x) => x.length);

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const opt = (k) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
  if (argv.includes('--verify')) {
    if (verifyFailed(verify(CORE_DIRS))) process.exit(1);
  } else {
    const ri = argv.indexOf('--reviewed');
    const reviewed = ri < 0 ? [] : argv.slice(ri + 1).filter((a, i, all) => !a.startsWith('--') && !['--model', '--via', '--target'].includes(all[i - 1]));
    const targets = opt('target')?.split(',').map((t) => t.trim()).filter(Boolean);
    const prefixes = targets?.map((t) => TARGET_DIRS[t] ?? (t === 'figma' ? 'packages/figma/' : null));
    if (prefixes?.includes(null)) throw new Error(`--target: unknown target in ${opt('target')} (${[...Object.keys(TARGET_DIRS), 'figma'].join(', ')})`);
    const dirs = prefixes ? CORE_DIRS.filter((d) => prefixes.some((x) => `${d}/`.startsWith(x))) : CORE_DIRS;
    stamp(dirs, reviewed, { model: opt('model') ?? process.env.MORPHICAL_MODEL, via: opt('via') ?? process.env.MORPHICAL_VIA, skipReviewed: pausedPrefixes().filter((x) => !prefixes?.includes(x)) });
  }
}
