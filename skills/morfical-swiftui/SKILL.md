---
name: morfical-swiftui
description: >
  Writes and updates SwiftUI (iOS 18+) components from Morfical manifests: views against the generated contract,
  native controls, fixtures for the conformance host, the @morfical-generated header and XCUITest conformance.
  Use when generating or changing iOS code in a project with a morfical/ folder, or when the morfical guide skill
  reaches code generation for the swiftui target.
---

# Morfical for SwiftUI

Platform part of the Morfical guide (skill `morfical`). The reference is `<morfical>/docs/targets/swiftui.md`
together with `<morfical>/docs/targets.md`; read them before writing code. `<morfical>` is two directories above
this file, or `$MORFICAL_HOME`.

## Package

`node <morfical>/tools/project.mjs generate . --target swiftui --into <package>` writes the template part:

- template, never edit: `Sources/Morfical/Generated/` (tokens, `Morfical<Name>Contract.swift`),
  `Conformance/Host/Generated/`, `Conformance/UITests/Generated/`; generator runtime `Support.swift`,
  `HostApp.swift`, `UITests/Support/Harness.swift` (copied on every run);
- copied once, then the project's: `Package.swift`, `Conformance/Conformance.xcodeproj`;
- yours (LLM): `Sources/Morfical/Components/<Name>.swift`, `Sources/Morfical/Behaviors/`,
  `Conformance/Host/Fixtures/<Name>Fixture.swift` (must `import Morfical`).

## Writing a component

Work in the dependency order printed by `check .`.

1. Read the local manifest, the generated contract and the views it composes. The reference
   `<morfical>/packages/swiftui/Sources/Morfical/Components/<Name>.swift` is a pattern, not a copy.
2. View `Morfical<Name>` built on native controls (D2): `Button` with a custom `ButtonStyle`, `Image(systemName:)`,
   `ProgressView`, `.popover`, `.sheet`, `Menu`. Props, slots and events come from the contract; style through
   `morficalStyle(_:)` and `MorficalFlexLayout`; every part gets `inspect(part, states, style)`.
3. Accessibility follows the manifest translated by `morfical/platforms/swiftui.yaml`. Keyboard is out of scope
   on iOS, pointer and VoiceOver announcements are untestable: those scenarios are N/A or untestable, not debt.
4. First line: `// @morfical-generated <ID> <Name> <manifest version> inputs:HASH`, then
   `project.mjs stamp . --target swiftui --model <your model id> --via morfical-swiftui`.
5. Verify: `project.mjs generate . --target swiftui --strict`, then the printed `xcodebuild test` command on an
   iOS 18+ simulator. Run UI tests on an idle machine (see Pitfalls).

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target swiftui --reviewed <ID…> --model <your model id> --via morfical-swiftui`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file.

## Pitfalls

See "Pitfalls" in the platform document: nested `ViewModifier` in a generic view collides with `Content`;
`accessibilityLabeledPair` gives no name on iOS; XCUITest also sees `accessibilityHidden` elements and does not see
fully transparent ones (use `fixturePart`).
