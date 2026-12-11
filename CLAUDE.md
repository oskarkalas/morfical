# Morfical

A platform-agnostic design system as a context maintainer (D6): YAML component manifests, tokens and conformance kits that projects use to generate UI on any platform. React, SwiftUI and Figma are reference targets.
All repository content (code, specs, docs, changelog, commit messages) is in English. Conversation with the author is in Czech.

## Layout

- `core/schema/` – JSON Schema (2020-12) for components, behaviors and the seed
- `core/components/<ID>.<kebab-name>.yaml` – component specs (PRI, TYP, ACT, …)
- `core/behaviors/<ID>.<kebab-name>.yaml` – headless behaviors (BHV)
- `core/tokens/recipes.yaml` – recipes deriving tokens from the seed
- `brand/seed.yaml` – brand input
- `bin/morfical.mjs` – CLI of the installable package (`npm i -D github:oskarkalas/morfical`, `npx morfical <command>`): project commands, `catalog`, `tokens`; `files` in `package.json` decides what ships (no reference implementations)
- `core/icons/lucide.json` – vendored icon data (`npm run icons:vendor`), so an installed Morfical needs no lucide-react
- `tools/validate.mjs`, `tools/derive-tokens.mjs` – validator and token derivation
- `tools/project.mjs` – manifests in the project (D9): `export` into `<project>/morfical/` (overwrites nothing), `check` of the local set, `generate` template parts from the local set (React, SwiftUI, Compose; through `configure` in `tools/generate/lib.mjs`), `stamp` hashes and lockfile in the project, `verify`, `upgrade` (proposals from the core into `morfical/upgrade/`)
- `tools/docs-data.mjs` – data export for the documentation website (`npm run docs:data`)
- `tools/generate/` – target generator (tokens → CSS/Swift, spec → CSS, contracts and tests for React)
- `packages/react/` – React package: `src/components/` (LLM, committed, header with the input hash), `src/generated/` and `test/conformance/` (template, gitignored), `test/harness.tsx`
- `packages/swiftui/` – Swift Package (iOS 18), components, host and XCUITests in `Conformance/`
- `packages/compose/` – Gradle project for Android: `morfical/src/main/kotlin/dev/morfical/components/` (LLM), `generated/` and tests `conformance/generated/` (template, gitignored), `Support.kt` and `Harness.kt` by hand
- `build/` – output (gitignored, do not edit)
- `.github/workflows/check.yml` – CI: `npm run check` and `test:react` on push, pull request and `v*` tags
- Versioning and the release checklist are in `CONTRIBUTING.md` (Versioning and releases); releases are git tags `vX.Y.Z` with a GitHub Release, docs pin the install to the latest tag
- `README.md` (English) and `README.cs.md` (Czech translation) – introduction for visitors (what it is, the flow, status, commands); when
  the status or commands change, update both versions
- `CONTRIBUTING.md` – how to contribute, DCO sign-off (`git commit -s`); `LICENSE` (Apache 2.0) and `NOTICE`
  (name and logo outside the license)
- `CATALOG.md` – catalog of all components with ID, dependencies, phase and state (☐ ◐ ☑); read by the validator
- `TODO.md` – private tasks outside the catalog (release, promotion); in `.gitignore`, does not belong in the public repo
- `CHANGELOG.md` – history of changes (section `[Unreleased]` for uncommitted ones)
- `skills/<name>/SKILL.md` – optional guide skills (D10): `morfical` (based on `docs/guide.md`),
  `morfical-react|swiftui|compose` (based on `docs/targets/<platform>.md`), `morfical-new-target`; update them when the source changes
- `.claude-plugin/` (Claude Code plugin and marketplace, icon) and `hooks/` (plugin hook: `check` after a change in
  `<project>/morfical/`); check with `claude plugin validate .`. The maintainer's local development hook is separate in `.claude/hooks/`
- `docs/` – `cli.md` (installing and using the CLI, also published at morfical.com/docs/cli), `guide.md` (guide from input to components in the project, D10), `generation-flow.md` (decisions D1–D10, processes), `component-spec.md` (how to write a spec), `tokens.md`, `targets.md` (shared generator contract, profiles, status) and `targets/<platform>.md` (React, SwiftUI, Compose, Figma; source of the platform skills), `review-mvp.md` (findings from generation for review)

