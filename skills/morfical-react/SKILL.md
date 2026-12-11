---
name: morfical-react
description: >
  Writes and updates React components from Morfical manifests: component logic against the generated contract,
  behavior hooks, fixtures, the @morfical-generated header and conformance tests in Vitest browser mode. Use when
  generating or changing React (web) code in a project with a morfical/ folder, or when the morfical guide skill
  reaches code generation for the react target.
---

# Morfical for React

Platform part of the Morfical guide (skill `morfical`). The reference is `<morfical>/docs/targets/react.md`
together with the shared contract in `<morfical>/docs/targets.md`; read them before writing code. `<morfical>` is
two directories above this file, or `$MORFICAL_HOME`.

## Package

`node <morfical>/tools/project.mjs generate . --target react --into <package>` writes the template part. Layout
(section "In the project (D9)" of the platform document):

- template, never edit: `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`), `src/index.ts`,
  `test/conformance/`, `src/runtime.ts`, `test/harness.tsx`;
- yours (LLM): `src/components/<Name>.tsx` (+ own `<Name>.css` if needed), `src/behaviors/` (shared hooks),
  `src/fixtures/<Name>.fixture.tsx` when the manifest has `fixture`.

## Writing a component

Work in the dependency order printed by `check .` (layers), so dependencies already exist.

1. Read the local manifest (`morfical/components/<ID>.*.yaml`), the generated contract and the components it
   composes. The reference implementation `<morfical>/packages/react/src/components/<Name>.tsx` is a pattern,
   not a copy: the project's manifest may differ.
2. Use the contract: classes `mf-<Name>` / `mf-<Name>__<part>`, `data-<prop>` for visual props, `data-state` from
   `use<Name>Contract(props, interaction)`; visuals come from the generated CSS, not inline styles.
3. Behavior: reuse the hooks in `src/behaviors/` (presence, controllable state, collections, portal, positioning,
   dismissable layer, focus scope, scroll lock) as described in "Behaviors and preferences". Accessibility follows the
   manifest's roles and states translated by `morfical/platforms/react.yaml` (ARIA).
4. First line of every file you write:
   `// @morfical-generated <ID> <Name> <manifest version> inputs:HASH`, then `project.mjs stamp . --target react --model <your model id> --via morfical-react`.
5. Verify: `project.mjs generate . --target react --strict`, then `vitest run` in the package. Fix failures in the
   component, or in the manifest if the manifest is wrong (with the user's approval), never in generated files.

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target react --reviewed <ID…> --model <your model id> --via morfical-react`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file.

## Pitfalls

See the platform document. Most common: focus moved in a layout-effect cleanup is overwritten by React after the
commit, so focus return runs in a microtask; portals must copy `data-theme`, `dir` and `lang` from their anchor.
