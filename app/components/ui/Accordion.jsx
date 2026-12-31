'use client';
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

export function Accordion({
  children,
  title,
  subtitle,
  stepLabel,
  icon: Icon,
  badgeTone = 'green',
  counter,
  counterBadge,
  defaultOpen = false,
  open,
  variant = 'default',
  onToggle,
}) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);

  const isControlled = open !== undefined;
  const isOpen = isControlled ? open : internalOpen;

  const handleToggle = () => {
    const next = !isOpen;
    if (!isControlled) {
      setInternalOpen(next);
    }
    onToggle?.(next);
  };

  if (variant === 'step') {
    return (
      <article className={`fast-step-card${isOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="fast-step-head"
          onClick={handleToggle}
          aria-expanded={isOpen}
        >
          <div className="fast-step-head__left">
            {Icon && (
              <span className="fast-step-icon" aria-hidden="true">
                <Icon size={19} strokeWidth={1.8} />
              </span>
            )}
            <div className="fast-step-title-wrap">
              {stepLabel && <div className="fast-step-eyebrow">{stepLabel}</div>}
              <div className="fast-step-title-row">
                <h2 className="fast-step-title">{title}</h2>
              </div>
              {subtitle && <p className="fast-step-subtitle">{subtitle}</p>}
            </div>
          </div>
          <div className="fast-step-head__right">
            {counterBadge && (
              <span className={`fast-status-pill fast-status-pill--${badgeTone}`}>
                {counterBadge}
              </span>
            )}
            <ChevronDown size={18} className="fast-head-chevron" aria-hidden="true" />
          </div>
        </button>
        {isOpen && <div className="fast-step-body">{children}</div>}
      </article>
    );
  }

  return (
    <details className={`shared-accordion shared-accordion--${variant}`} open={isOpen}>
      <summary
        onClick={(e) => { e.preventDefault(); handleToggle(); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            handleToggle();
          }
        }}
        aria-expanded={isOpen}
      >
        <div className="shared-accordion-header">
          <div className="shared-accordion-title">
            <span className="shared-accordion-arrow">{isOpen ? '▼' : '▶'}</span>
            <b>{title}</b>
            {subtitle && <span className="shared-accordion-subtitle">{subtitle}</span>}
          </div>
          {counter !== undefined && <span className="shared-accordion-counter">{counter}</span>}
          {counterBadge && <span className="shared-accordion-badge">{counterBadge}</span>}
        </div>
      </summary>
      {isOpen && <div className="shared-accordion-body">{children}</div>}
    </details>
  );
}