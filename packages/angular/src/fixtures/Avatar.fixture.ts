// @morphical-generated DAT-01 Avatar 0.1.0 inputs:6e52437eb682a15d output:44b43b43f4ecf36c
import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The area around the avatar. */
@Component({
  selector: 'mf-avatar-fixture',
  template: `<div data-fixture="area" style="position: relative"><ng-content /></div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export default class AvatarFixture {}
