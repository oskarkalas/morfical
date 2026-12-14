// @morphical-generated PRI-16 Image 0.1.0 inputs:4a6e3e1d577cca29 output:d16c17749235b3d6
import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, effect, signal } from '@angular/core';
import { ImageContract, imageSelector, injectImageAdapters } from '../generated/Image.contract';
import { MfAttrs, MfOutlet } from '../runtime';

/**
 * Image (PRI-16): one image named by alt in every state (aria-hidden with an empty alt). The state (loading, loaded,
 * failed) is measured from the load and error events of the inner img; without src the image is failed at once, shows the
 * fallback and fires no error. The project's imageSource adapter (D13) turns src into the loaded address; without it src is
 * used unchanged. Never a focus stop.
 */
@Component({
  selector: imageSelector,
  imports: [MfAttrs, MfOutlet],
  template: `
    @let p = contract().props;
    <span
      [class]="contract().rootClass"
      [mfAttrs]="contract().rootAttributes"
      role="img"
      [attr.aria-label]="p.alt === '' ? null : p.alt"
      [attr.aria-hidden]="p.alt === '' ? 'true' : null"
      [style.--mf-image-ratio]="p.ratio"
      [style.--mf-image-fit]="p.fit"
    >
      @if (pictureState() !== 'failed') {
        <img
          [class]="classes.picture"
          alt=""
          [attr.loading]="p.lazy ? 'lazy' : 'eager'"
          [attr.src]="source()"
          (load)="onLoaded(p.src)"
          (error)="onFailed(p.src)"
        />
      } @else {
        <span [class]="classes.fallback"><ng-container [mfOutlet]="fallbackContent()" /><ng-content select="[mfFallback]" /></span>
      }
    </span>
  `,
  styleUrls: ['../generated/Image.css', './Image.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class Image extends ImageContract {
  private readonly adapters = injectImageAdapters();
  /** The address the img loads: src through the imageSource adapter, or src unchanged. */
  protected readonly source = computed(() => {
    const src = this.src();
    return src && this.adapters.imageSource ? this.adapters.imageSource({ src }) : src;
  });
  /** The outcome of the load for one src; a new src starts loading again. */
  private readonly result = signal<{ src: string; kind: 'loaded' | 'failed' } | null>(null);

  protected readonly pictureState = computed<'loading' | 'loaded' | 'failed'>(() => {
    const src = this.src();
    if (!src) return 'failed';
    const r = this.result();
    return r && r.src === src ? r.kind : 'loading';
  });

  constructor() {
    super();
    effect(() => this.interaction.set({ [this.pictureState()]: true }));
  }

  protected onLoaded(src: string | null | undefined) {
    if (!src || this.result()?.src === src) return;
    this.result.set({ src, kind: 'loaded' });
    this.load.emit();
  }

  protected onFailed(src: string | null | undefined) {
    if (!src || this.result()?.src === src) return;
    this.result.set({ src, kind: 'failed' });
    this.error.emit();
  }
}
