// @morphical-generated SEL-11 FilterChip 0.1.0 inputs:feb234d0e1272c1a output:85612c57703fbcf7
import { ChangeDetectionStrategy, Component, ViewEncapsulation, effect, signal } from '@angular/core';
import { FilterChipContract, filterChipSelector, type FilterChipProps } from '../generated/FilterChip.contract';
import { MfInteractions, type MfInteractionState } from '../behaviors/interactions';
import { controllableState } from '../behaviors/controllableState';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';

/**
 * FilterChip (SEL-11): a toggle button in a pill. A button with aria-pressed at all times, named by the label; Enter, Space
 * and a press toggle it (controllable, BHV-02). A selected chip shows the check icon, so the state is not color alone.
 */
@Component({
  selector: filterChipSelector,
  imports: [MfAttrs, MfInteractions, MfIconGlyph],
  template: `
    @let p = contract().props;
    <button
      type="button"
      [class]="contract().rootClass"
      [mfAttrs]="contract().rootAttributes"
      [disabled]="p.disabled"
      [attr.aria-pressed]="selectedState.value() ? 'true' : 'false'"
      mfInteractions
      [mfDisabled]="p.disabled"
      (mfPress)="toggle()"
      (mfInteraction)="pointerStates.set($event)"
    >
      @if (selectedState.value()) {
        <svg mfIconGlyph="check" [class]="'mf-Icon ' + classes.check" data-size="sm" aria-hidden="true"></svg>
      }
      <span [class]="classes.label">{{ p.label }}</span>
    </button>
  `,
  styleUrls: ['../generated/FilterChip.css', './FilterChip.css', '../generated/Icon.css', './Icon.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class FilterChip extends FilterChipContract {
  protected readonly selectedState = controllableState(this.selectedControl, () => this.defaultSelected());
  protected readonly pointerStates = signal<Partial<MfInteractionState>>({});

  constructor() {
    super();
    effect(() => this.interaction.set({ ...this.pointerStates(), selected: this.selectedState.value() }));
  }

  protected override ownValues(): Partial<FilterChipProps> {
    return { selected: this.selectedState.value() };
  }

  protected toggle() {
    this.selectedState.set(!this.selectedState.value());
  }
}
