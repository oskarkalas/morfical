#!/usr/bin/env node
// Writes tools/released-support.json: for every file export copies into a project besides the manifests (schemas,
// platform profiles, token recipes, README.md), the hashes it had in each released version (git tags v*).
// upgrade uses them to recognise an unchanged copy in a project whose manifest.json does not record the hashes yet
// (exported before 0.3.1). Run at every release (CONTRIBUTING.md, release checklist), after tagging is not needed:
// the release being made is the current core, which upgrade compares with directly.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 << 20 });
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16); // as in tools/project.mjs

// The README is the template literal returned by readme() in that version's tools/project.mjs (static text).
function readmeAt(tag) {
  const src = git('show', `${tag}:tools/project.mjs`);
  const m = src.match(/\nfunction readme\(\) \{\n {2}return (`[\s\S]*?`);\n\}/);
  if (!m) throw new Error(`${tag}: readme() not found`);
  if (/\$\{/.test(m[1])) throw new Error(`${tag}: readme() is not static text`);
  return new Function(`return ${m[1]};`)();
}

const out = {};
const add = (rel, content) => { (out[rel] ??= new Set()).add(sha(content)); };
for (const tag of git('tag', '-l', 'v*').split('\n').filter(Boolean)) {
  for (const f of git('ls-tree', '-r', '--name-only', tag, 'core/schema', 'core/platforms', 'core/tokens/recipes.yaml').split('\n').filter(Boolean)) {
    if (!/\.(json|yaml)$/.test(f)) continue;
    add(f.replace(/^core\//, ''), git('show', `${tag}:${f}`));
  }
  add('README.md', readmeAt(tag));
}
const json = Object.fromEntries(Object.keys(out).sort().map((k) => [k, [...out[k]].sort()]));
fs.writeFileSync(path.join(ROOT, 'tools/released-support.json'), `${JSON.stringify(json, null, 2)}\n`);
console.log(`tools/released-support.json: ${Object.keys(json).length} files, ${Object.values(json).flat().length} hashes`);
