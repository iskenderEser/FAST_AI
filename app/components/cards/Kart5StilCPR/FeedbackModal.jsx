'use client';

import { Sparkles, Check } from 'lucide-react';
import { Button } from '../../ui/Button';
import { NEDENLER, STYLE_LABELS } from './constants';

const SISTEM_NEDENLERI = NEDENLER.filter(n => n.group === 'sistem');
const KULLANICI_NEDENLERI = NEDENLER.filter(n => n.group === 'kullanici');

export function FeedbackModal({
  isOpen,
  onClose,
  onSend,
  selectedReasons,
  onToggleReason,
  isLoading,
  styleId = null,
}) {
  if (!isOpen) return null;

  const maxSelections = 3;
  const styleLabel = styleId ? STYLE_LABELS[styleId] || styleId : null;

  const renderOption = (n) => {
    const isSelected = selectedReasons.includes(n.key);
    const isDisabled = !isSelected && selectedReasons.length >= maxSelections;

    return (
      <button
        key={n.key}
        type="button"
        disabled={isDisabled}
        aria-pressed={isSelected}
        className={`feedback-option${isSelected ? ' feedback-option--selected' : ''}${isDisabled ? ' feedback-option--disabled' : ''}`}
        onClick={() => !isDisabled && onToggleReason(n.key)}
      >
        <span className={`feedback-checkbox${isSelected ? ' feedback-checkbox--selected' : ''}`} aria-hidden="true">
          {isSelected && <Check size={11} strokeWidth={3} />}
        </span>
        <span className="feedback-option-label">{n.label}</span>
      </button>
    );
  };

  return (
    <div className="feedback-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="feedback-modal-title">
      <div className="feedback-modal">
        <div className="feedback-modal-header">
          <div className="feedback-modal-eyebrow-row">
            <span className="feedback-modal-eyebrow">
              <Sparkles size={12} aria-hidden="true" />
              <span>FAST AI Kalite Geri Bildirimi</span>
            </span>
            {styleLabel && (
              <span className={`style-badge style-badge--${styleId} feedback-modal-style-pill`}>
                {styleLabel}
              </span>
            )}
          </div>
          <h3 id="feedback-modal-title" className="feedback-modal-title">
            CPR arşivlememe nedenlerini paylaşır mısınız?
          </h3>
          <p className="feedback-modal-subtitle">
            Yanıtınız FAST AI üretim kalitesini geliştirmek için kullanılır. Size uygun 1–3 nedeni işaretleyebilirsiniz.
          </p>
        </div>

        <div className="feedback-modal-body">
          <div className="feedback-section">
            <div className="feedback-section-header">
              <span className="feedback-section-dot feedback-section-dot--sistem" aria-hidden="true" />
              <span className="feedback-section-title">CPR İçeriği ve AI Kalitesi</span>
            </div>
            <div className="feedback-options-list">
              {SISTEM_NEDENLERI.map(renderOption)}
            </div>
          </div>

          <div className="feedback-section">
            <div className="feedback-section-header">
              <span className="feedback-section-dot feedback-section-dot--kullanici" aria-hidden="true" />
              <span className="feedback-section-title">Seçim / Giriş Değişikliği</span>
            </div>
            <div className="feedback-options-grid">
              {KULLANICI_NEDENLERI.map(renderOption)}
            </div>
          </div>
        </div>

        <div className="feedback-modal-footer">
          <span className={`feedback-selection-counter${selectedReasons.length > 0 ? ' feedback-selection-counter--active' : ''}`}>
            {selectedReasons.length} / {maxSelections} seçildi
          </span>
          <div className="feedback-actions">
            <Button variant="ghost" size="small" onClick={onClose} disabled={isLoading}>
              Atla
            </Button>
            <Button
              variant="primary"
              size="small"
              onClick={onSend}
              disabled={selectedReasons.length === 0 || isLoading}
            >
              {isLoading ? 'Gönderiliyor...' : 'Gönder ve devam et'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
