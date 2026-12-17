'use client';

export function FormField({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  labelVariant = 'default',
  className = '',
  children,
}) {
  const labelClass = [
    'ui-field__label',
    labelVariant === 'subtle' ? 'ui-field__label--subtle' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`ui-field ${className}`.trim()}>
      {label && (
        <label htmlFor={htmlFor} className={labelClass}>
          {label}
          {required && (
            <span className="ui-field__required" aria-hidden="true">
              {' '}*
            </span>
          )}
        </label>
      )}
      {children}
      {hint && !error && <div className="ui-field__hint">{hint}</div>}
      {error && <div className="ui-field__error">{error}</div>}
    </div>
  );
}
