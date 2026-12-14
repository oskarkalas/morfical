// Spec and tokens → deterministic parts of the Angular target (a stack on the web, same DOM contract as React):
//   - src/generated/tokens.css              the same token CSS as React (tokens.mjs)
//   - src/generated/<Name>.css              the same component CSS as React (componentCss in react.mjs)
//   - src/generated/<Name>.contract.ts      metadata, prop types, defaults, states and an abstract directive <Name>Contract
//                                           with the signal inputs and outputs of the spec and the resolved contract
//   - test/conformance/<ID>.<Name>.test.ts  conformance scenarios as Vitest tests (browser mode, the same harness API as React)
//   - src/index.ts                          package index
// The component (src/components/<Name>.ts, optional <Name>.css), behaviors (src/behaviors) and fixtures
// (src/fixtures/<Name>.fixture.ts) are written by an LLM from the spec and the contract. This script checks their input hash.
import fs from 'node:fs';
import path from 'node:path';
import {
  CTX, loadSpecs, inputHash, camel, partClass, writeFile, GENERATED_HEADER,
  getPlatform, buildScenario, emptyStats, readyForDone,
} from './lib.mjs';
import { componentCss, visualProps, stepCode, LABEL, HEADER_RE } from './react.mjs';
import { tokensCss } from './tokens.mjs';

export const TARGET = 'angular';
const PKG = CTX.pkg[TARGET];
// Roles and states are translated through the angular profile (the same WAI-ARIA values as react.yaml, D8).
const PLATFORM = () => getPlatform(TARGET);
const J = (v) => JSON.stringify(v);

// --- contract (TS) --------------------------------------------------------

const PAYLOAD_TS = { boolean: 'boolean', string: 'string', number: 'number', integer: 'number', pointerType: 'PointerType', key: 'string', value: 'unknown' };

function propTsBase(p) {
  switch (p.type) {
    case 'enum': return p.values.map(J).join(' | ');
    case 'boolean': return 'boolean';
    case 'string': return 'string';
    case 'number': case 'integer': return 'number';
    case 'node': return 'MfContent';
    case 'icon': return p.required ? 'IconName' : 'IconName | null';
    default: return 'unknown';
  }
}
// Default null: the prop can be explicitly empty (the same types as the React contract).
const propTs = (p) => (p.default === null && p.type !== 'icon' ? `${propTsBase(p)} | null` : propTsBase(p));

// children is projected content (ng-content), every other prop is a signal input.
const inputsOf = (spec) => Object.entries(spec.props ?? {}).filter(([k]) => k !== 'children');
// Spec event onPress → output press (Angular outputs have no on prefix; onOpenChange → openChange, the model() pair of open).
export const outputName = (e) => (/^on[A-Z]/.test(e) ? e.charAt(2).toLowerCase() + e.slice(3) : e);

// Signal input with the spec default. A boolean or number with a concrete default takes attribute values too
// (<mf-text truncate>); without a default, unset stays undefined (no transform, booleanAttribute would turn it into false).
function inputDecl(p) {
  const t = propTs(p);
  const transform = p.type === 'boolean' && typeof p.default === 'boolean' ? 'booleanAttribute'
    : ['number', 'integer'].includes(p.type) && typeof p.default === 'number' ? 'numberAttribute' : null;
  if (p.required) return transform ? `input.required<${t}, unknown>({ transform: ${transform} })` : `input.required<${t}>()`;
  if ('default' in p) return transform ? `input<${t}, unknown>(${J(p.default)}, { transform: ${transform} })` : `input<${t}>(${J(p.default)})`;
  return `input<${t}>()`;
}

const RESERVED = new Set(['contract', 'interaction', 'classes']);

