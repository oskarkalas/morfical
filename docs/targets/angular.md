# Angular (web)

Reference target for Angular 22 (profile `core/platforms/angular.yaml`). Angular is a **stack on the web**, not a
platform of its own: the DOM contract, the token and component CSS and the WAI-ARIA semantics are the same as
[React](react.md). The shared generator contract, input hash, platform profiles and conformance results are in
[targets.md](../targets.md). Work in progress: 28 components are done (session A2) (Status table in
[targets.md](../targets.md#status)); the overlays, Tooltip and IconButton / CloseButton (which need Tooltip) follow in A3.

## Stack

- Angular **22.3**, standalone components, signal APIs (`input()`, `input.required()`, `output()`, `model()` for
  controllable values with the default idiom), `ChangeDetectionStrategy.OnPush`, **zoneless**
  (`provideZonelessChangeDetection()`, no zone.js).
- Selector by default `mf-<kebab-name>` (`mf-box`, `mf-visually-hidden`); a project can change the prefix or use an
  attribute selector ([Stack idioms](#stack-idioms)). Components take it from the contract (`selector: boxSelector`).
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
the CSS is reused byte for byte and the scenarios check the same element on both stacks. What happens to a `class`,
`id`, `aria-*` or `data-*` attribute written on the host is the `hostAttributes` idiom: by default it is forwarded to the
root. With the `attribute` selector idiom the host is an element of the project's choice (`<div mfBox>`), still
layout-transparent, and the root stays inside it, so Text's `as` keeps working.

**`<Name>.contract.ts`** exports the same metadata as the React contract (`<name>Meta`, `<name>Defaults`, `<name>Classes`,
`<name>Parents`, `<name>States`, `<name>DataProps`, `<Name>Interaction`, `<name>ItemState` for repeated parts) plus:

- `<Name>Props`: the inputs with the spec types (`children` excluded). A node prop other than `children` is `MfContent`
  (`TemplateRef | string`), an icon is `IconName`, `default: null` adds `| null`.
- `<name>Idioms` (the idioms the contract was generated with) and `<name>Selector` (the component selector).
- `<name>Inputs` (input names), `<name>Outputs` (spec event → output name), `<name>Models` (spec events emitted by a
  `model()` with the bare value → payload key) and `<name>Slots` (named content → marker attribute) for the harness.
- With the `content-projection` or `both` idiom, a marker directive `<Name><Prop>Slot` per named content
  (`[mfFooter]`), exported from `src/index.ts`.
- `@Directive() abstract class <Name>Contract` with one signal input per prop (`input.required()` for a required prop,
  `input(default)` otherwise; a boolean or number with a concrete default gets `booleanAttribute` / `numberAttribute`,
  so `<mf-text truncate>` works; a controllable prop is a `model()` with the `model` idiom), one `output()` per spec
  event, and the protected members `interaction` (a signal the component sets from its behaviors), `classes`,
  `ownValues()` (values the component owns that replace inputs in the contract, such as the displayed value of an
  uncontrolled prop), `<prop>Control` per controllable prop (`MfControl`: the bound value and `emit(next)`, the same
  whatever the idiom), `<prop>Content` per named content (`MfContent | null`) and `contract` (`computed`: props with
  defaults, active states after suppression, `dataAttributes`, plus `rootClass` and `rootAttributes` for the root).
  With `hostAttributes: forward` it also has a `class` input and the forwarded host attributes. A prop named like a
  member (`contract`, `interaction`, `classes`, `class`, `hostAttributes`, `ownValues`) stops generation with an error.

Outputs drop the `on` prefix of the spec event (Angular convention): `onPress` → `press`, `onOpenChange` → `openChange`,
so a controllable `open` becomes a `model()` whose own output `openChange` is the spec event (`model` idiom, when the
event payload is just the value; otherwise the prop falls back to an input and the output).

The component extends the contract and renders the root:

```ts
@Component({
  selector: boxSelector,
  imports: [MfAttrs],
  template: `<div [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes"><ng-content /></div>`,
  styleUrl: '../generated/Box.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Box extends BoxContract {}
```

- **`MfAttrs`** (`src/runtime.ts`) applies the record of root attributes (data attributes and forwarded host
  attributes) and removes the ones that dropped out, because Angular has no attribute spread.
- **Named content** (a node prop other than `children`): the template has both forms, so it is the same with every
  idiom: `<ng-container [mfOutlet]="footerContent()" />` (runtime `MfOutlet`, a template or text) next to
  `<ng-content select="[mfFooter]" />`. A part that exists only while it has content gets `mfPresent` (runtime
  `MfPresent`, removes the element while it holds no element or non-blank text).
- **Styles:** `styleUrl` / `styleUrls` with the generated CSS (and the component's own `<Name>.css`) and
  `ViewEncapsulation.None`: the CSS is global, layered (`mf-reset`, `mf-base`, `mf-variants`, `mf-states`) and keyed on the
  contract classes, exactly as on React. Emulated encapsulation would rewrite the selectors and break the shared contract.
  An application loads `src/generated/tokens.css` once as a global stylesheet (`styles` in its `angular.json`).
- **Content:** `children` is projected with `<ng-content />`. When the root element depends on an input (Text `as`),
  the content goes through `<ng-template #content><ng-content /></ng-template>` and `ngTemplateOutlet` in each branch,
  because Angular projects content only once.

## Stack idioms

The profile's `idioms` ([targets.md](../targets.md#platform-profiles-and-conformance-results-d8)) let a project shape the
API so the components fit its own code. The core sets only defaults; the project records `chosen` in
`morphical/platforms/angular.yaml`, a component can override in `platforms.angular.idioms`.

| Idiom | Options (default first) | What changes in the contract |
|---|---|---|
| `hostAttributes` | `forward`, `host`, `none` | `forward`: a `class` input merged into `rootClass`, `id` / `aria-*` / `data-*` on the host moved to the root (`forwardHostAttributes`, a `MutationObserver` picks up bound ones). `host`, `none`: attributes stay on the host, no `class` input |
| `namedContent` | `template-input`, `content-projection`, `both` | an `MfContent` input per named content, a `[mf<Prop>]` marker directive, or both (the input wins) |
| `controllableValues` | `model`, `input-output` | `model()` with `<prop>Change` (`[(checked)]`), or an input plus the spec event as an output with the spec payload |
| `selector` | `{ kind: element, prefix: mf }`; `kind: attribute`; any lowercase `prefix` | `<name>Selector`: `mf-text-field` or `[mfTextField]` |

Component templates use only the contract members (`rootClass`, `rootAttributes`, `<prop>Content`, `<prop>Control`,
`<name>Selector`) and therefore do not change with an idiom; only the regenerated contract does. Marker attributes of
named content always use the `mf` prefix (an `ng-content select` is a literal in the template). Every idiom option is
covered by `npm run test:angular:idioms` (`tools/test-angular-idioms.mjs`): it copies the profiles with `chosen` set to
non-default values, regenerates the Angular part and runs the typecheck and the whole suite, in two variants that
together use every option, then restores the default generation. `test/idioms.test.ts` (by hand) checks what the
scenarios do not observe (selector, host attributes) against the idioms the contract was generated with.

## Behaviors and deviations

- **VisuallyHidden (PRI-14):** the same clipping declarations as react-aria `useVisuallyHidden` as an inline style on the
  root (no `display: none`, `visibility` or `aria-hidden`), removed while focus is inside when `revealOnFocus` is set
  (`focusin`, `focusout` with `relatedTarget`).
- **Icon, ErrorMessage:** the icon drawing is the internal `svg[mfIconGlyph]` component in `Icon.ts` (the 14 vendored lucide elements of `core/icons/lucide.json` are inlined, so the package needs no icon library); ErrorMessage draws its icon part with it instead of the `Icon` component, whose selector depends on the idiom.
- **Spacer, Text:** their own CSS (`flex` for Spacer, truncation for Text) is the same file content as on React.
- **Behaviors** are hand-written (no CDK so far: none of the first three needs an overlay, and the CDK a11y helpers do
  not give the BHV-01 press model) in `src/behaviors/`, LLM files with a header like components:
  - **Interactions (BHV-01)**, `behaviors/interactions.ts`: the directive `MfInteractions` on the interactive element
    (`<button mfInteractions [mfDisabled] [mfBlocked] (mfPress)="press.emit($event)" (mfInteraction)="interaction.set($event)">`).
    Pointer events give press start / end / press on release over the element (leaving cancels, returning restores,
    `pointercancel` ends without a press; touch and pen are tested by the point, they keep their target under implicit
    capture); Enter / Space press on key down and fire on key up (`mfKeys`: `enter` for links, `space` for a checkbox), the
    native click they cause is consumed; a click without a pointer or key is a `virtual` press (assistive technology).
    Hover only from a mouse or pen pointer. focusVisible from a document-level input modality tracker (focus not preceded
    by a pointer). `mfBlocked` (Button loading) keeps the states and focus but fires nothing and prevents the click's
    default. Long press only when the component's `longPress` output has a listener (`hasListeners`, see Pitfalls).
    `MfHover` is the hover part alone (TextField's frame, where Enter and Space belong to the input).
  - **ControllableState (BHV-02)**, `behaviors/controllableState.ts`: `controllableState(this.<prop>Control, () => default)`
    returns the displayed `value` signal and `set(next)`; the mode is fixed on the first read, because signal inputs are not
    set yet in the constructor. It works the same with both `controllableValues` idioms (`MfControl`). A controlled
    TextField resets the input's DOM value after typing, because the property binding does not change.
  - **Presence (BHV-10)**, `behaviors/presence.ts`: `presence({ present: () => …, speed, appear, keepMounted, reducedMotion,
    element, onEnterComplete, onExitComplete })` returns signals (`status`, `mounted`, `shown`, `hidden`, `inert`,
    `reduced`); one `effect` reacts to `present`, timers from the duration token end the phases (as on React), the system
    reduced-motion preference is a `matchMedia` signal. Until the effect first runs the phase follows the inputs.
- **Composition inside a template:** a component template cannot use another Morphical component by its selector (it
  depends on the `selector` idiom), so composed parts are drawn with internal building blocks with a fixed attribute
  selector (`svg[mfIconGlyph]` in `Icon.ts`, `span[mfSpinnerGlyph]` in `Spinner.ts`) or with the part markup itself:
  Button, Link, Checkbox (icon and spinner parts), FormField and TextField (the label, error and helper text markup of
  Label, ErrorMessage and HelperText, ids and field attributes from `fieldIds` / `fieldAttributes` in `FormField.ts`).
  TextField renders FormField's root and parts itself (`mf-FormField mf-TextField`, as React's composed DOM).
- **FormField (FRM-02):** projected content cannot be cloned with extra props, so the field attributes (id,
  aria-labelledby, aria-describedby, aria-invalid, aria-required, disabled) are set on the projected field after render
  (`afterRenderEffect`): the first projected element, or the first form control inside it.
- **Slot (PRI-13):** asChild has no direct Angular form (no cloning of projected content). Slot projects exactly one child
  element into its layout-transparent host and lends it the component's part: the forwarded class and attributes are
  merged onto the child (the child's own attributes win, classes combined), and `press` fires from the click bubbling out
  of the child, after the child's own handlers and not when one of them canceled it. Both scenarios run (no N/A). For
  "render a component as another element" an Angular project uses the `selector: attribute` idiom instead (`<a mfButton>`).
- **Card (DAT-06):** the interactive title (button, or link with `href`) carries `MfInteractions`; its `::after` covers the
  card, so hover, press and focusVisible of the card are the title's (the footer sits above and is excluded).
- **Checkbox (SEL-01):** `checked` is an interaction state from ControllableState, merged with the pointer states into
  `interaction` by an `effect`.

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
  named content without an input (`content-projection` idiom) into its marker slot (`<name>Slots`), every other value is
  set with `setInput`. A spec event is subscribed on its output (`<name>Outputs`); a `model()` output emits the bare
  value, which the harness wraps into the spec payload (`<name>Models`).
- `setProps` = `setInput` + change detection. Projected content cannot be replaced after creation: a scenario that changes
  `children` (or projected named content) with `setProps` fails with an error (none does today).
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
- A component member must not share a name with a contract input (`level`, `label`, `mode`): TS2416. Helper signals of the template get a distinct name (`headingLevel`, `lineLabel`, `themeMode`).
- A fixture without a `Scene` still needs an `<ng-content />`: the harness inserts the component before the projected anchor.
- Projecting into `ng-content` inside `@if` / `@switch` branches projects only into the first rendered branch: use the
  `ng-template` + `ngTemplateOutlet` pattern above.
- Signal inputs are not set in the constructor: a behavior that needs the first value (controlled or not, present on
  mount) decides on the first read or the first effect run, not at construction.
- A `model()` has no `<prop>Change` property on the instance (the output is the model signal itself): the harness
  subscribes to the model when the output name is missing (`<name>Models`).
- Angular has no public API to ask whether an output has a listener; `hasListeners` reads the private `listeners` field
  of `OutputEmitterRef` (the long-press rule of BHV-01). Check it after an Angular upgrade.
- A directive input named like a native property (`disabled`) captures the `[disabled]` binding of the element it sits on:
  behavior directive inputs carry the `mf` prefix (`mfDisabled`).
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
