# Angular (web)

Reference target for Angular 22 (profile `core/platforms/angular.yaml`). Angular is a **stack on the web**, not a
platform of its own: the DOM contract, the token and component CSS and the WAI-ARIA semantics are the same as
[React](react.md). The shared generator contract, input hash, platform profiles and conformance results are in
[targets.md](../targets.md). Work in progress: the first slice of components is done (Status table in
[targets.md](../targets.md#status)), the rest of the MVP follows.

## Stack

- Angular **22.3**, standalone components, signal APIs (`input()`, `input.required()`, `output()`; `model()` for
  controllable values comes with BHV-02), `ChangeDetectionStrategy.OnPush`, **zoneless**
  (`provideZonelessChangeDetection()`, no zone.js).
- Selector prefix `mf-`: an element selector per component (`mf-box`, `mf-visually-hidden`), the kebab-case of the
  spec name.
- `packages/angular` is its own npm root with its own `package-lock.json`, not a workspace of the repository:
  Angular 22 needs TypeScript 6.0, the React package uses TypeScript 7. Install with `npm ci --prefix packages/angular`.

## Layout

| Path in `packages/angular` | Who | Commit |
|---|---|---|
| `src/generated/tokens.css` | template, the same content as React's `tokens.css` | no |
| `src/generated/<Name>.css` | template, the same as React's (`componentCss` in `tools/generate/react.mjs`) | no |
| `src/generated/<Name>.contract.ts` | template: metadata, prop types, defaults, states, abstract directive `<Name>Contract` | no |
| `src/index.ts` | template (components with an implementation) | no |
| `test/conformance/<ID>.<Name>.test.ts` | template (scenarios) | no |
| `src/components/<Name>.ts`, optional `<Name>.css` | LLM, header with hash | yes |
| `src/behaviors/`, `src/fixtures/<Name>.fixture.ts` | LLM, header with hash | yes |
| `src/runtime.ts`, `test/harness.ts`, `test/providers.ts` | by hand, part of the generator | yes |
| `package.json`, `angular.json`, `tsconfig.json`, `tsconfig.spec.json` | by hand | yes |

## Component contract

The DOM under the component is the React contract, unchanged:

| Element | Form |
|---|---|
| Host | `<mf-<kebab-name>>` with `display: contents`: it has no box and no role, so it does not change layout or semantics |
| Root | the first element inside the host, the same tag as React (`platforms.react.element`, or the `as` prop), class `mf-<Name>` |
| Anatomy part | class `mf-<Name>__<part>` |
| Props the visuals depend on | `data-<prop>` on the root, the default value written out too |
| Active states | `data-state` on the root, a space-separated list |

Why the root is inside the host and not the host itself: the generated CSS and the harness rely on the root being a
native element (`div`, `span`, `p`, later `button` and `a`) with its implicit role and display. A custom element host is
`display: inline` and has no implicit role, and Text picks its element at runtime (`as`). With a layout-transparent host
the CSS is reused byte for byte and the scenarios check the same element on both stacks. Consequence: a `class` or
`aria-*` attribute written on the host does not reach the root; styling goes through the inputs (D3), accessibility
attributes through the spec's props. Attribute selectors (`button[mfButton]`) were considered for components with a
native interactive root; they would split the convention and would not cover `as`, so they are not used.

**`<Name>.contract.ts`** exports the same metadata as the React contract (`<name>Meta`, `<name>Defaults`, `<name>Classes`,
`<name>Parents`, `<name>States`, `<name>DataProps`, `<Name>Interaction`, `<name>ItemState` for repeated parts) plus:

- `<Name>Props`: the inputs with the spec types (`children` excluded). A node prop other than `children` is `MfContent`
  (`TemplateRef | string`), an icon is `IconName`, `default: null` adds `| null`.
- `<name>Inputs` (input names) and `<name>Outputs` (spec event → output name) for the harness.
- `@Directive() abstract class <Name>Contract` with one signal input per prop (`input.required()` for a required prop,
  `input(default)` otherwise; a boolean or number with a concrete default gets `booleanAttribute` / `numberAttribute`,
  so `<mf-text truncate>` works), one `output()` per spec event, and the protected members `interaction` (a signal the
  component sets from its behaviors), `classes` and `contract` (`computed`: props with defaults, active states after
  suppression, `dataAttributes`). A prop named `contract`, `interaction` or `classes` stops generation with an error.

Outputs drop the `on` prefix of the spec event (Angular convention): `onPress` → `press`, `onOpenChange` → `openChange`,
so a controllable `open` can become a `model()` with the same output name.

The component extends the contract and renders the root:

```ts
@Component({
  selector: 'mf-box',
  imports: [MfAttrs],
  template: `<div [class]="classes.root" [mfAttrs]="contract().dataAttributes"><ng-content /></div>`,
  styleUrl: '../generated/Box.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Box extends BoxContract {}
```

- **`MfAttrs`** (`src/runtime.ts`) applies the record of data attributes and removes the ones that dropped out, because
  Angular has no attribute spread.
- **Styles:** `styleUrl` / `styleUrls` with the generated CSS (and the component's own `<Name>.css`) and
  `ViewEncapsulation.None`: the CSS is global, layered (`mf-reset`, `mf-base`, `mf-variants`, `mf-states`) and keyed on the
  contract classes, exactly as on React. Emulated encapsulation would rewrite the selectors and break the shared contract.
  An application loads `src/generated/tokens.css` once as a global stylesheet (`styles` in its `angular.json`).
- **Content:** `children` is projected with `<ng-content />`. When the root element depends on an input (Text `as`),
  the content goes through `<ng-template #content><ng-content /></ng-template>` and `ngTemplateOutlet` in each branch,
  because Angular projects content only once.

## Behaviors and deviations

- **VisuallyHidden (PRI-14):** the same clipping declarations as react-aria `useVisuallyHidden` as an inline style on the
  root (no `display: none`, `visibility` or `aria-hidden`), removed while focus is inside when `revealOnFocus` is set
  (`focusin`, `focusout` with `relatedTarget`).
- **Spacer, Text:** their own CSS (`flex` for Spacer, truncation for Text) is the same file content as on React.
- Behaviors (BHV) and their Angular form (CDK or hand-written) are decided with the first components that need them.

## Conformance tests

Tests run through the official **Angular unit-test builder** (`@angular/build:unit-test`, `ng test`) with the Vitest
runner in **browser mode** (`browsers: ["chromiumHeadless"]`, `@vitest/browser-playwright`), so focus, Tab, hover,
computed styles and dimensions are real, as on React. The builder compiles the components AOT with `strictTemplates`
(template type errors fail the run), `test/providers.ts` adds `provideZonelessChangeDetection()`, the viewport is
1280 × 800 (`browserViewport`). The builder needs a `build` target in `angular.json`; it is a minimal
`@angular/build:application` used only for its options. The analog.js Vite plugin was not needed: the official builder
ran Vitest 5 browser mode, CSS layers and the Playwright keyboard without workarounds.
Run: `npm run test:angular` (generation with `--strict`, `tsc` typecheck, `ng test`). The browser is the same Playwright
Chromium as for React.

The generated tests are the React ones with a different import line: the step translation is shared (`stepCode` in
`tools/generate/react.mjs`, called with the `angular` profile). `test/harness.ts` has the API of
`packages/react/test/harness.tsx` and the same DOM-level steps and checks (tables in [react.md](react.md#conformance-tests));
only mounting differs:

- `mount` creates a scene component (`data-theme="light"`, a focus start point, the token CSS as its global style) with
  `TestBed`, then the fixture and the component under test with `createComponent` and attaches them to the
  `ApplicationRef`. It fails when the token CSS is not loaded, so a style check cannot pass by comparing two empty values.
- Given values: `children` is projected into the wildcard `ng-content` slot (text, or the nodes of a fixture template),
  every other value is set with `setInput`. A spec event is subscribed on its output (`<name>Outputs`).
- `setProps` = `setInput` + change detection. Projected content cannot be replaced after creation: a scenario that changes
  `children` with `setProps` fails with an error (none does today).
- `unmount` destroys the component, the fixture views, the fixture and the scene and resets `TestBed`.

**Fixture** (`src/fixtures/<Name>.fixture.ts`, default export): a standalone component. Each spec fixture part is an
`<ng-template mfPart="<name>">` (directive `MfPart` from the runtime); the harness renders it where a scenario uses the
part in a node prop. `<ng-template mfPart="field" mfPartValue="mf-field">` makes the part a string (a string prop that
refers to a scene element by id). The scene markup around `<ng-content />` is where the component under test goes;
elements a scenario targets carry `data-fixture="<name>"`. The fixture host is `display: contents` as well.

## Pitfalls

- TypeScript: Angular 22 accepts only TypeScript `>=6.0 <6.1`. Do not move the package into the root workspace.
- npm 11 does not run install scripts unless approved (esbuild, lmdb warn); the builder works without them because
  esbuild ships its binary as an optional dependency.
- The lockfile must be written on Linux: a lockfile written by npm on macOS lacks nested `@emnapi/*` entries of the wasm
  fallbacks (oxc-parser, rolldown) and `npm ci` on the Linux CI rejects it. After a dependency change run
  `docker run --rm -v "$PWD":/w -w /w node:22 npx -y npm@11 install --package-lock-only --ignore-scripts` in
  `packages/angular`; the result installs on macOS as well.
- Projecting into `ng-content` inside `@if` / `@switch` branches projects only into the first rendered branch: use the
  `ng-template` + `ngTemplateOutlet` pattern above.
- `hidden-but-present` (PRI-14) passes even with `display: none`, because the name is computed from the DOM;
  `reachable-by-tab` is the scenario that catches it (same on React).

## In the project (D9)

`node <morphical>/tools/project.mjs generate <project> --target angular --into <folder>` generates the template part
from the project's local manifests. The package folder has the layout of `packages/angular`:

| Path in `<folder>` | Who | Commit |
|---|---|---|
| `src/generated/` (tokens.css, `<Name>.css`, `<Name>.contract.ts`) | template | no |
| `src/index.ts`, `test/conformance/` | template | no |
| `src/runtime.ts`, `test/harness.ts`, `test/providers.ts` | part of the generator, copied on every `generate` | no |
| `package.json`, `angular.json`, `tsconfig.json`, `tsconfig.spec.json` | copied on the first `generate`, then they belong to the project | yes |
| `src/components/`, `src/behaviors/`, `src/fixtures/` | the project's LLM, header with hash (`stamp`) | yes |

The project needs the dependencies of `packages/angular/package.json`: `@angular/core`, `@angular/common`,
`@angular/platform-browser`, and for tests `@angular/build`, `@angular/cli`, `@angular/compiler-cli`, `vitest`,
`@vitest/browser-playwright`, `playwright`, `dom-accessibility-api` and TypeScript 6.0. Tests: `ng test` in the package
folder. In an existing Angular workspace, add the `test` target of `packages/angular/angular.json` to the library's
project instead of copying the file.
