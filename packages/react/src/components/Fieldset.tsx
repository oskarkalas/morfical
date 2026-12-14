// @morphical-generated FRM-05 Fieldset 0.1.0 inputs:b419c4291799f61f output:41ff399f9a86ef44
import { useId, type Ref } from 'react';
import '../generated/Fieldset.css';
import './Fieldset.css';
import '../generated/Label.css';
import { fieldsetClasses, useFieldsetContract, type FieldsetProps } from '../generated/Fieldset.contract';
import { labelClasses, useLabelContract } from '../generated/Label.contract';
import { cx } from '../runtime';
import { ErrorMessage } from './ErrorMessage';
import { HelperText } from './HelperText';

/**
 * Named group of related fields (FRM-05): a native fieldset whose legend is its accessible name. The description is the
 * group error (only with invalid) and then the helper text. No invalid or required state on the group itself; the
 * legend shows the required indicator.
 */
export function Fieldset(
  props: FieldsetProps & {
    ref?: Ref<HTMLFieldSetElement>;
    /** A composing component (CheckboxGroup, RadioGroup) passes its classes, data attributes and role here (one root). */
    rootProps?: Record<string, unknown> & { className?: string };
  },
) {
  const { className: rootClassName, ...rootRest } = props.rootProps ?? {};
  const c = useFieldsetContract(props);
  const p = c.props;
  const label = useLabelContract({ children: null, required: p.required });
  const base = useId();
  const ids = { error: `${base}-error`, description: `${base}-description` };
  const showError = p.invalid && !!p.errorMessage;
  const describedBy = [showError && ids.error, p.description && ids.description].filter(Boolean).join(' ') || undefined;
  return (
    <fieldset
      ref={props.ref}
      aria-describedby={describedBy}
      className={cx(fieldsetClasses.root, rootClassName, props.className)}
      {...c.dataAttributes}
      {...rootRest}
    >
      <legend className={cx(labelClasses.root, fieldsetClasses.legend)} {...label.dataAttributes}>
        {p.legend}
        {p.required ? (
          <span className={labelClasses.requiredIndicator} aria-hidden="true">
            *
          </span>
        ) : null}
      </legend>
      <div className={fieldsetClasses.content}>{props.children}</div>
      {showError ? (
        <ErrorMessage id={ids.error} className={fieldsetClasses.error}>
          {p.errorMessage}
        </ErrorMessage>
      ) : null}
      {p.description ? (
        <HelperText id={ids.description} className={fieldsetClasses.description}>
          {p.description}
        </HelperText>
      ) : null}
    </fieldset>
  );
}