## Commands

- `npm run validate` – spec validation (schema, references, cycles)
- `npm run tokens` – token derivation + WCAG contrast check
- `npm run generate` – tokens and the template part of targets, reports stale implementations (input hash)
- `npm run check` – validation, tokens, generation and `verify`; run before every commit
- `npm run stamp [-- --reviewed ID…] [--model <id>] [--via <skill>]` / `npm run verify` – input and output hashes in LLM file headers and `morfical.lock.json` / check that nothing was edited after stamping and nothing is stale (D12)
- `npm run project -- export --to <project> [ID…]` / `check <project>` / `generate <project> --into <folder>` / `stamp <project>` / `verify <project>` / `upgrade <project>` – manifests in the project (D9): transfer, check with guardrails (D11), generation (`--target react|swiftui|compose`), hash and lockfile, verification (D12), core upgrade proposals (D13)
- `npm run docs:data` – one JSON with specs, catalog and conformance results for the documentation website (`build/docs/morfical-docs.json`, read by `../morfical_web`); run `npm run generate` first
- `npm run test:react` – conformance tests in Chromium (generation with `--strict`, typecheck, Vitest browser mode)
- `npm run check:swift` – type check of the Swift output
- `npm run test:compose` – Compose conformance tests on the JVM (Robolectric); needs JDK 17 and the Android SDK with `platforms;android-37.1`

## Rules

- Before writing a spec, read `docs/component-spec.md` and the sample spec (`ACT-01.button.yaml`, for behaviors an existing BHV).
- A spec can be written only once specs exist for all its dependencies (topological order from `CATALOG.md`).
- Specs contain no concrete numbers or colors, only token references `"{…}"` and the keywords `fill`, `hug`, `none`.
- Generated output is never edited by hand (D3); changes go through the spec, seed/tokens or `extensions/overrides`.
- After finishing a spec, update its state in `CATALOG.md` (◐ = spec done; ☑ only after conformance on all targets).
- **Every change or new thing = update `docs/`** in the same step: a new convention, a change to the schema, validator or tokens must be described in the relevant document. Fix outdated facts, do not just add to them.
- **Every change = an entry in `CHANGELOG.md`** in the `[Unreleased]` section (Added / Changed / Fixed / Removed). On commit the entries move under a date. The commit hash is filled in at the next changelog edit (it is not known yet in the same commit).
  Enforced locally by the hook `.claude/hooks/check-changelog.sh` (blocks a commit without a changelog entry); `.claude/` is gitignored.

## Context and notes

- The morfical.com website is in a separate repository `../morfical_web` (its own `CLAUDE.md`). Numbers on the website are written
  by hand from `CATALOG.md` and the conformance results: when they change, update them there too.

Running context between sessions (decisions, work in progress, next step). Newest on top, delete old and resolved items.

### Guardrails (2026-12-11, author's decision)

- **Manifest = source code, AI = compiler, hashes + tests = proof (D11–D13).** Origin: the author's Angular library, where specs per component set guardrails so a model does not touch what it was not asked to. Specs get `invariants` (each covered by a scenario), `mustNot`, `rationale`, `change` rules; projects record `deviations`. Generated code is a build output (output hash, lockfile, `verify`); input hash = own manifest + interfaces of direct deps. Escape hatch = `adapters`; core upgrades only as proposals. All 45 MVP specs have guardrails (2026-12-11); invariants only partly verified are `verifiedBy: review` and listed in `docs/review-mvp.md` §4.
- **Next:** scenarios for the review-only invariants (incl. the OVL-07 alert gap), adapter types in generated contracts, Angular as the fifth target (`docs/targets.md`).

### Project direction (2026-12-09, author's decision)

