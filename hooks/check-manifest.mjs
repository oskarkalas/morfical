#!/usr/bin/env node
// Morphical plugin hook (PostToolUse): after an edit to a local manifest, seed or profile in a project
// (<project>/morphical/…) it runs `project.mjs check` and returns the result to the agent. Only an extra convenience (D10):
// it blocks nothing except a notice about a failed check. Outside the project's morphical/ folder it does nothing.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

let input = '';
process.stdin.on('data', (d) => (input += d)).on('end', () => {
  let file;
  try { file = JSON.parse(input).tool_input?.file_path; } catch { process.exit(0); }
  const m = file && file.match(/^(.*)[\/\\]morphical[\/\\](components|behaviors|platforms|tokens)[\/\\][^\/\\]+\.ya?ml$|^(.*)[\/\\]morphical[\/\\]seed\.yaml$/);
  if (!m) process.exit(0);
  const project = m[1] ?? m[3];
  if (!fs.existsSync(path.join(project, 'morphical', 'manifest.json'))) process.exit(0); // Morphical core, not a project
  const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
  if (!fs.existsSync(path.join(root, 'node_modules', 'yaml'))) {
    out(`Morphical: cannot run the manifest check, dependencies are missing in ${root} (npm install --omit=dev --workspaces=false).`);
    return;
  }
  const r = spawnSync(process.execPath, [path.join(root, 'tools/project.mjs'), 'check', project], { encoding: 'utf8' });
  const text = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim();
  if (r.status === 0) out(`Morphical check after editing ${path.relative(project, file)}:\n${text}`);
  else console.log(JSON.stringify({ decision: 'block', reason: `Morphical check failed after editing ${path.relative(project, file)}. Fix the local manifest:\n${text}` }));
});

function out(msg) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: msg } }));
}
