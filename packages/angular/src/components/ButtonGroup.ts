// @morphical-generated ACT-03 ButtonGroup 0.1.0 inputs:af54d8020c8def24 output:2ba13791eac69554
import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { ButtonGroupContract, buttonGroupSelector } from '../generated/ButtonGroup.contract';
import { MfAttrs } from '../runtime';

/**
 * Plain group of buttons (ACT-03): role group named by label, layout and gap from the generated CSS. Each button stays its
 * own tab stop in source order; no arrow-key navigation. The buttons are projected content.
 */
@Component({
  selector: buttonGroupSelector,
  imports: [MfAttrs],
  template: `<div role="group" [attr.aria-label]="contract().props.label ?? null" [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes"><ng-content /></div>`,
  styleUrl: '../generated/ButtonGroup.css',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class ButtonGroup extends ButtonGroupContract {}
