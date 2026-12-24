'use client';

import { Flame, Eye, Compass, Wrench, Loader2, Check, AlertCircle, FileDown, Volume2, Square, BookOpen, ExternalLink, Info } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Pill } from '../../ui/Pill';
import { Card, CardHeader, CardTitle, CardContent, CardActions } from '../../ui/Card';

const STYLE_ICONS = {
  activist: Flame,
  reflector: Eye,
  theorist: Compass,
  pragmatist: Wrench,
};

const VOICE_OPTIONS = [
  { key: 'ela', label: "Elâ'dan Dinle", stopLabel: 'Durdur (Elâ)' },
  { key: 'efe', label: "Efe'den Dinle", stopLabel: 'Durdur (Efe)' },
];

export function StyleCard({
  style,
  isActive,
  cprText,
  pubmedKanitlari = [],
  pubmedKanitDuzeyi = '',
  isLoading,
  btnState,
  onConvert,
  onTextChange,
  onSave,
  isSaving,
  audioState = { status: 'idle', voice: null },
  onToggleAudio,
  textareaRef
}) {
  const BadgeIcon = STYLE_ICONS[style.id] || Flame;
  const isAnyAudioLoading = audioState?.status === 'loading';
  const gosterilecekKanitlar = cprText && Array.isArray(pubmedKanitlari) ? pubmedKanitlari : [];
  const pubmedKanitYokGoster = Boolean(cprText && pubmedKanitDuzeyi === 'yok' && gosterilecekKanitlar.length === 0);
  const kanitBasligi = pubmedKanitDuzeyi === 'karsilastirmali'
    ? 'Karşılaştırmalı Klinik Kanıt (PubMed)'
    : 'Bilimsel Klinik Kanıt (PubMed)';

  const renderBtnContent = () => {
    switch (btnState) {
      case 'loading':
        return (
          <>
            <Loader2 size={13} className="ui-spin" aria-hidden="true" />
            <span>Üretiliyor...</span>
          </>
        );
      case 'success':
        return (
          <>
            <Check size={13} aria-hidden="true" />
            <span>Üretildi</span>
          </>
        );
      case 'error':
        return (
          <>
            <AlertCircle size={13} aria-hidden="true" />
            <span>Hata</span>
          </>
        );
      default:
        return 'CPR Üret';
    }
  };

  const getBtnVariant = () => {
    switch (btnState) {
      case 'success': return 'primary';
      case 'error':   return 'secondary';
      default:        return 'ghost';
    }
  };

  return (
    <Card variant="default" hoverable={true} className="style-card">
      <CardHeader>
        <div className="style-card-header">
          <div>
            <CardTitle>{style.title}</CardTitle>
            <Pill variant="learning">
              <BadgeIcon size={12} aria-hidden="true" />
              <span>{style.badgeText}</span>
            </Pill>
          </div>
          <Button
            variant={getBtnVariant()}
            size="small"
            onClick={onConvert}
            disabled={isLoading || !isActive}
          >
            {renderBtnContent()}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="textarea-wrapper">
          <textarea
            ref={textareaRef}
            className="styled-cpr-area styled-cpr-area--full"
            value={cprText}
            readOnly
            onCut={(e) => e.preventDefault()}
            placeholder="CPR Üret butonuna basın."
          />
        </div>
        {gosterilecekKanitlar.length > 0 && (
          <div className="pubmed-ref-box">
            <div className="pubmed-ref-box__header">
              <BookOpen size={13} aria-hidden="true" />
              <span>{kanitBasligi}</span>
            </div>
            <div className="pubmed-ref-box__list">
              {gosterilecekKanitlar.map((kanit) => {
                const kunyeParcalari = [kanit.calisma_tipi, kanit.dergi, kanit.yil].filter(Boolean);
                const url = kanit.pubmed_url || `https://pubmed.ncbi.nlm.nih.gov/${kanit.pmid}/`;
                return (
                  <div key={kanit.pmid} className="pubmed-ref-item">
                    <div className="pubmed-ref-item__title">{kanit.baslik}</div>
                    <div className="pubmed-ref-item__footer">
                      <span className="pubmed-ref-item__meta">{kunyeParcalari.join(' · ')}</span>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="pubmed-ref-item__link"
                      >
                        <span>PMID: {kanit.pmid}</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        {pubmedKanitYokGoster && (
          <div className="pubmed-empty-sign" role="status">
            <span className="pubmed-empty-sign__badge">PubMed</span>
            <Info size={13} className="pubmed-empty-sign__icon" aria-hidden="true" />
            <span className="pubmed-empty-sign__text">
              Bu eşleşme için uygun klinik çalışma kanıtı bulunamadı · KÜB verileri kullanıldı
            </span>
          </div>
        )}
      </CardContent>
      {cprText && (
        <CardActions>
          {VOICE_OPTIONS.map(({ key, label, stopLabel }) => {
            const isThisVoiceLoading = audioState?.status === 'loading' && audioState?.voice === key;
            const isThisVoicePlaying = audioState?.status === 'playing' && audioState?.voice === key;

            return (
              <Button
                key={key}
                variant={isThisVoicePlaying ? 'secondary' : 'ghost'}
                size="small"
                onClick={() => onToggleAudio?.(key)}
                disabled={isAnyAudioLoading}
              >
                {isThisVoiceLoading ? (
                  <>
                    <Loader2 size={13} className="ui-spin" aria-hidden="true" />
                    <span>Seslendiriliyor...</span>
                  </>
                ) : isThisVoicePlaying ? (
                  <>
                    <Square size={12} aria-hidden="true" />
                    <span>{stopLabel}</span>
                  </>
                ) : (
                  <>
                    <Volume2 size={14} aria-hidden="true" />
                    <span>{label}</span>
                  </>
                )}
              </Button>
            );
          })}
          <Button variant="primary" size="small" onClick={onSave} disabled={isSaving}>
            {isSaving ? (
              <>
                <Loader2 size={13} className="ui-spin" aria-hidden="true" />
                <span>Kaydediliyor...</span>
              </>
            ) : (
              <>
                <FileDown size={14} aria-hidden="true" />
                <span>PDF Olarak Kaydet</span>
              </>
            )}
          </Button>
        </CardActions>
      )}
    </Card>
  );
}
