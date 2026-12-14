// @morphical-generated FRM-08 TextArea 0.1.0 inputs:4537eff6fb4290c2 output:dbd127b67d194571
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The field 320 px wide and a button after it. */
@Component({
  selector: 'mf-text-area-fixture',
  template: `
    <div style="display: flex; flex-direction: column; gap: 16px; inline-size: 320px">
      <ng-content />
      <button type="button" data-fixture="after">After the field</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class TextAreaFixture {}
