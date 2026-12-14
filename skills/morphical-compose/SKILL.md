---
name: morphical-compose
description: >
  Writes and updates Jetpack Compose (Android) components from Morphical manifests: composables against the
  generated contract, behaviors, fixtures, the @morphical-generated header and Robolectric conformance tests on the
  JVM. Use when generating or changing Android code in a project with a morphical/ folder, or when the morphical
  guide skill reaches code generation for the compose target.
---

# Morphical for Compose

Platform part of the Morphical guide (skill `morphical`). The reference is `<morphical>/docs/targets/compose.md`
together with `<morphical>/docs/targets.md`; read them before writing code. `<morphical>` is two directories above
this file, or `$MORPHICAL_HOME`.

## Package

`node <morphical>/tools/project.mjs generate . --target compose --into <package>` writes the template part into a
Gradle project with the module `morphical`:

- template, never edit: `morphical/src/main/kotlin/dev/morphical/generated/` (tokens, icons, contracts),
  `morphical/src/test/kotlin/dev/morphical/conformance/generated/`; generator runtime `Support.kt`, `Harness.kt`,
  `robolectric.properties` (copied on every run);
- copied once, then the project's: Gradle settings, build files and wrapper;
- yours (LLM): `…/dev/morphical/components/<Name>.kt`, `…/dev/morphical/behaviors/`,
  `…/conformance/fixtures/<Name>Fixture.kt`.

## Writing a component

Work in the dependency order printed by `check .`.

1. Read the local manifest, the generated contract and the composables it composes. The reference
   `<morphical>/packages/compose/morphical/src/main/kotlin/dev/morphical/components/<Name>.kt` is a pattern, not a copy.
2. Only `foundation` and `ui`, no Material. Props, slots and events from the contract; style from
   `MorphicalPartStyle`; tokens from `LocalMorphicalTokens`; inherited color through `LocalMorphicalContentColor`;
   every part tagged `mf.<Name>[.part]` and reported with `morphicalInspect`. A nested component used as a part
   gets its own tag and `clearAndSetSemantics {}`.
3. Accessibility follows the manifest translated by `morphical/platforms/compose.yaml` (merged semantics as
   TalkBack reads them). Touch mode: a press does not focus (`conventions.pressFocus`).
4. Read state in key and press handlers directly (`p.open ?: internal`), not through `rememberUpdatedState`.
5. First line: `// @morphical-generated <ID> <Name> <manifest version> inputs:HASH`, then
   `project.mjs stamp . --target compose --model <your model id> --via morphical-compose`.
6. Verify: `project.mjs generate . --target compose --strict`, then `./gradlew :morphical:testDebugUnitTest`
   (JDK 17, Android SDK `platforms;android-37.1`).

## Guardrails and stamped code (D11, D12)

- Before writing, read the manifest's `invariants`, `mustNot` and `rationale`. The code must satisfy every invariant and
  break no prohibition, even when the request does not mention them. If a request conflicts with one, stop and ask.
- A stamped file (`inputs:… output:…` in the header) is a build output. Change it only when `generate` reports it as
  stale, and then as a patch: start from the existing file and the manifest diff, keep everything the diff does not
  touch, do not reformat or "improve" other code. Do not touch components outside the reported impact set.
- After review and passing tests: `project.mjs stamp . --target compose --reviewed <ID…> --model <your model id> --via morphical-compose`,
  then `project.mjs verify .`.
- Code the manifest cannot express goes through an adapter declared in the manifest (`adapters`), implemented outside
  generated folders (e.g. `custom/`), never inline in a generated file.

## Pitfalls

See "Pitfalls" and "Conformance tests" in the platform document: keys in Robolectric go through
`View.dispatchKeyEvent`; `fetchSemanticsNodes` only via `onAllNodes`; import `Target` explicitly in tests; after
writing state in a test call `Snapshot.sendApplyNotifications()`.
