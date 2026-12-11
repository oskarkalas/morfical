#!/usr/bin/env node
// Morfical plugin hook (PostToolUse): after an edit to a local manifest, seed or profile in a project
// (<project>/morfical/…) it runs `project.mjs check` and returns the result to the agent. Only an extra convenience (D10):
// it blocks nothing except a notice about a failed check. Outside the project's morfical/ folder it does nothing.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  let file;
  try { file = JSON.parse(input).tool_input?.file_path; } catch { process.exit(0); }
  const m = file && file.match(/^(.*)[\/\\]morfical[\/\\](components|behaviors|platforms|tokens)[\/\\][^\/\\]+\.ya?ml$|^(.*)[\/\\]morfical[\/\\]seed\.yaml$/);
  if (!m) process.exit(0);
  const project = m[1] ?? m[3];
  if (!fs.existsSync(path.join(project, 'morfical', 'manifest.json'))) process.exit(0); // Morfical core, not a project
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  if (!fs.existsSync(path.join(root, 'node_modules', 'yaml'))) {
    out(`Morfical: cannot run the manifest check, dependencies are missing in ${root} (npm install --omit=dev --workspaces=false).`);
    return;
  }
  const r = spawnSync(process.execPath, [path.join(root, 'tools/project.mjs'), 'check', project], { encoding: 'utf8' });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
  if (r.status === 0) out(`Morfical check after editing ${path.relative(project, file)}:\n${text}`);
  else console.log(JSON.stringify({ decision: 'block', reason: `Morfical check failed after editing ${path.relative(project, file)}. Fix the local manifest:\n${text}` }));
});

function out(msg) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
}
