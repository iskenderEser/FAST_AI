'use client';

import { useEffect } from 'react';
import { Accordion } from '../../ui/Accordion'; // import { Accordion } from '@/components/ui/Accordion';
import { StyleCard } from './StyleCard';
import { FeedbackModal } from './FeedbackModal';
import { HazirPdfModal } from './HazirPdfModal';
import { WarningBanner } from './WarningBanner';
import { useStyleCPR } from './hooks/useStyleCPR'; // import { useStyleCPR } from '@/components/cards/Kart5StilCPR/hooks/useStyleCPR';

function autoResize(textareaRefs, styleId) {
  const el = textareaRefs.current[styleId];
  if (el) {
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }
}

export default function Kart5StilCPR() {
  const {
    loading,
    btnState,
    audioState,
    savingStyle,
    modal,
    hazirPdfModal,
    seciliNedenler,
    modalLoading,
    cprTexts,
    cprMetaByStyle,
    altLitByStyle,
    kartAcik,
    visibleStyles,
    textareaRefs,
    setCprTexts,
    handleConvert,
    handleHazirPdfEvet,
    handleHazirPdfHayir,
    handleToggleAudio,
    handleSaveAndDownload,
    handleAlternatifLiteratur,
    handleLiteraturSec,
    handleCprBuCalismaylaYenile,
    toggleNeden,
    handleModalGonder,
    closeModal,
  } = useStyleCPR();

  useEffect(() => {
    visibleStyles.forEach((style) => {
      autoResize(textareaRefs, style.id);
    });
  }, [cprTexts, visibleStyles, textareaRefs]);

  const handleTextChange = (styleId, value) => {
    setCprTexts(prev => ({ ...prev, [styleId]: value }));
    autoResize(textareaRefs, styleId);
  };

  const isSaving = (styleId) => savingStyle === styleId;

  return (
    <Accordion
      title="Stil Bazlı CPR"
      subtitle="(öğrenme stiline uygun)"
      defaultOpen={true}
      counterBadge={`${visibleStyles.length} stil`}
    >
      <div className="kart5-container">
        {!kartAcik && <WarningBanner message="Önce ürün, hasta şikayeti ve öğrenme stili seçiniz." />}
        
        <div className="style-grid">
          {visibleStyles.map(style => (
            <StyleCard
              key={style.id}
              style={style}
              isActive={kartAcik}
              cprText={cprTexts[style.id] || ''}
              pubmedKanitlari={cprMetaByStyle?.[style.id]?.pubmed_kanitlari || []}
              pubmedKanitDuzeyi={cprMetaByStyle?.[style.id]?.pubmed_kanit_duzeyi || ''}
              altLitState={altLitByStyle?.[style.id] || null}
              onAlternatifLiteratur={() => handleAlternatifLiteratur(style.id)}
              onLiteraturSec={(idx) => handleLiteraturSec(style.id, idx)}
              onCprBuCalismaylaYenile={() => handleCprBuCalismaylaYenile(style.id)}
              isLoading={loading[style.id]}
              btnState={btnState[style.id]}
              onConvert={() => handleConvert(style.id)}
              onTextChange={(e) => handleTextChange(style.id, e.target.value)}
              onSave={() => handleSaveAndDownload(style.id)}
              isSaving={isSaving(style.id)}
              audioState={audioState[style.id]}
              onToggleAudio={(voiceKey) => handleToggleAudio(style.id, voiceKey)}
              textareaRef={el => textareaRefs.current[style.id] = el}
            />
          ))}
        </div>
      </div>

      <FeedbackModal
        isOpen={modal.open}
        styleId={modal.styleId}
        onClose={closeModal}
        onSend={handleModalGonder}
        selectedReasons={seciliNedenler}
        onToggleReason={toggleNeden}
        isLoading={modalLoading}
      />

      <HazirPdfModal
        isOpen={hazirPdfModal.open}
        styleId={hazirPdfModal.styleId}
        pdfRecord={hazirPdfModal.pdfRecord}
        onAccept={handleHazirPdfEvet}
        onDecline={handleHazirPdfHayir}
      />
    </Accordion>
  );
}