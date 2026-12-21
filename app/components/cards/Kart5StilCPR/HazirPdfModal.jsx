'use client';

import { FileText } from 'lucide-react';
import { Modal } from '../../ui/Modal';
import { Button } from '../../ui/Button';
import { STYLE_LABELS } from './constants';

export function HazirPdfModal({
  isOpen,
  styleId,
  pdfRecord,
  onAccept,
  onDecline,
}) {
  if (!isOpen || !pdfRecord) return null;

  const stilEtiketi = STYLE_LABELS[styleId] || pdfRecord.ogrenme_stili || styleId;
  const rakipOzeti = [pdfRecord.rakip_urun, pdfRecord.rakip_etken, pdfRecord.rakip_form]
    .filter(Boolean)
    .join(' — ');

  return (
    <Modal
      isOpen={isOpen}
      onClose={onDecline}
      title="Hazır Onaylı PDF Bulundu"
      size="small"
      closeOnOverlayClick={false}
    >
      <div className="hazir-pdf-modal">
        <p className="hazir-pdf-modal__question">
          Bu tercihiniz için hazır PDF var, incelemek ister misiniz?
        </p>

        <div className="hazir-pdf-modal__meta">
          <div><strong>Ürün:</strong> {pdfRecord.urun || '—'}</div>
          <div><strong>Öğrenme Stili:</strong> {stilEtiketi}</div>
          {rakipOzeti && <div><strong>Rakip Ürün:</strong> {rakipOzeti}</div>}
          <div><strong>Hasta Şikâyeti:</strong> {pdfRecord.hasta_sikayeti || pdfRecord.claim || '—'}</div>
        </div>

        <div className="admin-form__actions">
          <Button variant="ghost" size="small" onClick={onDecline}>
            Hayır (Yeni Üret)
          </Button>
          <Button variant="primary" size="small" onClick={onAccept}>
            <FileText size={14} aria-hidden="true" />
            <span>Evet (PDF&apos;i Aç)</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}
