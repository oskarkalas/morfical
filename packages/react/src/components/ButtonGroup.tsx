// @morphical-generated ACT-03 ButtonGroup 0.1.0 inputs:af54d8020c8def24 output:b8409536fd34c135
import type { Ref } from 'react';
import '../generated/ButtonGroup.css';
import { buttonGroupClasses, useButtonGroupContract, type ButtonGroupProps } from '../generated/ButtonGroup.contract';
import { cx } from '../runtime';

/**
 * Related Buttons in source order as one named group (ACT-03). A plain group: every button stays its own tab stop, the
 * group is no focus stop and adds no arrow-key navigation. No aria-orientation (not allowed on a group).
 */
export function ButtonGroup(props: ButtonGroupProps & { ref?: Ref<HTMLDivElement> }) {
  const c = useButtonGroupContract(props);
  return (
    <div ref={props.ref} role="group" aria-label={props.label} className={cx(buttonGroupClasses.root, props.className)} {...c.dataAttributes}>
      {props.children}
    </div>
  );
}
