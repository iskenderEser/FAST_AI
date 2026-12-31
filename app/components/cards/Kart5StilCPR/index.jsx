'use client';

import { Mic } from 'lucide-react';
import { Accordion } from '../../ui/Accordion';
import { StyleCard } from './StyleCard';
import { FeedbackModal } from './FeedbackModal';
import { HazirPdfModal } from './HazirPdfModal';
import { WarningBanner } from './WarningBanner';
import { useStyleCPR } from './hooks/useStyleCPR';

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

  const isSaving = (styleId) => savingStyle === styleId;

  return (
    <Accordion
      variant="step"
      stepLabel="Adım 04"
      icon={Mic}
      badgeTone="blue"
      title="Stil Bazlı CPR"
      subtitle="Farklı öğrenme stillerine göre CPR'larınızı oluşturabilirsiniz."
      defaultOpen={true}
      counterBadge={`${visibleStyles.length} stil`}
    >
      <section className="fast-card-section">
        {!kartAcik && <WarningBanner message="Önce ürün, hasta şikâyeti ve öğrenme stili seçiniz." />}

        <div className="fast-cpr-stack">
          {visibleStyles.map((style) => (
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
              onSave={() => handleSaveAndDownload(style.id)}
              isSaving={isSaving(style.id)}
              audioState={audioState[style.id]}
              onToggleAudio={(voiceKey) => handleToggleAudio(style.id, voiceKey)}
            />
          ))}
        </div>
      </section>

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
