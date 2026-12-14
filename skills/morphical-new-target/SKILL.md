---
name: morphical-new-target
description: >
  Adds a new platform or stack to Morphical (e.g. Angular, Vue, Svelte, Flutter, desktop): platform profile,
  token format, contract, scenario translation and test harness, until the conformance tests pass. Use when the
  user wants Morphical components on a platform that has no morphical-<target> skill and no profile in
  core/platforms/. Work happens in the Morphical repository, not in an application project.
---

# New Morphical target

A platform gets its own skill only after it has passed conformance. Until then this skill guides the work.
`<morphical>` is two directories above this file, or `$MORPHICAL_HOME`. Read first: `<morphical>/docs/targets.md`
(shared contract, profiles, scenario results), one existing platform document in `<morphical>/docs/targets/`
closest to the new one, and `<morphical>/docs/generation-flow.md` (D1, D8).

## Questions first

- Is it a new **platform** (other capabilities or accessibility: desktop, TV) or a new **stack** on an existing one
  (Angular on the web)? A stack on the web shares the semantics of `react.yaml` (ARIA); say so and propose reusing
  it rather than writing a different translation.
- What runs the tests (browser, simulator, JVM, desktop driver) and what can that tool observe (focus, roles,
  computed style, announcements)?

## Steps (in the Morphical repository)

1. **Profile** `core/platforms/<id>.yaml` (schema `core/schema/platform.schema.json`): `capabilities` from
   `_capabilities.yaml` (supported, unsupported, outOfScope, `testable: false`), `semantics` for every role and state
   of the vocabulary (value, `{ na }` or `{ untestable }`, never a promise the harness cannot check), `conventions`.
   `npm run validate` reports missing translations as debt.
2. **Generator** `tools/generate/<id>.mjs` following an existing one: tokens in the platform format, contract per
   component, scenario translation through `buildScenario` from `lib.mjs`, paths from `CTX` so projects can use it
   (`tools/project.mjs`, table `TARGETS`). Hook it into `tools/generate/index.mjs`.
3. **Harness** (written by hand, part of the generator): mounts a fixture, performs steps, reads states, roles,
   names and token-bound style.
4. **Components**: implement the MVP components in dependency order with the `@morphical-generated` header and
   `npm run stamp -- --model <id> --via morphical-new-target` (add the folders to `CORE_DIRS` in `tools/generate/stamp.mjs`
   and to `llm` in `TARGETS`), honoring each manifest's invariants and `mustNot`, until every applicable scenario passes
   and `npm run verify` is clean. N/A and untestable count as passed, untranslated is debt.
5. **Document** `docs/targets/<id>.md` (layout, contract, behavior, tests, pitfalls, section "In the project (D9)"), status
   table in `docs/targets.md`, `CHANGELOG.md`. Only then write `skills/morphical-<id>/SKILL.md` from that document.

Never change the component schema for a platform: differences belong in the profile (D8).