export function componentContract(spec) {
  const N = spec.name;
  const lc = camel([N]);
  const inputs = inputsOf(spec);
  const events = Object.entries(spec.events ?? {});
  const states = Object.entries(spec.states ?? {}).sort((a, b) => a[1].priority - b[1].priority);
  const interactionStates = states.filter(([, s]) => s.from).map(([n]) => n);
  const defaults = Object.fromEntries(inputs.filter(([, p]) => 'default' in p).map(([k, p]) => [k, p.default]));
  const dataProps = visualProps(spec);
  const members = [...inputs.map(([k]) => k), ...events.map(([e]) => outputName(e))];
  for (const m of members) if (RESERVED.has(m)) throw new Error(`${spec.id}: ${m} collides with a member of ${N}Contract (Angular).`);
  if (new Set(members).size !== members.length) throw new Error(`${spec.id}: an output name collides with an input (Angular).`);
  const hasRepeat = Object.values(spec.anatomy ?? {}).some((a) => a.repeat);
  const ng = ['Directive', 'computed', 'signal'];
  if (inputs.length) ng.push('input');
  if (events.length) ng.push('output');
  if (inputs.some(([, p]) => inputDecl(p).includes('booleanAttribute'))) ng.push('booleanAttribute');
  if (inputs.some(([, p]) => inputDecl(p).includes('numberAttribute'))) ng.push('numberAttribute');
  const rt = ['resolveContract', ...(hasRepeat ? ['resolveItemState'] : []), 'type StateDef', 'type PointerType', 'type IconName', 'type MfContent'];

  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version}`)}\n`;
  s += `import { ${ng.sort().join(', ')} } from '@angular/core';\n`;
  s += `import { ${rt.join(', ')} } from '../runtime';\n\n`;
  s += `export const ${lc}Meta = {\n  id: ${J(spec.id)},\n  name: ${J(N)},\n  version: ${J(spec.version)},\n  inputHash: ${J(inputHash(spec.id))},\n} as const;\n\n`;

  s += `/** Inputs of the component (spec props without children, which are projected with ng-content). */\n`;
  s += `export interface ${N}Props {\n`;
  for (const [k, p] of inputs) {
    if (p.description) s += `  /** ${p.description.trim().replace(/\*\//g, '* /').replace(/\s*\n\s*/g, ' ')} */\n`;
    s += `  ${k}${p.required ? '' : '?'}: ${propTs(p)};\n`;
  }
  s += `}\n\n`;
  s += `export const ${lc}Defaults = ${J(defaults)} as const;\n\n`;
  s += `/** Input names (the harness sets them with setInput; children are projected). */\n`;
  s += `export const ${lc}Inputs = ${J(inputs.map(([k]) => k))} as const;\n\n`;
  s += `export const ${lc}Events = ${J(events.map(([e]) => e))} as const;\n\n`;
  s += `/** Spec event → Angular output. */\n`;
  s += `export const ${lc}Outputs: Record<string, string> = ${J(Object.fromEntries(events.map(([e]) => [e, outputName(e)])))};\n\n`;
  s += `export const ${lc}Classes = ${JSON.stringify(Object.fromEntries(Object.keys(spec.anatomy ?? {}).map((p) => [p, partClass(spec, p)])), null, 2)} as const;\n\n`;
  s += `export const ${lc}Parents: Record<string, string> = ${JSON.stringify(Object.fromEntries(Object.entries(spec.anatomy ?? {}).filter(([p]) => p !== 'root').map(([p, d]) => [p, d.parent ?? 'root'])), null, 2)};\n\n`;
  s += `export const ${lc}States: readonly StateDef[] = ${JSON.stringify(
    states.map(([name, d]) => ({ name, priority: d.priority, ...(d.from ? { from: d.from } : {}), ...(d.when ? { when: d.when } : {}), suppresses: d.suppresses ?? [] })),
    null,
    2,
  )};\n\n`;
  s += `/** Props with a data attribute on root (the visuals depend on them). */\n`;
  s += `export const ${lc}DataProps = ${J(dataProps)} as const;\n\n`;
  s += `/** Interaction states the component provides (from behaviors or primitives). */\n`;
  s += `export type ${N}Interaction = Partial<Record<${interactionStates.map(J).join(' | ') || 'never'}, boolean>>;\n\n`;

  s += `/**\n * Inputs and outputs of ${spec.id} ${N} as signals. The component extends this directive, renders the root element with\n`;
  s += ` * \`classes.root\` and \`[mfAttrs]="contract().dataAttributes"\`, and sets \`interaction\` from its behaviors.\n */\n`;
  s += `@Directive()\nexport abstract class ${N}Contract {\n`;
  for (const [k, p] of inputs) {
    if (p.description) s += `  /** ${p.description.trim().replace(/\*\//g, '* /').replace(/\s*\n\s*/g, ' ')} */\n`;
    s += `  readonly ${k} = ${inputDecl(p)};\n`;
  }
  for (const [e, d] of events) {
    const pl = Object.entries(d.payload ?? {}).map(([n, t]) => `${n}: ${PAYLOAD_TS[t] ?? 'unknown'}`).join('; ');
    if (d.description) s += `  /** ${d.description} */\n`;
    s += `  readonly ${outputName(e)} = output<${pl ? `{ ${pl} }` : 'void'}>();\n`;
  }
  s += `  /** Interaction states from the component's behaviors (hover, pressed, focusVisible, …). */\n`;
  s += `  protected readonly interaction = signal<${N}Interaction>({});\n`;
  s += `  protected readonly classes = ${lc}Classes;\n`;
  s += `  /** Props with filled-in defaults, active states after suppression and attributes for root. */\n`;
  s += `  protected readonly contract = computed(() =>\n`;
  s += `    resolveContract<${N}Props, typeof ${lc}Defaults>({ ${inputs.map(([k]) => `${k}: this.${k}()`).join(', ')} }, ${lc}Defaults, ${lc}States, ${lc}DataProps, this.interaction()),\n  );\n`;
  s += `}\n`;
  const repeated = Object.entries(spec.anatomy ?? {}).filter(([, a]) => a.repeat).map(([k]) => k);
  if (repeated.length) {
    s += `\n/** States of one item of a repeated part (${repeated.join(', ')}): component props + item props, item interaction. */\n`;
    s += `export function ${lc}ItemState(props: ${N}Props, interaction: ${N}Interaction = {}) {\n`;
    s += `  return resolveItemState(props, ${lc}Defaults, ${lc}States, interaction);\n}\n`;
  }
  return s;
}

