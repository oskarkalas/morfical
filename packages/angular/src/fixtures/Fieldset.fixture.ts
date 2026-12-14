// @morphical-generated FRM-05 Fieldset 0.1.0 inputs:b419c4291799f61f output:9d4a350cf8dcf854
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MfPart } from '../runtime';

/** Two text fields, each in a label, and a focusable element before the fieldset. */
@Component({
  selector: 'mf-fieldset-fixture',
  imports: [MfPart],
  template: `
    <ng-template mfPart="fields">
      <label>Street <input type="text" data-fixture="fieldA" /></label>
      <label>City <input type="text" data-fixture="fieldB" /></label>
    </ng-template>
    <button type="button" data-fixture="before">Before the fieldset</button>
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class FieldsetFixture {}
