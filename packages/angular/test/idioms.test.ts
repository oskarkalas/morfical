// Stack idioms that conformance scenarios do not observe (hostAttributes, selector). By hand, part of the generator:
// the checks follow the idioms the contracts were generated with, so they pass with every option
// (tools/test-angular-idioms.mjs runs the suite with non-default idioms).
import { ApplicationRef, EnvironmentInjector, createComponent, reflectComponentType } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, test } from 'vitest';
import { Box } from '../src/components/Box';
import { boxIdioms, boxSelector } from '../src/generated/Box.contract';


async function mountBox(attrs: Record<string, string>) {
  TestBed.resetTestingModule();
  const env = TestBed.inject(EnvironmentInjector);
  const appRef = TestBed.inject(ApplicationRef);
  const host = document.createElement(boxIdioms.selector.kind === 'element' ? boxSelector : 'div');
  if (boxIdioms.selector.kind === 'attribute') host.setAttribute(boxSelector.slice(1, -1), '');
  for (const [k, v] of Object.entries(attrs)) host.setAttribute(k, v);
  document.body.appendChild(host);
  const ref = createComponent(Box, { environmentInjector: env, hostElement: host, projectableNodes: [[document.createTextNode('x')]] });
  if (attrs.class) ref.setInput('class', attrs.class);
  appRef.attachView(ref.hostView);
  ref.changeDetectorRef.detectChanges();
  await appRef.whenStable();
  await new Promise((r) => setTimeout(r, 20));
  const root = host.querySelector('.mf-Box') as HTMLElement;
  return { host, root, destroy: () => { ref.destroy(); host.remove(); } };
}

describe('idioms', () => {
  test('selector follows the selector idiom', () => {
    const sel = reflectComponentType(Box)!.selector;
    expect(sel).toBe(boxSelector);
    expect(boxSelector).toBe(boxIdioms.selector.kind === 'element' ? `${boxIdioms.selector.prefix}-box` : `[${boxIdioms.selector.prefix}Box]`);
  });

  test('host attributes follow the hostAttributes idiom', async () => {
    const forward = boxIdioms.hostAttributes === 'forward';
    const m = await mountBox(forward ? { id: 'b1', 'aria-label': 'Group', 'data-test': 't', class: 'extra' } : { id: 'b1', 'aria-label': 'Group' });
    try {
      if (forward) {
        expect(m.root.id).toBe('b1');
        expect(m.root.getAttribute('aria-label')).toBe('Group');
        expect(m.root.getAttribute('data-test')).toBe('t');
        expect(m.root.classList.contains('extra')).toBe(true);
        expect(m.root.classList.contains('mf-Box')).toBe(true);
        expect(m.host.hasAttribute('id')).toBe(false);
        expect(m.host.hasAttribute('aria-label')).toBe(false);
      } else {
        expect(m.host.id).toBe('b1');
        expect(m.root.hasAttribute('id')).toBe(false);
        expect(m.root.hasAttribute('aria-label')).toBe(false);
      }
    } finally {
      m.destroy();
    }
  });
});
