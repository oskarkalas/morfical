// @morphical-generated ACT-04 ToggleButton 0.1.0 inputs:0b24d6c94b138cd4 output:b52aeff4ca9dfc13
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A toggle button and a focusable element after it. */
@Component({
  selector: 'mf-toggle-button-fixture',
  template: `
    <div style="display: flex; gap: 8px; align-items: center">
      <ng-content />
      <button type="button" data-fixture="after">After the button</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class ToggleButtonFixture {}
