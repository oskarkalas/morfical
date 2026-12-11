# MVP spec review: findings from generation

What generating 34 components on React, SwiftUI and Figma revealed (2026-12-09). Spec review is done by a person (process A, step 3
in [generation-flow.md](generation-flow.md)). Here are the findings that need a decision and those that are already fixed.
Resolved points are deleted, decisions are written into the spec and the relevant document.

## Fixed in the spec

| Spec | Finding | Fix |
|---|---|---|
| FBK-01 Alert 0.2.0 | All targets stacked the title, message and actions in a column that was not in the anatomy (hard-coded 4 px in SwiftUI and Figma, `space.1` in React). | Part `content` (column, `gap: {space.1}`, `align: stretch`). |
| OVL-07 Dialog 0.2.0 | The description was below the header in React, and next to the close button below the title in SwiftUI and Figma (hard-coded 4 px). | Part `heading` in the header (title and description, `gap: {space.1}`). |
| TYP-05 Link 0.2.1 | Spacing between the text and the external link icon: React 0, SwiftUI 2 px. | `gap: {space.1}` on the root. |
| OVL-02 Tooltip, OVL-01 Popover 0.1.2 | The arrow and the Tooltip width were numbers (React 8 × 4 and 10 × 5 px, `20rem`), Figma drew a rotated square. | Tokens `size.arrow.sm/md.width/height` and `size.tooltip.maxWidth`, the arrow is a triangle on all targets. |
| PRI-17 Transition 0.1.1 | The slide effect offset was `0.5rem` in React and 8 pt in SwiftUI. | Property `distance` (schema) with the token `motion.distance.sm`. |
| PRI-10 Surface 0.1.1 | The `padding` prop changes appearance but is not a variant axis, so Figma had no way to offer it. | `figma.unsupportedProps: [padding]`, the designer sets padding in the instance. |
| Anatomy (11 specs) | A flat list of parts, each target derived the tree on its own (Dialog diverged). | Field `parent` in the anatomy, tree check in React tests and in Figma (contract 0.2.0). |

The general rule is in [component-spec.md](component-spec.md) (Part group).

## To decide

### 1. Dialog footer stacked vertically

React stacks the OVL-07 footer vertically through `@media (max-width: 480px)`, a number without a token. It stays until the FND-10 breakpoints
(phase 1).

### 2. The field in Figma is not composed from FormField

React composes TextField and Select from FormField (FRM-02). The Figma builders set the label → field → helper text spacing themselves
(`space.2`, the same value as FormField). The spec is fine, this is about the builder: once Figma can insert an instance with a slot
filled with custom content, switch to a FormField instance.

### 3. Not covered on SwiftUI

Keyboard and focus are not tested on iOS (decision 2026-12-09). `aria-hidden`, `visible`, `geometry` and `announced` do not yet have
a translation to XCUITest. In total 47 skipped and 17 partial scenarios, the list is printed by `npm run generate`.

### 4. Guardrails left to review (D11)

Writing the guardrails for all MVP specs (2026-12-11) surfaced invariants that no scenario fully verified. Seven got a
new scenario (or a narrowed rule) the same day, and two of the new scenarios found real defects on Compose:

- **OVL-07 Dialog `alert-variant`:** the spec now derives it (CloseButton `presentWhen` includes `variant: default`,
  the BHV-05 entry says the alert variant ignores a press outside) and `alert-press-outside` verifies it. Compose ignored
  the variant entirely (closed on a scrim press, showed the close button); fixed.
- **FRM-04 `icon-decorative`:** `icon-hidden` checks the hidden state of the icon. Compose exposed the icon; fixed.
  Untestable on iOS (XCUITest also sees hidden elements).
- **FRM-02 `part-order`** (geometry, not on iOS), **TYP-02 `size-never-changes-level`**, **PRI-10
  `padding-from-inset`** (`no-padding`), **TYP-05 `not-color-only`** (`underlined`, not on iOS by platform convention)
  have new scenarios; **TYP-04 `indicator-visual-only`** was narrowed to what `required-indicator` verifies.

17 invariants stay `verifiedBy: review`: structural ones no scenario can express (source and outline order, text-only
tooltip, non-modal popover, overlay without dismiss logic, nested theme scope, abstract icon names, color inheritance,
intent not by color alone, a parent's description link, single child without a wrapper, description order) and three the
scenario language cannot reach yet: PRI-13 `handlers-composed` (call order and cancelling), PRI-17 `exiting-inert`
(presses during the exit phase) and SYS-01 `switch-keeps-state` (internal state across a mode switch), plus OVL-07
`alert-safe-focus`, which depends on the footer content.
