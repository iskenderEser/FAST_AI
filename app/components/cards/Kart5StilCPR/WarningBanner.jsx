'use client';

import { AlertTriangle } from 'lucide-react';

export function WarningBanner({ message }) {
  if (!message) return null;

  return (
    <div className="warning-banner ui-inline-icon">
      <AlertTriangle size={15} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