// --- tests ------------------------------------------------------------

export function componentTests(spec, hasFixture, stats = emptyStats(), results = []) {
  const N = spec.name;
  const lc = camel([N]);
  let s = `// ${GENERATED_HEADER(`${spec.id} ${spec.name} ${spec.version} (conformance)`)}\n`;
  s += `import { describe, test } from 'vitest';\nimport { mount } from '../harness';\n`;
  s += `import { ${N} } from '../../src/components/${N}';\n`;
  s += `import { ${lc}Classes, ${lc}Events, ${lc}Inputs, ${lc}Outputs, ${lc}Parents } from '../../src/generated/${N}.contract';\n`;
  if (hasFixture) s += `import fixture from '../../src/fixtures/${N}.fixture';\n`;
  s += `\nconst component = { Component: ${N}, classes: ${lc}Classes, events: ${lc}Events, inputs: ${lc}Inputs, outputs: ${lc}Outputs, parents: ${lc}Parents${hasFixture ? ', fixture' : ''} };\n\n`;
  s += `describe(${J(`${spec.id} ${N}`)}, () => {\n`;
  for (const sc of spec.conformance ?? []) {
    const r = buildScenario(PLATFORM(), spec, sc, (st) => { const c = stepCode(spec, st, PLATFORM()); return typeof c === 'string' ? { code: c } : c ?? {}; });
    stats[r.status]++;
    results.push({ id: sc.id, status: r.status, reason: r.reason, notes: r.steps.filter((x) => x.note).map((x) => `${LABEL[x.status]}: ${x.note}`) });
    if ((sc.platforms?.exclude ?? []).includes(TARGET)) continue;
    if (['na', 'untestable', 'untranslated'].includes(r.status)) {
      s += `  test.skip(${J(`${sc.id}: ${sc.title} (${LABEL[r.status]}: ${r.reason})`)}, () => {});\n`;
      continue;
    }
    const steps = r.steps.map((x) => (x.code ? x.code : `// ${LABEL[x.status]}: ${x.note}`));
    s += `  test(${J(`${sc.id}: ${sc.title}`)}, async () => {\n`;
    s += `    const h = await mount(component, ${J(sc.given ?? {})});\n`;
    s += steps.map((l) => `    ${l}`).join('\n') + '\n';
    s += `    h.structure();\n    await h.unmount();\n  });\n`;
  }
  s += `});\n`;
  return s;
}