- **Morfical is a context maintainer, not a library for distribution.** Each project generates its components itself (its LLM, its stack). Morfical supplies specs (manifests), tokens, contracts, a conformance kit and a guide for generation.
- **Target project flow:** an image with a UI sample → seed and visual character → a complete component library in Figma → a designer composes layouts from it. The library is also the guide and the check for the project's code: **look from Figma, behavior, props, states and a11y from the Morfical manifests.** Edits in Figma come back through a review diff.
- **Figma is optional.** Without it: image → seed and tokens → project code directly; the source of the look is the tokens and `visual` in the spec, the check is the conformance kit. Nothing in the context or the tools may depend on Figma.
- **A guide, not a dependency (D10, 2026-12-10):** the process from an image, Figma, a conversation or the catalog to components is in `docs/guide.md`, the logic in the tools. An AI skill or plugin only walks through it (asks, calls commands, waits at confirmation points) and is optional. When the process changes, update `guide.md` first.
- **Manifests go with the component into the project (D9, 2026-12-10):** during generation they are copied into the project and become its source of truth for AI tools. Project changes go into the local manifest, then into the code and tests; the manifest in core is not touched afterwards. The dependency graph is held by the local set.
- `packages/react` and `packages/swiftui` are reference implementations (proof that the context is sufficient), they are not published.
- **Agnostic:** the output can be anything that needs this kind of interface. Android (Compose) as another reference target; every new thing accounts for web, iOS and Android.
- Conformance: a scenario that does not apply on a platform (platform capability profile) = passed; an untranslated scenario = debt, blocks ☑. Decisions D1, D4, D6–D8 in `docs/generation-flow.md`.
- Audit phase 1 done (2026-12-09): profiles `core/platforms/`, abstract semantics (`a11yRole`, `a11yState`, specVersion 0.2), conformance results (full / partial / debt / N/A / untestable / untranslated) in `build/conformance/<target>.json`.
- Phase 2 (2026-12-09): **Compose 34/34 MVP components, 161 scenarios (145 full, 14 partial, 2 N/A), 0 debt** (`npm run test:compose`). Process and harness in `docs/targets/compose.md`. SwiftUI debt paid off (2026-12-09): 0 debt, **all 34 MVP components ☑ in `CATALOG.md`**. Spec prose without `aria-*` (enforced by the validator). Figma rebuilt entirely from current specs (2026-12-09). **Next step:** catalog phase 1 (`CATALOG.md`).
- Platform pitfalls and harnesses are in `docs/targets/<platform>.md` (sections Pitfalls, Conformance tests); write new ones there, not here.
- The changelog hook checks *staged* changes: `git add -A` and `git commit` in separate calls. A zsh heredoc with backticks only with `<<'EOF'`; escape Kotlin `${…}` in JS templates (`\${`), otherwise prefer Edit.
- A new target = a new profile in `core/platforms/`, the spec schema does not change. Do not write platform differences into scenarios, they belong in the profile.

### Current status (2026-12-09)

