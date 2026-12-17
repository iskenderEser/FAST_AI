'use client';

import { FormField } from './FormField';

export function ReadonlyField({
  label,
  labelVariant = 'default',
  value,
  placeholder = '—',
  className = '',
}) {
  return (
    <FormField label={label} labelVariant={labelVariant} className={className}>
      <div className="ui-readonly">{value || placeholder}</div>
    </FormField>
  );
}