// --- implementations (LLM) and hashes ----------------------------------------

// All LLM files with a header (components and their CSS, behaviors, fixtures): each must have a current hash.
const LLM_DIRS = [['src/components', /\.(ts|css)$/], ['src/behaviors', /\.ts$/], ['src/fixtures', /\.ts$/]];
export function llmFiles() {
  const out = [];
  for (const [d, re] of LLM_DIRS) {
    const dir = path.join(CTX.outRoot, PKG, d);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir).filter((f) => re.test(f))) {
      const m = fs.readFileSync(path.join(dir, f), 'utf8').match(HEADER_RE);
      if (!m) throw new Error(`${PKG}/${d}/${f}: missing @morphical-generated header.`);
      out.push({ dir: d, file: `${d}/${f}`, id: m[1], name: m[2], hash: m[4], ts: f.endsWith('.ts') });
    }
  }
  return out;
}

export function generateAngular() {
  const written = [writeFile(`${PKG}/src/generated/tokens.css`, tokensCss())];
  const files = llmFiles();
  const impl = new Map(files.filter((x) => x.dir === 'src/components' && x.ts).map((x) => [x.id, x]));
  const report = { ok: [], stale: [], missing: [] };
  const stats = emptyStats();
  const conformance = {};
  fs.rmSync(path.join(CTX.outRoot, PKG, 'test/conformance'), { recursive: true, force: true });
  for (const [id, { spec }] of loadSpecs()) {
    if (!spec.anatomy) continue; // behaviors have no output of their own, components use them
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.css`, componentCss(spec)));
    written.push(writeFile(`${PKG}/src/generated/${spec.name}.contract.ts`, componentContract(spec)));
    if (!impl.has(id)) { report.missing.push(id); continue; }
    report.ok.push(id);
    const hasFixture = fs.existsSync(path.join(CTX.outRoot, PKG, `src/fixtures/${spec.name}.fixture.ts`));
    if (spec.fixture && !hasFixture) throw new Error(`${id}: the spec has a fixture, missing ${PKG}/src/fixtures/${spec.name}.fixture.ts.`);
    const cs = emptyStats();
    conformance[id] = { stats: cs, ready: false, scenarios: [] };
    written.push(writeFile(`${PKG}/test/conformance/${id}.${spec.name}.test.ts`, componentTests(spec, hasFixture, cs, conformance[id].scenarios)));
    conformance[id].ready = readyForDone(cs);
    for (const k of Object.keys(stats)) stats[k] += cs[k];
  }
  // Stale LLM files: hash in the header ≠ current input hash (a component in ok moves to stale).
  for (const f of files) {
    const hash = inputHash(f.id);
    if (f.hash === hash) continue;
    report.stale.push(`${f.file} ${f.id} (${f.hash} → ${hash})`);
    report.ok = report.ok.filter((x) => x !== f.id);
  }
  // Package index: only components with an implementation.
  const names = [...impl.values()].map((i) => i.name).sort();
  let idx = `// ${GENERATED_HEADER('src/components')}\n`;
  for (const n of names) idx += `export * from './components/${n}';\n`;
  written.push(writeFile(`${PKG}/src/index.ts`, idx));
  written.push(writeFile(`${CTX.conformanceDir}/${TARGET}.json`, JSON.stringify({ target: TARGET, stats, components: conformance }, null, 2) + '\n'));
  return { written, report, stats, conformance };
}
