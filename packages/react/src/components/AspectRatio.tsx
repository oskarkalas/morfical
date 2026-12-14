// @morphical-generated PRI-08 AspectRatio 0.1.0 inputs:ecc21ebba1640765 output:a45759133656dc3a
import type { CSSProperties, Ref } from 'react';
import '../generated/AspectRatio.css';
import './AspectRatio.css';
import { aspectRatioClasses, useAspectRatioContract, type AspectRatioProps } from '../generated/AspectRatio.contract';
import { cx } from '../runtime';

/** A box whose height is its width divided by ratio (PRI-08). CSS aspect-ratio from a custom property; no role, name or focus stop. */
export function AspectRatio(props: AspectRatioProps & { ref?: Ref<HTMLDivElement> }) {
  const c = useAspectRatioContract(props);
  const ratio = c.props.ratio > 0 ? c.props.ratio : 1;
  return (
    <div ref={props.ref} className={cx(aspectRatioClasses.root, props.className)} {...c.dataAttributes} style={{ '--mf-aspect-ratio': ratio } as CSSProperties}>
      {props.children}
    </div>
  );
}
