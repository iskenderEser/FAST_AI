'use client';

import { useState, useEffect, useCallback, useRef, memo } from 'react';
import {
  Archive,
  Calendar,
  Pill,
  Download,
  Loader2,
  AlertTriangle,
  FileText,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Modal } from './ui/Modal';
import { Button } from './ui/Button';
import { Card, CardHeader, CardTitle, CardContent, CardActions } from './ui/Card';
import { useToast } from './ui/Toast';
import { buildDocDefinition, sanitizeFilename, downloadPDF } from '../utils/pdfUtils';

// ============================================
// HELPER FUNCTIONS
// ============================================

function truncateText(text, maxLength = 150) {
  if (!text) return 'Claim girilmemiş';
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

function formatDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('tr-TR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  });
}

// ============================================
// REUSABLE STATE CONTAINER COMPONENT
// ============================================

function StateContainer({
  icon,
  title,
  description,
  variant = 'default',
  onRetry
}) {
  const renderIcon = () => {
    if (variant === 'error') return <AlertTriangle size={40} aria-hidden="true" />;
    if (variant === 'empty') return <FileText size={40} aria-hidden="true" />;
    return icon || <Archive size={40} aria-hidden="true" />;
  };

  const getTitle = () => {
    if (variant === 'loading') return 'Yükleniyor...';
    if (variant === 'error') return 'Bir Hata Oluştu';
    if (variant === 'empty') return 'Arşiv Boş';
    return title;
  };

  const getDescription = () => {
    if (variant === 'loading') return 'Arşiv listesi hazırlanıyor';
    if (variant === 'error') return description || 'Liste yüklenirken bir sorun oluştu';
    if (variant === 'empty') return 'Henüz arşivlenmiş CPR bulunmuyor';
    return description;
  };

  return (
    <Card variant="default" hoverable={false}>
      <CardContent>
        <div className="state-container">
          {variant === 'loading' ? (
            <div className="loading-spinner" />
          ) : (
            <div className="state-icon">{renderIcon()}</div>
          )}
          <div className={`state-title ${variant === 'error' ? 'error-state-title' : ''}`}>
            {getTitle()}
          </div>
          <div className="state-description">{getDescription()}</div>
          {variant === 'error' && onRetry && (
            <Button variant="primary" size="small" onClick={onRetry} className="mt-3">
              Tekrar Dene
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ============================================
// PDF CARD COMPONENT (Memoized)
// ============================================

const PDFCard = memo(function PDFCard({ pdf, onDeleteRequest, onDownload, isDownloading }) {
  return (
    <Card variant="pdf" hoverable={true} className="relative">
      <button
        type="button"
        className="pdf-card-delete"
        onClick={() => onDeleteRequest(pdf.id)}
        title="Sil"
        aria-label="Kaydı sil"
      >
        <X size={15} aria-hidden="true" />
      </button>
      <CardHeader>
        <div>
          <CardTitle className="ui-inline-icon">
            <Calendar size={14} aria-hidden="true" />
            <span>{formatDate(pdf.created_at)}</span>
          </CardTitle>
          <div className="pdf-card-product ui-inline-icon">
            <Pill size={13} aria-hidden="true" />
            <span>{pdf.urun || 'Ürün belirtilmemiş'}</span>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="pdf-card-meta">
          <div className="pdf-card-meta-item">
            <span className="pdf-card-meta-label">Öğrenme Stili:</span>
            <span>{pdf.ogrenme_stili || '—'}</span>
          </div>
        </div>
        <div className="pdf-card-preview">
          <div className="pdf-card-preview-label">Claim Önizleme</div>
          <div className="pdf-card-preview-text">
            {truncateText(pdf.claim, 150)}
          </div>
        </div>
      </CardContent>
      <CardActions>
        <Button
          variant="primary"
          size="small"
          onClick={() => onDownload(pdf)}
          disabled={isDownloading}
        >
          {isDownloading ? (
            <>
              <Loader2 size={13} className="ui-spin" aria-hidden="true" />
              <span>Hazırlanıyor...</span>
            </>
          ) : (
            <>
              <Download size={14} aria-hidden="true" />
              <span>PDF İndir</span>
            </>
          )}
        </Button>
      </CardActions>
    </Card>
  );
});

PDFCard.displayName = 'PDFCard';

// ============================================
// MAIN PDF STOCK COMPONENT
// ============================================

export default function PDFStock() {
  const { currentUser } = useAuth();
  const { toast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [arsivList, setArsivList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [isDataLoaded, setIsDataLoaded] = useState(false);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef(null);

  const arsivCount = arsivList.length;

  const loadPDFList = useCallback(async (force = false) => {
    if (!currentUser?.kullanici_id) return;
    if (isDataLoaded && !force) return;

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const currentRequestId = ++requestIdRef.current;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `/fast/api/pdf/list?kullanici_id=${currentUser.kullanici_id}`,
        { signal: abortController.signal }
      );

      if (currentRequestId !== requestIdRef.current) return;

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Liste alınamadı');

      setArsivList(data.data || []);
      setIsDataLoaded(true);
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error('PDF listesi alınamadı:', err);
      if (currentRequestId === requestIdRef.current) {
        setError(err.message);
      }
    } finally {
      if (currentRequestId === requestIdRef.current) {
        setLoading(false);
        abortControllerRef.current = null;
      }
    }
  }, [currentUser, isDataLoaded]);

  const confirmDeletePDF = useCallback(async () => {
    const id = pendingDeleteId;
    setPendingDeleteId(null);
    if (!id || !currentUser?.kullanici_id) return;

    const currentList = [...arsivList];
    setArsivList(prev => prev.filter(item => item.id !== id));

    try {
      const res = await fetch(`/fast/api/pdf/delete?id=${id}&kullanici_id=${currentUser.kullanici_id}`, {
        method: 'DELETE'
      });
      if (!res.ok) throw new Error('Silme işlemi başarısız');
      toast.success('Kayıt arşivden silindi.');
    } catch (err) {
      console.error('PDF silinemedi:', err);
      setArsivList(currentList);
      toast.error(err.message || 'Kayıt silinemedi.');
    }
  }, [pendingDeleteId, currentUser, arsivList, toast]);

  const handleDownload = useCallback(async (pdf) => {
    setDownloadingId(pdf.id);
    try {
      const docDef = buildDocDefinition(pdf);
      const fileName = sanitizeFilename(`FAST_CPR_${pdf.urun || 'Rapor'}.pdf`);
      await downloadPDF(docDef, fileName);
    } catch (err) {
      console.error('PDF indirilemedi:', err);
      toast.error('PDF indirilemedi.');
    } finally {
      setDownloadingId(null);
    }
  }, [toast]);

  const openModal = useCallback(() => {
    setModalOpen(true);
    loadPDFList();
  }, [loadPDFList]);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setPendingDeleteId(null);
    setError(null);
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
  }, []);

  const retryLoad = useCallback(() => {
    setIsDataLoaded(false);
    loadPDFList(true);
  }, [loadPDFList]);

  useEffect(() => {
    if (!modalOpen) {
      setIsDataLoaded(false);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    }
  }, [modalOpen]);

  return (
    <>
      <div className="pdf-button-container">
        <button
          type="button"
          className="fast-utility-btn pdf-stock-badge"
          onClick={openModal}
        >
          <Archive size={16} aria-hidden="true" />
          <span>CPR Arşivi</span>
          {arsivCount > 0 && (
            <span className="fast-utility-count">{arsivCount}</span>
          )}
        </button>
      </div>

      <Modal
        isOpen={modalOpen}
        onClose={closeModal}
        title={
          <span className="ui-inline-icon">
            <Archive size={18} aria-hidden="true" />
            <span>CPR Arşivi</span>
          </span>
        }
        size="large"
      >
        <div className="modal-content-wrapper">
          {loading ? (
            <StateContainer variant="loading" />
          ) : error ? (
            <StateContainer variant="error" description={error} onRetry={retryLoad} />
          ) : arsivList.length === 0 ? (
            <StateContainer variant="empty" />
          ) : (
            arsivList.map(pdf => (
              <PDFCard
                key={pdf.id}
                pdf={pdf}
                onDeleteRequest={setPendingDeleteId}
                onDownload={handleDownload}
                isDownloading={downloadingId === pdf.id}
              />
            ))
          )}
        </div>
      </Modal>

      <Modal
        isOpen={!!pendingDeleteId}
        onClose={() => setPendingDeleteId(null)}
        title="Kaydı Sil"
        size="small"
      >
        <p className="ui-confirm-text">Bu arşiv kaydını silmek istediğinize emin misiniz?</p>
        <div className="admin-form__actions">
          <Button variant="ghost" size="small" onClick={() => setPendingDeleteId(null)}>
            İptal
          </Button>
          <Button variant="primary" size="small" onClick={confirmDeletePDF}>
            Sil
          </Button>
        </div>
      </Modal>
    </>
  );
}
