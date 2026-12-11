---
name: morfical-compose
description: >
  Writes and updates Jetpack Compose (Android) components from Morfical manifests: composables against the
  generated contract, behaviors, fixtures, the @morfical-generated header and Robolectric conformance tests on the
  JVM. Use when generating or changing Android code in a project with a morfical/ folder, or when the morfical
  guide skill reaches code generation for the compose target.
---

# Morfical for Compose

Platform part of the Morfical guide (skill `morfical`). The reference is `<morfical>/docs/targets/compose.md`
together with `<morfical>/docs/targets.md`; read them before writing code. `<morfical>` is two directories above
this file, or `$MORFICAL_HOME`.

## Package

`node <morfical>/tools/project.mjs generate . --target compose --into <package>` writes the template part into a
Gradle project with the module `morfical`:

- template, never edit: `morfical/src/main/kotlin/dev/morfical/generated/` (tokens, icons, contracts),
  `morfical/src/test/kotlin/dev/morfical/conformance/generated/`; generator runtime `Support.kt`, `Harness.kt`,
  `robolectric.properties` (copied on every run);
- copied once, then the project's: Gradle settings, build files and wrapper;
- yours (LLM): `…/dev/morfical/components/<Name>.kt`, `…/dev/morfical/behaviors/`,
  `…/conformance/fixtures/<Name>Fixture.kt`.

## Writing a component

Work in the dependency order printed by `check .`.

1. Read the local manifest, the generated contract and the composables it composes. The reference
   `<morfical>/packages/compose/morfical/src/main/kotlin/dev/morfical/components/<Name>.kt` is a pattern, not a copy.
2. Only `foundation` and `ui`, no Material. Props, slots and events from the contract; style from
   `MorficalPartStyle`; tokens from `LocalMorficalTokens`; inherited color through `LocalMorficalContentColor`;
   every part tagged `mf.<Name>[.part]` and reported with `morficalInspect`. A nested component used as a part
   gets its own tag and `clearAndSetSemantics {}`.
3. Accessibility follows the manifest translated by `morfical/platforms/compose.yaml` (merged semantics as
   TalkBack reads them). Touch mode: a press does not focus (`conventions.pressFocus`).
4. Read state in key and press handlers directly (`p.open ?: internal`), not through `rememberUpdatedState`.
5. First line: `// @morfical-generated <ID> <Name> <manifest version> inputs:HASH`, then
   `project.mjs stamp . --target compose --model <your model id> --via morfical-compose`.
6. Verify: `project.mjs generate . --target compose --strict`, then `./gradlew :morfical:testDebugUnitTest`
   (JDK 17, Android SDK `platforms;android-37.1`).

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target compose --reviewed <ID…> --model <your model id> --via morfical-compose`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file.

## Pitfalls

See "Pitfalls" and "Conformance tests" in the platform document: keys in Robolectric go through
`View.dispatchKeyEvent`; `fetchSemanticsNodes` only via `onAllNodes`; import `Target` explicitly in tests; after
writing state in a test call `Snapshot.sendApplyNotifications()`.
