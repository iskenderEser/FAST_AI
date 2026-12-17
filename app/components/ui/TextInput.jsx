'use client';

import { FormField } from './FormField';

export function TextInput({
  id,
  label,
  labelVariant = 'default',
  required = false,
  hint,
  error,
  value = '',
  onChange,
  placeholder,
  type = 'text',
  disabled = false,
  className = '',
  inputClassName = '',
  ...props
}) {
  const controlClass = [
    'ui-control',
    'ui-input',
    error ? 'ui-control--error' : '',
    inputClassName,
  ]
    .filter(Boolean)
    .join(' ');

  const inputEl = (
    <input
      id={id}
      type={type}
      className={controlClass}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      {...props}
    />
  );

  if (!label && !hint && !error) {
    return inputEl;
  }

  return (
    <FormField
      label={label}
      htmlFor={id}
      labelVariant={labelVariant}
      required={required}
      hint={hint}
      error={error}
      className={className}
    >
      {inputEl}
    </FormField>
  );
}

export function TextArea({
  id,
  label,
  labelVariant = 'default',
  required = false,
  hint,
  error,
  value = '',
  onChange,
  placeholder,
  rows = 3,
  disabled = false,
  className = '',
  inputClassName = '',
  ...props
}) {
  const controlClass = [
    'ui-control',
    'ui-textarea',
    error ? 'ui-control--error' : '',
    inputClassName,
  ]
    .filter(Boolean)
    .join(' ');

  const textareaEl = (
    <textarea
      id={id}
      rows={rows}
      className={controlClass}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      disabled={disabled}
      {...props}
    />
  );

  if (!label && !hint && !error) {
    return textareaEl;
  }

  return (
    <FormField
      label={label}
      htmlFor={id}
      labelVariant={labelVariant}
      required={required}
      hint={hint}
      error={error}
      className={className}
    >
      {textareaEl}
    </FormField>
  );
}
