// @morphical-generated SEL-11 FilterChip 0.1.0 inputs:feb234d0e1272c1a output:856a4c49bc3bf4d1
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A chip and a focusable element after it. */
@Component({
  selector: 'mf-filter-chip-fixture',
  template: `
    <div style="display: flex; gap: 8px; align-items: center">
      <ng-content />
      <button type="button" data-fixture="after">After the chip</button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class FilterChipFixture {}
