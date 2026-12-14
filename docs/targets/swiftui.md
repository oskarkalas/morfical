# SwiftUI (iOS)

Reference target for iOS (profile `core/platforms/swiftui.yaml`). The shared generator contract, input hash,
platform profiles and conformance results are in [targets.md](../targets.md).


Package `packages/swiftui` (Swift Package, iOS 18, macOS 15, tools 6.0 in Swift 5 language mode; iOS 18 because of `Group(subviews:)` and container values for collections). The component is `Morphical<Name>` (`MorphicalButton`),
the contract namespace `Morphical<Name>Contract`. Both appearance and behavior rely on native elements (D2): Button
with a custom ButtonStyle, Image(systemName:), ProgressView.


## Tokens (Swift)

`MorphicalTokens` has a property for each token (`colorIntentPrimarySolidBg`) and values for each mode
(`MorphicalTokens.light`, `.dark`, `.highContrast`, `forMode(_:)`). Dimensions are `CGFloat` in points, durations
in seconds, composite tokens have types from `Support.swift` (`MorphicalTypography`, `MorphicalFocusRing`,
`MorphicalShadow`, `MorphicalTransition`). Check: `npm run check:swift`.

**Font family.** `MorphicalTypography.font` takes the first family in the token's list that is installed, or the system font in
the design of the first generic name before it (monospace → `.monospaced`, serif → `.serif`). A named font that is not
installed ("JetBrains Mono") is skipped, not passed to `.custom`, which would silently fall back to the proportional system font.

## Contract (`Generated/Morphical<Name>Contract.swift`)

| Member | Content |
|---|---|
| `Props` | value props (enum, boolean, string, number, icon) with defaults; `Decodable`, a missing key = the default value. Enum props are nested enums (`Size`, `Intent`), a name Swift does not allow for a member type gets the suffix `Kind` (`type` → `TypeKind`) |
| `Slots` | `node` props as `AnyView` |
| `Events`, `<Event>Event` | optional closures and payload (`Encodable`); `pointerType` is `MorphicalPointerType` |
| `State`, `Interaction`, `states(p, i)` | active states after suppression by priority; the component supplies interaction states, the rest come from conditions on props (also on earlier states, `$state`) |
| `Style`, `style(p, states, tokens)` | `MorphicalPartStyle` for each part: base → variants → states by priority (a later one overwrites an earlier one, like CSS layers) |
| `inspect(part, states, style)` | modifier: inspector reports and the identifier for XCUITest |

Props from `platforms.swiftui.unsupportedProps` are not in the contract, and visual rules that depend on them are skipped.
`MorphicalPartStyle` carries values from tokens (colors, dimensions, typography, shadow, focus ring, transition) and in `tokens` the
token path or keyword for them. Keywords: `background`/`borderColor` `none` → `Color.clear`,
`foreground` `none` → nil (the color is inherited), dimensions `none` → 0,
`fill`/`hug` → `MorphicalLength`. The tokens of the active mode are in the environment (`\.morphicalTokens`, default light).

**Layout and style:** `morphicalStyle(_:)` applies `MorphicalPartStyle` (typography, color, padding, dimensions, background,
border, shadow, opacity), `MorphicalFlexLayout` is the flexbox counterpart (axis, gap, `align` with stretch and baseline,
`justify` with between, wrapping) and takes children individually and through `AnyView`. A container with the generic role is one accessibility
element with children (`morphicalContainer()`), so the identifier belongs to it. A nested `ViewModifier` in a generic
view is named outside the view (the `Content` parameter would collide with `ViewModifier.Content`).

The component has a canonical `init(props:slots:events:)` (the conformance test host calls it) and a convenience init for the app
(`MorphicalButton("Save", intent: .primary) { … }`). A component that has no scenario on SwiftUI (Slot is the modifier
`morphicalSlot(onPress:)`) does not belong in the host registry and needs no fixture. Fixtures import `Morphical`.

**Behaviors** (`Sources/Morphical/Behaviors/`, LLM with a header like components): `MorphicalPresence` (BHV-10) keeps content
mounted during exit, the duration is `motion.duration.<speed>`, with reduced motion without animation. Transition effects go through
`visualEffect` (rendering only), so the exiting content stays in the tree. The transition token type is `MorphicalTransitionToken`
(`MorphicalTransition` is the PRI-17 component).

