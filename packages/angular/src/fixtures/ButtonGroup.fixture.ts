// @morphical-generated ACT-03 ButtonGroup 0.1.0 inputs:af54d8020c8def24 output:88baee528ccc5bb5
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MfPart } from '../runtime';

/** Three buttons in source order and a focusable element before the group. */
@Component({
  selector: 'mf-button-group-fixture',
  imports: [MfPart],
  template: `
    <ng-template mfPart="items">
      <button type="button" data-fixture="itemA">Back</button>
      <button type="button" data-fixture="itemB">Save draft</button>
      <button type="button" data-fixture="itemC">Publish</button>
    </ng-template>
    <button type="button" data-fixture="before">Before the group</button>
    <ng-content />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class ButtonGroupFixture {}
