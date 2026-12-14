// @morphical-generated FRM-05 Fieldset 0.1.0 inputs:b419c4291799f61f output:1ad32f2def1c7add
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed } from '@angular/core';
import { FieldsetContract, fieldsetSelector } from '../generated/Fieldset.contract';
import { MfIconGlyph } from './Icon';
import { MfAttrs } from '../runtime';
import { fieldIds } from './FormField';

/**
 * Group of fields (FRM-05): a native fieldset named by its legend (group role). Its description is the group error, then
 * the helper text (aria-describedby in this order). The group carries no invalid or required state; the legend shows the
 * required indicator. The error is shown only with invalid and a message. The legend, error and helper text parts are the
 * markup of Label, ErrorMessage and HelperText (their selectors depend on the idiom). Never a focus stop.
 */
@Component({
  selector: fieldsetSelector,
  imports: [MfAttrs, MfIconGlyph],
  template: `
    @let p = contract().props;
    <fieldset [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes" [attr.aria-describedby]="describedBy()">
      <legend [class]="'mf-Label ' + classes.legend" data-size="md" [attr.data-required]="p.required">{{ p.legend }}@if (p.required) {<span class="mf-Label__requiredIndicator" aria-hidden="true">*</span>}</legend>
      <div [class]="classes.content"><ng-content /></div>
      @if (showError()) {
        <div [id]="ids.error" [class]="'mf-ErrorMessage ' + classes.error" data-size="sm">
          <svg mfIconGlyph="alertCircle" class="mf-Icon mf-ErrorMessage__icon" data-size="sm" aria-hidden="true"></svg>
          <span class="mf-ErrorMessage__message">{{ p.errorMessage }}</span>
        </div>
      }
      @if (p.description) {
        <div [id]="ids.description" [class]="'mf-HelperText ' + classes.description" data-size="sm">{{ p.description }}</div>
      }
    </fieldset>
  `,
  styleUrls: [
    '../generated/Fieldset.css',
    './Fieldset.css',
    '../generated/Label.css',
    '../generated/ErrorMessage.css',
    '../generated/HelperText.css',
    '../generated/Icon.css',
    './Icon.css',
  ],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Fieldset extends FieldsetContract {
  protected readonly ids = fieldIds('mf-fieldset');
  protected readonly showError = computed(() => {
    const p = this.contract().props;
    return p.invalid && !!p.errorMessage;
  });
  protected readonly describedBy = computed(() => {
    const p = this.contract().props;
    return [this.showError() && this.ids.error, p.description && this.ids.description].filter(Boolean).join(' ') || null;
  });
}