- Done: schemas, token pipeline (light/dark/highContrast, contrast OK), ACT-01 Button.
- MVP layer 0: 9 behaviors (BHV-01–03, 05–09, 11) and primitives PRI-01 Box, PRI-13 Slot, PRI-14 VisuallyHidden.
- Layer 1 done (draft, awaiting review): BHV-04 Positioning, BHV-10 Presence, PRI-12 Pressable, TYP-01 Text. Plus FBK-08 Spinner (layer 2) and NAV-05 Tabs (layer 3).
- Layer 2 done (draft): TYP-02, TYP-04, FRM-03, PRI-07, PRI-17, OVL-06, OVL-02, SYS-01. Plus TYP-05 Link, SEL-01 Checkbox and SEL-08 Listbox (layer 3).
- Layer 3 done (draft): PRI-15 Icon, PRI-02 Stack, PRI-03 Inline, PRI-10 Surface, NAV-05, SEL-08. DAT-14 Collapsible, TYP-05 Link 0.2 and SEL-01 Checkbox 0.2 (with Icon) are in layer 4.
- Layers 4 and 5 done (draft): DAT-06 Card, FRM-04 ErrorMessage, OVL-01 Popover, ACT-02 IconButton, FRM-02 FormField.
- Layers 6 and 7 done (draft): ACT-09, FRM-06, SEL-05, FBK-01, OVL-07. **All 57 MVP items have a spec.**
- Generation verified on a vertical slice: tokens (CSS, Swift) and React for PRI-12, PRI-15, FBK-08, ACT-01. Contract and process in `docs/targets.md`.
- React (2026-12-09): **34/34 MVP components, 161/161 scenarios**, the harness also handles `resize`, `scroll`, `geometry`, `announced`.
- Behavior hooks are in `packages/react/src/behaviors/` (presence, controllable state, collections, portal, positioning, dismissable layer, focus scope, scroll lock).
- Write new LLM files with `inputs:HASH` in the header, then `npm run stamp` (fills in inputs and output, updates `morfical.lock.json`). Any later edit of an LLM file needs `npm run stamp -- --reviewed ID`, otherwise `verify` (in `npm run check`) fails. In zsh pass ID lists with `${=VAR}`.
- In zsh `$var` is not split into words (the loop `for pair in …; set -- $pair` does not work), write functions with arguments.
- SwiftUI (2026-12-09): iOS 18+, **34/34 MVP components**, 80 full, 12 partial, 0 debt, 60 N/A, 7 untestable. `visible` through a snapshot (XCUITest does not report clipping), collection item state through `inspect(…, item:)`. Overlays natively (.popover, .sheet, Menu, .help). Collections through `morficalItem` + `Group(subviews:)`. Process in `docs/targets/swiftui.md`.
- Figma (2026-12-09): library in the author's private test file (file key in the private `TODO.md`, not in the repo). It still has the Czech page "Komponenty" and Czech section names: before a rebuild rename them to the English names from `tools/generate/figma.mjs` (page Components, 5 sections). 24 components, 28/28 scenarios, part tree check (`structure`). The scripts `build/figma/*.js` are pasted into `use_figma` unchanged, in the order tokens → 1 → 5. After rebuilding group N, rebuild the groups after it too (instances). Process and Figma quirks in `docs/targets/figma.md`.
- A Figma token from the user is never stored or used, sign-in goes through MCP.
- MVP spec review done (`docs/review-mvp.md`): parts `content`/`heading`, arrow tokens, Tooltip widths and Transition offset, `parent` in anatomy (contract 0.2.0), Surface `padding` excluded from Figma. Remaining: the Dialog footer (FND-10 breakpoints) and FormField in Figma.
- A contract or dependency change with no impact on code: after review `npm run stamp -- --reviewed ID…`.
- A spec change with an implementation = rewrite the files on all three targets (React, SwiftUI, Figma builders), header `<ID> <Name> <new version> inputs:HASH`, `npm run stamp`, tests, and in Figma rebuild the group and the groups after it.
- Reverse import from Figma (role 3) done: scripts `build/figma/import/*.js` (read only) → results into `build/figma-import/*.json` → `npm run figma:import` (review diff, `--apply` = overrides in the seed). Process in `docs/targets/figma.md` (Reverse import).
- Later: verify the reverse import on groups 1, 3, 4 too.
- Swift type check: `npm run check:swift` (iOS simulator SDK), tests `npm run test:swift`.
- After changing the spec of a component with an implementation: regenerate `packages/react/src/components/<Name>.tsx` and put the new hash in the header (otherwise `test:react` fails).
- Careful when editing files through JS: `String.replace` with a string as the replacement interprets `$'`, `$&`, `$1`. Use a function as the replacement, split/join, or Edit.
- Conventions for variant-dependent state and repeated parts (Tabs) are in `docs/component-spec.md`.
- Conventions for behaviors (tokens instead of numbers, input from the system as an option, timing, review) are in `docs/component-spec.md`.
- YAML: a description with a comma in a flow map `{ description: … }` must be quoted, otherwise it splits into several keys.

### Open questions

- Depth of platform hints (only mapping to elements, or implementation details too).
- SwiftUI: `geometry` without a translation (scenarios using it are excluded on iOS). Keyboard is out of scope in the iOS profile (author's decision 2026-12-09), pointer and VoiceOver announcements cannot be verified by XCUITest (untestable).
