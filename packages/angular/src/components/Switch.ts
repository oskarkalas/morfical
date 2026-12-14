// @morphical-generated SEL-04 Switch 0.1.0 inputs:23d63710f995a803 output:c6d8fdd97ef0ec81
import { ChangeDetectionStrategy, Component, ViewEncapsulation, effect, signal } from '@angular/core';
import { SwitchContract, switchSelector, type SwitchProps } from '../generated/Switch.contract';
import { MfInteractions, type MfInteractionState } from '../behaviors/interactions';
import { controllableState } from '../behaviors/controllableState';
import { MfAttrs } from '../runtime';

/**
 * Switch (SEL-04): role switch on the root with aria-checked always set, named by the label; the whole area (track, thumb,
 * label) toggles. Space toggles, Enter does not. The thumb sits at the start of the track when off and at the end when on
 * (generated CSS from the checked state). For forms a hidden field name=value is submitted when on.
 */
@Component({
  selector: switchSelector,
  imports: [MfAttrs, MfInteractions],
  template: `
    @let p = contract().props;
    @let on = checkedState.value();
    <span
      role="switch"
      [attr.tabindex]="p.disabled ? null : 0"
      [attr.aria-checked]="on ? 'true' : 'false'"
      [attr.aria-disabled]="p.disabled ? 'true' : null"
      [class]="contract().rootClass"
      [mfAttrs]="contract().rootAttributes"
      mfInteractions
      mfKeys="space"
      [mfDisabled]="p.disabled"
      (mfPress)="toggle()"
      (mfInteraction)="pointerStates.set($event)"
    >
      <span [class]="classes.track"><span [class]="classes.thumb"></span></span>
      <span [class]="classes.label">{{ p.label }}</span>
      @if (p.name && on) {
        <input type="hidden" [name]="p.name" [value]="p.value ?? 'on'" />
      }
    </span>
  `,
  styleUrls: ['../generated/Switch.css', './Switch.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Switch extends SwitchContract {
  protected readonly checkedState = controllableState(this.checkedControl, () => this.defaultChecked());
  protected readonly pointerStates = signal<Partial<MfInteractionState>>({});

  constructor() {
    super();
    effect(() => this.interaction.set({ ...this.pointerStates(), checked: this.checkedState.value() }));
  }

  protected override ownValues(): Partial<SwitchProps> {
    return { checked: this.checkedState.value() };
  }

  protected toggle() {
    this.checkedState.set(!this.checkedState.value());
  }
}
