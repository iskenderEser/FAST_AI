'use client';

import { useState } from 'react';
import {
  Loader2,
  Check,
  AlertCircle,
  FileDown,
  Volume2,
  Square,
  BookOpen,
  ExternalLink,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Copy,
} from 'lucide-react';

const VOICE_OPTIONS = [
  { key: 'ela', label: "Elâ'dan Dinle", stopLabel: 'Durdur (Elâ)' },
  { key: 'efe', label: "Efe'den Dinle", stopLabel: 'Durdur (Efe)' },
];

function SpeechContent({ cprText, isActive, isLoading }) {
  if (cprText) {
    const paragraphs = cprText
      .split(/\r?\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    return (
      <div className={`fast-speech-surface${isLoading ? ' is-regenerating' : ''}`} aria-busy={Boolean(isLoading)}>
        {paragraphs.map((paragraph, idx) => (
          <p key={idx}>{paragraph}</p>
        ))}
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="fast-speech-surface fast-speech-surface--loading" role="status">
        <div className="fast-speech-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span className="fast-speech-hint">Konuşma metni hazırlanıyor...</span>
      </div>
    );
  }

  return (
    <div className="fast-speech-empty">
      {isActive
        ? 'Seçimleriniz hazır. Konuşma metnini oluşturmak için CPR Üret düğmesine basın.'
        : 'Üstteki seçimleri tamamladığınızda konuşma metni burada oluşturulur.'}
    </div>
  );
}

export function StyleCard({
  style,
  isActive,
  cprText,
  pubmedKanitlari = [],
  pubmedKanitDuzeyi = '',
  kanitEtiketModu = 'beseri',
  altLitState = null,
  onAlternatifLiteratur,
  onLiteraturSec,
  onCprBuCalismaylaYenile,
  isLoading,
  btnState,
  onConvert,
  onSave,
  isSaving,
  audioState = { status: 'idle', voice: null },
  onToggleAudio,
}) {
  const [copied, setCopied] = useState(false);

  const isAnyAudioLoading = audioState?.status === 'loading';
  const gosterilecekKanitlar = cprText && Array.isArray(pubmedKanitlari) ? pubmedKanitlari : [];
  const kanitBasligi = kanitEtiketModu === 'teg'
    ? (pubmedKanitDuzeyi === 'karsilastirmali'
        ? 'Karşılaştırmalı Bilimsel Kanıt (PubMed)'
        : 'Bilimsel Çalışma Kanıtı (PubMed)')
    : (pubmedKanitDuzeyi === 'karsilastirmali'
        ? 'Karşılaştırmalı Klinik Kanıt (PubMed)'
        : 'Bilimsel Klinik Kanıt (PubMed)');
  const bosKanitMesaji = kanitEtiketModu === 'teg'
    ? "PubMed'de bu kriterlere uygun bilimsel çalışma kaydı yer almıyor."
    : "PubMed'de bu kriterlere uygun klinik çalışma kaydı yer almıyor.";

  const altHistory = Array.isArray(altLitState?.history) ? altLitState.history : [];
  const altActiveIndex = altLitState?.activeIndex ?? 0;
  const altWrittenIndex = typeof altLitState?.writtenIndex === 'number' ? altLitState.writtenIndex : 0;
  const altCalismaDegisti = Boolean(
    onCprBuCalismaylaYenile &&
    altHistory.length > 0 &&
    altActiveIndex !== altWrittenIndex
  );
  const altKalanHak = Math.max(0, 2 - (altLitState?.requestsUsed ?? 0));
  const altButonGoster = Boolean(onAlternatifLiteratur && !altLitState?.exhausted && altKalanHak > 0);

  const handleCopy = async () => {
    if (!cprText) return;
    try {
      await navigator.clipboard.writeText(cprText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Pano erişimi engelliyse sessiz geç
    }
  };

  const renderBtnContent = () => {
    switch (btnState) {
      case 'loading':
        return (
          <>
            <Loader2 size={14} className="ui-spin" aria-hidden="true" />
            <span>Üretiliyor...</span>
          </>
        );
      case 'success':
        return (
          <>
            <Check size={14} aria-hidden="true" />
            <span>Üretildi</span>
          </>
        );
      case 'error':
        return (
          <>
            <AlertCircle size={14} aria-hidden="true" />
            <span>Hata</span>
          </>
        );
      default:
        return cprText ? (
          <>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Yeniden Üret</span>
          </>
        ) : (
          <span>CPR Üret</span>
        );
    }
  };

  const generateBtnClass =
    isActive && !cprText
      ? 'fast-btn fast-btn--primary'
      : 'fast-btn fast-btn--ghost';

  return (
    <div className="fast-cpr-card">
      <div className="fast-cpr-toolbar">
        <div className="fast-cpr-style-tabs">
          <span className="fast-cpr-style-badge is-active">
            <span>{style.title}</span>
            {style.badgeText && (
              <span className="fast-cpr-style-trait">· {style.badgeText}</span>
            )}
          </span>
        </div>

        <button
          type="button"
          className={generateBtnClass}
          onClick={onConvert}
          disabled={isLoading || !isActive}
        >
          {renderBtnContent()}
        </button>
      </div>

      <SpeechContent cprText={cprText} isActive={isActive} isLoading={isLoading} />

      {gosterilecekKanitlar.length > 0 ? (
        <div className="fast-pubmed-sheet">
          <div className="fast-pubmed-sheet__top">
            <span className="fast-pubmed-label">
              <BookOpen size={15} aria-hidden="true" />
              <span>{kanitBasligi}</span>
            </span>

            <div className="fast-pubmed-tools">
              {altHistory.length > 1 && (
                <span className="fast-stepper-pill">
                  <button
                    type="button"
                    onClick={() => onLiteraturSec?.(altActiveIndex - 1)}
                    disabled={altActiveIndex <= 0}
                    aria-label="Önceki çalışma"
                  >
                    <ChevronLeft size={13} aria-hidden="true" />
                  </button>
                  <span>
                    {altActiveIndex + 1}/{altHistory.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => onLiteraturSec?.(altActiveIndex + 1)}
                    disabled={altActiveIndex >= altHistory.length - 1}
                    aria-label="Sonraki çalışma"
                  >
                    <ChevronRight size={13} aria-hidden="true" />
                  </button>
                </span>
              )}

              {altButonGoster && (
                <button
                  type="button"
                  className="fast-mini-pill-btn"
                  onClick={onAlternatifLiteratur}
                  disabled={Boolean(altLitState?.loading)}
                >
                  {altLitState?.loading ? (
                    <Loader2 size={12} className="ui-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw size={12} aria-hidden="true" />
                  )}
                  <span>Farklı Çalışma ({altKalanHak})</span>
                </button>
              )}
            </div>
          </div>

          <div className="fast-pubmed-list">
            {gosterilecekKanitlar.map((kanit) => {
              const kunyeParcalari = [kanit.calisma_tipi, kanit.dergi, kanit.yil].filter(Boolean);
              const url = kanit.pubmed_url || `https://pubmed.ncbi.nlm.nih.gov/${kanit.pmid}/`;
              return (
                <div key={kanit.pmid} className="fast-pubmed-item">
                  <div className="fast-pubmed-title">{kanit.baslik}</div>
                  <div className="fast-pubmed-meta">
                    <span>{kunyeParcalari.join(' · ')}</span>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="fast-ext-link"
                    >
                      <span>PMID: {kanit.pmid}</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>

          {altCalismaDegisti && (
            <div className="fast-pubmed-rewrite">
              <span>CPR önceki çalışmayla yazıldı.</span>
              <button
                type="button"
                className="fast-mini-pill-btn"
                onClick={onCprBuCalismaylaYenile}
                disabled={Boolean(isLoading)}
              >
                {isLoading ? (
                  <Loader2 size={12} className="ui-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw size={12} aria-hidden="true" />
                )}
                <span>Bu Çalışmayla Yenile</span>
              </button>
            </div>
          )}

          {altLitState?.message && (
            <div className="fast-pubmed-note">{altLitState.message}</div>
          )}
        </div>
      ) : Boolean(cprText) && !isLoading ? (
        <div className="fast-pubmed-quiet-note" role="status">
          <BookOpen size={14} aria-hidden="true" />
          <span>{bosKanitMesaji}</span>
        </div>
      ) : null}

      {cprText && (
        <div className="fast-cpr-footer">
          <div className="fast-voice-group">
            {VOICE_OPTIONS.map(({ key, label, stopLabel }) => {
              const isThisVoiceLoading = audioState?.status === 'loading' && audioState?.voice === key;
              const isThisVoicePlaying = audioState?.status === 'playing' && audioState?.voice === key;

              return (
                <button
                  key={key}
                  type="button"
                  className={`fast-btn fast-btn--secondary${isThisVoicePlaying ? ' is-playing' : ''}`}
                  onClick={() => onToggleAudio?.(key)}
                  disabled={isAnyAudioLoading}
                >
                  {isThisVoiceLoading ? (
                    <>
                      <Loader2 size={15} className="ui-spin" aria-hidden="true" />
                      <span>Seslendiriliyor...</span>
                    </>
                  ) : isThisVoicePlaying ? (
                    <>
                      <Square size={14} aria-hidden="true" />
                      <span>{stopLabel}</span>
                    </>
                  ) : (
                    <>
                      <Volume2 size={16} aria-hidden="true" />
                      <span>{label}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <div className="fast-footer-right">
            <button type="button" className="fast-btn fast-btn--ghost" onClick={handleCopy}>
              <Copy size={15} aria-hidden="true" />
              <span>{copied ? 'Kopyalandı ✓' : 'Metni Kopyala'}</span>
            </button>
            <button
              type="button"
              className="fast-btn fast-btn--primary"
              onClick={onSave}
              disabled={isSaving}
            >
              {isSaving ? (
                <>
                  <Loader2 size={15} className="ui-spin" aria-hidden="true" />
                  <span>Kaydediliyor...</span>
                </>
              ) : (
                <>
                  <FileDown size={16} aria-hidden="true" />
                  <span>PDF Olarak Kaydet</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
