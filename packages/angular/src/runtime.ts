// Runtime support for generated contracts (src/generated/*.contract.ts) and fixtures.
// Part of the generator, not its output: changed by hand together with tools/generate/angular.mjs.
// The state logic is the same as packages/react/src/runtime.ts (same DOM contract); keep the two in step.
import {
  Directive,
  ElementRef,
  HostAttributeToken,
  InjectionToken,
  Renderer2,
  TemplateRef,
  effect,
  inject,
  input,
} from '@angular/core';

export type PointerType = 'mouse' | 'touch' | 'pen' | 'keyboard' | 'virtual';
/** Abstract icon name (check, chevronDown). Icon holds the map to the icon set. */
export type IconName = string;
/** Content of a node prop other than children (children are projected with ng-content): a template or plain text. */
export type MfContent = TemplateRef<unknown> | string;

type Scalar = string | number | boolean | null;
export type Condition = { $state?: string | string[] } & Record<string, Scalar | { in: Scalar[] } | { not: Scalar } | string[] | undefined>;

export interface StateDef {
  name: string;
  priority: number;
  from?: string;
  when?: Condition;
  suppresses: string[];
}

const norm = (v: unknown) => (v === undefined ? null : v);

/** Evaluates a spec condition over props and active states (AND of all keys). */
export function matches(cond: Condition, props: Record<string, unknown>, active: ReadonlySet<string> = new Set()): boolean {
  return Object.entries(cond).every(([k, c]) => {
    if (k === '$state') return ([] as string[]).concat(c as string | string[]).some((s) => active.has(s));
    const v = norm(props[k]);
    if (c && typeof c === 'object' && !Array.isArray(c)) {
      if ('in' in c) return c.in.includes(v as Scalar);
      if ('not' in c) return v !== c.not;
    }
    return v === c;
  });
}

/** Active states: interaction (from) + conditional (when), then suppression (suppresses). Sorted by priority. */
export function resolveStates(defs: readonly StateDef[], props: Record<string, unknown>, interaction: Record<string, boolean | undefined>): string[] {
  const active = new Set<string>();
  for (const d of defs) if (d.from && interaction[d.name]) active.add(d.name);
  // Two passes: a condition may test another state ($state).
  for (let pass = 0; pass < 2; pass++) {
    for (const d of defs) if (d.when && matches(d.when, props, active)) active.add(d.name);
  }
  const suppressed = new Set(defs.filter((d) => active.has(d.name)).flatMap((d) => d.suppresses));
  return defs.filter((d) => active.has(d.name) && !suppressed.has(d.name)).map((d) => d.name);
}

/** Props with filled-in defaults: a prop with a default is not undefined, the type follows props. */
export type Resolved<P, D> = P & { [K in keyof D & keyof P]-?: Exclude<P[K], undefined> };

const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

export function resolveContract<P extends object, D extends object>(
  props: P,
  defaults: D,
  states: readonly StateDef[],
  dataProps: readonly string[],
  interaction: Record<string, boolean | undefined>,
) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  const dataAttributes: Record<string, string> = {};
  for (const k of dataProps) {
    const v = p[k];
    if (v !== null && v !== undefined) dataAttributes[`data-${kebab(k)}`] = String(v);
  }
  if (active.length) dataAttributes['data-state'] = active.join(' ');
  const has = (s: string) => active.includes(s);
  return { props: p as Resolved<P, D>, states: active, has, dataAttributes };
}

/** State of a repeated part's item: active states and the data-state attribute for the item element. */
export function resolveItemState(
  props: object,
  defaults: object,
  states: readonly StateDef[],
  interaction: Record<string, boolean | undefined>,
) {
  const p = { ...defaults } as Record<string, unknown>;
  for (const [k, v] of Object.entries(props)) if (v !== undefined) p[k] = v;
  const active = resolveStates(states, p, interaction);
  return { states: active, has: (s: string) => active.includes(s), dataState: active.length ? active.join(' ') : undefined };
}

/**
 * Applies a record of attributes to its element and removes the ones that are no longer in it (Angular has no
 * attribute spread). Used for the contract's data attributes: `<div [mfAttrs]="contract().dataAttributes">`.
 */
@Directive({ selector: '[mfAttrs]' })
export class MfAttrs {
  readonly mfAttrs = input.required<Record<string, string | null | undefined>>();
  private readonly el = inject<ElementRef<Element>>(ElementRef);
  private readonly renderer = inject(Renderer2);
  private applied = new Set<string>();

  constructor() {
    effect(() => {
      const next = this.mfAttrs();
      const keep = new Set<string>();
      for (const [k, v] of Object.entries(next)) {
        if (v === null || v === undefined) continue;
        this.renderer.setAttribute(this.el.nativeElement, k, v);
        keep.add(k);
      }
      for (const k of this.applied) if (!keep.has(k)) this.renderer.removeAttribute(this.el.nativeElement, k);
      this.applied = keep;
    });
  }
}

// --- scenario fixtures (src/fixtures) ------------------------------------------

/** Fixture parts of one mount: part name → template (node props) or string value. Provided by the test harness. */
export type FixtureParts = Map<string, TemplateRef<unknown> | string>;
export const MF_FIXTURE_PARTS = new InjectionToken<FixtureParts>('MF_FIXTURE_PARTS');

/**
 * A fixture part (spec fixture.parts): `<ng-template mfPart="content">…</ng-template>`. The harness renders the template
 * where the scenario uses the part in a node prop (children are projected). With `mfPartValue="…"` the part is that
 * string instead (a string prop that refers to a scene element by its id, e.g. Label `for`).
 * Elements a scenario targets carry `data-fixture="<name>"`.
 */
@Directive({ selector: 'ng-template[mfPart]' })
export class MfPart {
  constructor() {
    const name = inject(new HostAttributeToken('mfPart'));
    const value = inject(new HostAttributeToken('mfPartValue'), { optional: true });
    inject(MF_FIXTURE_PARTS, { optional: true })?.set(name, value ?? inject(TemplateRef));
  }
}

export const cx = (...c: Array<string | false | null | undefined>) => c.filter(Boolean).join(' ');
