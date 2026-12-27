'use client';

import { useEffect } from 'react';
import { X, Pill, Leaf, Layers } from 'lucide-react';

export const YAPI_ETIKETLERI = {
  med: 'Beşeri Tıbbi Ürünler',
  teg: 'Takviye Edici Gıdalar',
};

export const YAPI_KISA = {
  med: 'Beşeri',
  teg: 'TEG',
};

export const DONEM_SECENEKLERI = [
  { key: 'gunluk', label: 'Günlük' },
  { key: 'haftalik', label: 'Haftalık' },
  { key: 'aylik', label: 'Aylık' },
  { key: '3aylik', label: '3 aylık' },
  { key: 'yillik', label: 'Yıllık' },
];

export function ScopeBar({ yapi, onChange, izinliYapilar = ['med', 'teg'] }) {
  return (
    <div className="fadmin-scopebar">
      <div className="fadmin-seg" role="group" aria-label="Çalışma yapısı seçimi">
        {izinliYapilar.includes('med') && (
          <button
            type="button"
            className={`fadmin-seg-btn${yapi === 'med' ? ' fadmin-seg-btn--med-active' : ''}`}
            onClick={() => onChange('med')}
          >
            <Pill size={14} aria-hidden="true" />
            <span>Beşeri Tıbbi Ürünler</span>
          </button>
        )}
        {izinliYapilar.includes('teg') && (
          <button
            type="button"
            className={`fadmin-seg-btn${yapi === 'teg' ? ' fadmin-seg-btn--teg-active' : ''}`}
            onClick={() => onChange('teg')}
          >
            <Leaf size={14} aria-hidden="true" />
            <span>Takviye Edici Gıdalar</span>
          </button>
        )}
      </div>
      <div className="fadmin-scope-caption">
        <Layers size={14} aria-hidden="true" />
        <span>
          {yapi === 'med'
            ? 'Beşeri Tıbbi Ürünler · Resmi TİTCK KÜB, ATC ve PubMed klinik kanıt yapısı'
            : 'Takviye Edici Gıdalar · Etiket bileşeni, %BRD ve resmi sağlık beyanı yapısı'}
        </span>
      </div>
    </div>
  );
}

export function ScopeTag({ yapi }) {
  return (
    <span className={`fadmin-badge ${yapi === 'teg' ? 'fadmin-badge--teg' : 'fadmin-badge--med'}`}>
      {YAPI_KISA[yapi] || yapi}
    </span>
  );
}

export function AdminDrawer({
  open,
  onClose,
  eyebrow = 'FAST ADMIN',
  title,
  subtitle,
  children,
  footer,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function onKeyDown(e) {
      if (e.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fadmin-drawer-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <section className="fadmin-drawer" role="dialog" aria-modal="true" aria-label={title || 'Detay çekmecesi'}>
        <div className="fadmin-drawer-head">
          <div>
            <div className="fadmin-eyebrow">{eyebrow}</div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="fadmin-btn" onClick={onClose} aria-label="Kapat">
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <div className="fadmin-drawer-content">{children}</div>
        <div className="fadmin-drawer-footer">
          {footer || (
            <button type="button" className="fadmin-btn" onClick={onClose}>
              Kapat
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
