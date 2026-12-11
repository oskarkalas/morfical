#!/usr/bin/env node
// Morfical CLI: the project tools (D9–D13) behind one command, for a project that installs Morfical as a dev dependency
// (npm i -D github:oskarkalas/morfical) or runs it with npx. The project folder defaults to the current folder.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const [cmd, ...rest] = process.argv.slice(2);

const HELP = `morfical ${pkg.version}: context for AI-generated UI components (manifests, tokens, conformance kits)

Usage: morfical <command> [project folder] [options]      (project folder defaults to the current folder)

  catalog [query] [--spec] [--json]          what Morfical offers; ● marks what the project already has
  export [ID…] [--target react,swiftui,compose] [--to <folder>] [--no-agents]
                                             copy manifests with their dependencies into morfical/ (never overwrites),
                                             add a Morfical block to AGENTS.md and CLAUDE.md
  check [--json]                             validate the local manifests, guardrails (D11) and adapters (D13)
  generate --target <t> [--into <folder>] [--strict]
                                             tokens, contracts and conformance tests from the local manifests
  stamp [--target <t>] [--reviewed ID…] [--model <id>] [--via <skill>]
                                             input and output hashes into LLM-written files, morfical.lock.json (D12)
  verify                                     fail on generated code edited by hand, unstamped or stale (CI, pre-commit)
  upgrade [ID…] [--apply] [--accept ID…]     newer Morfical manifests as proposals for review (D13)
  tokens --seed <seed.yaml> [--recipes <file>] [--specs <dir>] --out <dir>
                                             derive tokens from a seed and check contrast

Guide: ${path.join(ROOT, 'docs/guide.md')}
Docs:  https://morfical.com/docs/`;

const PROJECT_COMMANDS = new Set(['catalog', 'export', 'check', 'generate', 'stamp', 'verify', 'upgrade']);

if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
  console.log(HELP);
} else if (cmd === '--version' || cmd === '-v' || cmd === 'version') {
  console.log(pkg.version);
} else if (PROJECT_COMMANDS.has(cmd)) {
  // tools/project.mjs reads process.argv.slice(2) = [command, …]: the same shape as here.
  await import(pathToFileURL(path.join(ROOT, 'tools/project.mjs')).href);
} else if (cmd === 'tokens') {
  process.argv = [process.argv[0], path.join(ROOT, 'tools/derive-tokens.mjs'), ...rest];
  await import(pathToFileURL(path.join(ROOT, 'tools/derive-tokens.mjs')).href);
} else {
  console.error(`✗ unknown command ${cmd}\n\n${HELP}`);
  process.exit(1);
}
