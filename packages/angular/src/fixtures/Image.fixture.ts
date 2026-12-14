// @morphical-generated PRI-16 Image 0.1.0 inputs:4a6e3e1d577cca29 output:255a5b982faf27fe
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** A positioned area of a definite width (a card-sized box) the image sits in. */
@Component({
  selector: 'mf-image-fixture',
  template: `<div data-fixture="area" style="position: relative; inline-size: 320px"><ng-content /></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class ImageFixture {}