**Collections** (Tabs, Listbox; `Behaviors/Collection.swift`): children are regular views marked with `.morphicalItem(key, disabled:,
textValue:, identifier:)` or `.morphicalPanel(key)`, the component reads them through `Group(subviews:)` and container values
(the counterpart of `collectItems` in React). `identifier` goes to the item element (the tab button), not the content. Selection per BHV-09
is `morphicalSelect`; `onSelectionChange` carries space-separated keys (type `string` from the spec). **Field** (`Behaviors/Field.swift`):
FormField passes the control a `MorphicalFieldContext` in the environment, and `.morphicalField()` takes from it the name (label),
hint (error and description, the counterpart of aria-describedby) and disabling. The visible label, error and description are hidden from VoiceOver,
they are read from the field.

**Unsupported props in scenarios:** a scenario that sets a prop from `platforms.swiftui.unsupportedProps` in `given` or `setProps`
is marked by the generator as N/A with a reason. A role SwiftUI cannot give a custom view
(`tabList`: the trait `isTabBar` is not reflected in the element type) is `{ na: … }` in the profile.

**Overlays on SwiftUI** use native presentations per the platform hints: Popover is `.popover` with
`presentationCompactAdaptation(.popover)` (the system closes it on a press outside), Dialog is `.sheet` (dimming, focus and dismissal by gesture
are handled by the system, `dismissible: false` and the alert variant = `interactiveDismissDisabled`), Select is a `Menu` with a `Picker` (SwiftUI does not report
the open state), Tooltip is `.help` + `accessibilityHint` (not shown on touch, no bubble is drawn). The presentation content
gets `morphicalTokens` and `morphicalInspector` from the trigger's environment again (a sheet does not inherit it reliably).
`check:swift` runs the generator first: a file without a hash in the header (`npm run stamp`) or a missing fixture stops
the check before `swiftc` runs.

**Presence and props in the harness:** XCUITest does not see a transparent element, and a transition (0.2 s) would end before the test asks.
A fixture part therefore carries `fixturePart("<name>")`: the identifier `fixture.<name>` and an inspector mount report,
`present` then means mounted in the tree (like the DOM on the web). `setProps` increments the revision in `scenario.json` and waits
until the host confirms it in `state.json` after rendering. SwiftUI joins a name composed of several texts with ", ", the harness drops the comma
before comparison (unless the expected name contains it). Parts are marked with `.modifier(C.inspect(.part, states, style.part))`.
A part hidden from VoiceOver (`a11yHidden`) is marked with `identify: false`.

## Conformance tests (XCUITest)

Project `packages/swiftui/Conformance/Conformance.xcodeproj` (maintained by hand, synchronized folders): the `Host` app
and UI tests `UITests`. Run: `npm run test:swift` (generation with `--strict`, the latest iOS runtime, the first iPhone,
output in `build/swiftui`). One test: `npm run test:swift -- -only-testing:UITests/ACT01ButtonTests`.

| File | Who | Commit |
|---|---|---|
| `Conformance/Host/HostApp.swift` (host, event log, inspector, fixture protocol) | by hand | yes |
| `Conformance/UITests/Support/Harness.swift` | by hand | yes |
| `Conformance/Host/Generated/Registry.swift` (id → view from JSON props) | template | no |
| `Conformance/UITests/Generated/<ID>_<Name>Tests.swift` | template | no |
| `Conformance/Host/Fixtures/<Name>Fixture.swift` | LLM | yes |

**Scenario run:** the host is launched once for the whole run with `MF_IPC` (a directory in `/tmp/morphical-conformance/`, the simulator
shares the file system with the Mac). Each scenario writes `scenario.json` with a new `run`, the component and `given`; the host
renders a clean view (`.id(run)`) and resets the log. `setProps` overwrites the props with the same `run`. Events and inspector
reports go to `state.json` with `run`, reports from an old view are discarded. The inspector (`MorphicalInspector` in the environment, nil in the app) receives
from the component the active states, style token paths and the presence of each part, like `data-state` in the DOM.

**Targets:** root `mf.<Name>`, part `mf.<Name>.<part>` (identifier), fixture part `fixture.<name>`. Button content
has no identifier, it would overwrite the button's identifier.

| Step | Execution |
|---|---|
| `press` | `tap()` (touch). Type `mouse` or `pen` explicitly → untestable (profile: `pointer`) |
| `setProps`, `wait` | overwrite of `props.json`; waiting |
| `focus`, `blur`, `tab`, `keyDown`, `type` | N/A: profile `keyboard: outOfScope`, keyboard and focus are not tested on iOS (decision 2026-12-09). Button focus is managed by the system (Full Keyboard Access) and XCUITest Tab does not move it without it; keyboard behavior is provided by native elements |
| `hover`, `unhover`, `pointer*` | untestable: profile `pointer` with `testable: false`, XCUITest cannot drive a pointer on the iOS simulator |
| `resize`, `scroll` | untranslated (debt), scenarios with them are in the `platforms.exclude` exclusion for now |

