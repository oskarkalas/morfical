// @morphical-generated PRI-08 AspectRatio 0.1.0 inputs:ecc21ebba1640765 output:ba2f09404a7bf383
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MfPart } from '../runtime';

/**
 * A positioned, card-sized area with the AspectRatio in it; the content is a plain block without its own size.
 */
@Component({
  selector: 'mf-aspect-ratio-fixture',
  imports: [MfPart],
  template: `
    <ng-template mfPart="content"><div data-fixture="content" style="background: currentColor"></div></ng-template>
    <div data-fixture="area" style="position: relative; inline-size: 320px"><ng-content /></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class AspectRatioFixture {}
