// @morphical-generated PRI-08 AspectRatio 0.1.0 inputs:ecc21ebba1640765 output:d94bd2d00ba11421
import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { AspectRatioContract, aspectRatioSelector } from '../generated/AspectRatio.contract';
import { MfAttrs } from '../runtime';

/**
 * Box with a height from the ratio (PRI-08): native aspect-ratio from the custom property --mf-aspect-ratio on the root,
 * the content is absolutely positioned over the box. No role, name or focus stop.
 */
@Component({
  selector: aspectRatioSelector,
  imports: [MfAttrs],
  template: `<div [class]="contract().rootClass" [mfAttrs]="contract().rootAttributes" [style.--mf-aspect-ratio]="contract().props.ratio"><ng-content /></div>`,
  styleUrls: ['../generated/AspectRatio.css', './AspectRatio.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class AspectRatio extends AspectRatioContract {}