| Expectation | Verification |
|---|---|
| `event` | host log: count and payload of the last call |
| `role` | `elementType` by `semantics.roles` in the profile (button → `.button`, image → `.image`, progressBar → `.progressIndicator`/`.activityIndicator`, …); tabList, tabPanel, tooltip, article are N/A |
| `accessibleName` | `label` |
| `attribute` | by `semantics.states` in the profile: `disabled` → `isEnabled`, `selected` → `isSelected`, `checked` → the toggle value (`1`, `0`, "partially"), `valueNow` → the progress value in percent (an indeterminate indicator has no percentage, `UIActivityIndicatorView` reports "1"); other states N/A or untestable with a reason |
| `present` | part: inspector; fixture part: `exists` |
| `state`, `style` | inspector: the state in the part's state list, the token path (or keyword) of the property; a property the visuals do not set (`$prop` without a value) is `none` |
| `state`, `style` on a scene part | collection item (tab, option): the component passes the inspector `item:` = the item identifier and also reports it under the key `<Name>.fixture.<name>`; a standalone scene part does not report state |
| `focused` | N/A (`keyboard`) |
| `announced` | untestable (`announcements`) |
| `visible` | the element is in the tree, its frame after intersection with the window is larger than 1 × 1 point and the snapshot of the frame is not a single color. XCUITest reports the frame without clipping by ancestors (a container has the union of its children's frames), so visually hidden content (VisuallyHidden) is detected only by the snapshot |
| `geometry` | untranslated; scenarios with it (overlay positioning, narrow viewport) are excluded on iOS, native overlays are positioned by the system |

Scenario results by profile (Platform profiles section in [targets.md](../targets.md#platform-profiles-and-conformance-results-d8)): a scenario that is not run is an `XCTSkip` marked N/A,
Untestable or Untranslated with a reason, a dropped expectation is a comment in the test with the marker.

The `hidden` state cannot be verified (untestable): XCUITest also sees an element with `accessibilityHidden`. SwiftUI does not provide the press input type for Button,
Pressable reports `touch` on iOS and `mouse` on macOS.

**Icons:** abstract name → SF Symbol through a map in `Components/Icon.swift`. A missing name is an error in a debug build
(`assertionFailure`).


## Pitfalls

- **Known gaps (phase 1):** `expectStyle` returns `none` when a part has not reported yet, so an `expect none` check can
  pass before the view renders (Box `unset-not-applied`, Paragraph `no-measure`); the harness should wait for a report from the
  current run. A flexible Spacer grows only in a native HStack/VStack: `MorphicalFlexLayout` (Stack, Inline) does not hand
  leftover space to a flexible child yet (the rule is `verifiedBy: review`).

- A fixture must have `import Morphical`, otherwise the host does not find the component.
- `accessibilityLabeledPair` gives a relation on iOS, but not a name: the field name is set through `accessibilityLabel`.
- BSD `sed` on macOS does not know `\b`, scripts over Swift files must not use it.
- Run XCUITests on an idle machine. While running alongside another heavy build (Gradle),
  `OVL01PopoverTests.test_triggerToggles` failed once (`onOpenChange` called 3× instead of 2×), on its own it passed 3 times in a row.

## In the project (D9)

`node <morphical>/tools/project.mjs generate <project> --target swiftui --into <folder>` generates the template part
from the project's local manifests. The package folder has the same layout as `packages/swiftui`:

| Path in `<folder>` | Who | Commit |
|---|---|---|
| `Sources/Morphical/Generated/` (tokens, contracts), `Conformance/Host/Generated/`, `Conformance/UITests/Generated/` | template | no |
| `Sources/Morphical/Support.swift`, `Conformance/Host/HostApp.swift`, `Conformance/UITests/Support/Harness.swift` | part of the generator, copied on every `generate` | no |
| `Package.swift`, `Conformance/Conformance.xcodeproj` | copied on the first `generate`, then they belong to the project | yes |
| `Sources/Morphical/Components/`, `Sources/Morphical/Behaviors/`, `Conformance/Host/Fixtures/` | the project's LLM, header with hash (`stamp --target swiftui`) | yes |

Tests: `xcodebuild test -project Conformance/Conformance.xcodeproj -scheme Conformance -destination 'platform=iOS Simulator,…'` in the package folder (Xcode with an iOS 18+ simulator).
