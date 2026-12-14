// @morphical-generated SEL-04 Switch 0.1.0 inputs:23d63710f995a803 output:43b679f3d25e3cff
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A switch and a focusable element after it. */
@Component({
  selector: 'mf-switch-fixture',
  template: `
    <div style="display: flex; gap: 8px; align-items: center">
      <ng-content />
      <button type="button" data-fixture="after">After the switch</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class SwitchFixture {}
