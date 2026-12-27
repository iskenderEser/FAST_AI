'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { RefreshCw, Search, Pencil } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

function Badge({ aktif }) {
  return (
    <span className={`admin-badge ${aktif ? 'admin-badge--active' : 'admin-badge--passive'}`}>
      {aktif ? 'Aktif' : 'Pasif'}
    </span>
  );
}

export default function Firmalar() {
  const { toast } = useToast();
  const [firmalar, setFirmalar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [arama, setArama] = useState('');
  const [durumFiltre, setDurumFiltre] = useState('tumu'); // tumu | aktif | pasif

  const [modalOpen, setModalOpen] = useState(false);
  const [duzenlenenFirma, setDuzenlenenFirma] = useState(null);
  const [firmaKodu, setFirmaKodu] = useState('');
  const [firmaAdi, setFirmaAdi] = useState('');
  const [beseriAktif, setBeseriAktif] = useState(true);
  const [tegAktif, setTegAktif] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const yenileFirmalar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/firms');
      const data = await res.json();
      if (data.success) setFirmalar(data.data || []);
    } catch {
      toast.error('Firmalar yüklenemedi.');
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    let iptal = false;
    fetch('/api/admin/firms')
      .then(r => r.json())
      .then(data => {
        if (!iptal && data.success) setFirmalar(data.data || []);
      })
      .catch(() => {
        if (!iptal) toast.error('Firmalar yüklenemedi.');
      })
      .finally(() => {
        if (!iptal) setLoading(false);
      });
    return () => { iptal = true; };
  }, [toast]);

  const aktifSayisi = useMemo(() => firmalar.filter(f => f.aktif).length, [firmalar]);
  const pasifSayisi = firmalar.length - aktifSayisi;

  const filtrelenmisFirmalar = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    return firmalar.filter(f => {
      if (durumFiltre === 'aktif' && !f.aktif) return false;
      if (durumFiltre === 'pasif' && f.aktif) return false;
      if (!q) return true;
      const ad = String(f.firma_adi || '').toLocaleLowerCase('tr-TR');
      const kod = String(f.firma_kodu || '').toLocaleLowerCase('tr-TR');
      return ad.includes(q) || kod.includes(q);
    });
  }, [firmalar, arama, durumFiltre]);

  function acYeniModal() {
    setDuzenlenenFirma(null);
    setFirmaKodu('');
    setFirmaAdi('');
    setBeseriAktif(true);
    setTegAktif(false);
    setMsg('');
    setModalOpen(true);
  }

  function acKodDuzenleModal(firma) {
    setDuzenlenenFirma(firma);
    setFirmaKodu(firma.firma_kodu || '');
    setFirmaAdi(firma.firma_adi || '');
    setBeseriAktif(firma.beseri_aktif !== false);
    setTegAktif(Boolean(firma.teg_aktif));
    setMsg('');
    setModalOpen(true);
  }

  async function handleKaydet() {
    if (!firmaKodu.trim() || !firmaAdi.trim()) {
      setMsg('Tüm alanları doldurun.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/admin/firms', {
        method: duzenlenenFirma ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          duzenlenenFirma
            ? {
                id: duzenlenenFirma.id,
                firma_kodu: firmaKodu.trim(),
                firma_adi: firmaAdi.trim(),
                beseri_aktif: beseriAktif,
                teg_aktif: tegAktif,
              }
            : { firma_kodu: firmaKodu.trim(), firma_adi: firmaAdi.trim() }
        ),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(duzenlenenFirma ? 'Firma bilgileri güncellendi.' : 'Firma eklendi.');
        setModalOpen(false);
        setMsg('');
        yenileFirmalar();
      } else {
        setMsg(data.error || 'İşlem başarısız.');
      }
    } catch {
      setMsg('Hata oluştu.');
    }
    setSaving(false);
  }

  async function handleToggle(id, aktif) {
    const hedef = !aktif;
    setFirmalar(prev => prev.map(f => (f.id === id ? { ...f, aktif: hedef } : f)));
    try {
      const res = await fetch('/api/admin/firms', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, aktif: hedef }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(hedef ? 'Firma aktif edildi.' : 'Firma pasife alındı.');
    } catch {
      setFirmalar(prev => prev.map(f => (f.id === id ? { ...f, aktif } : f)));
      toast.error('Firma durumu güncellenemedi.');
    }
  }

  async function handleTitckSenkronize() {
    setSyncing(true);
    try {
      const res = await fetch('/api/admin/titck-sync', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        toast.success(
          `TİTCK kataloğu güncellendi (${data.yeniEklenenFirmaSayisi || 0} yeni firma, ${data.yeniEklenenUrunSayisi || 0} yeni ürün).`
        );
        yenileFirmalar();
      } else {
        toast.error(data.error || 'TİTCK senkronizasyonu başarısız oldu.');
      }
    } catch {
      toast.error('TİTCK bağlantısı sırasında hata oluştu.');
    }
    setSyncing(false);
  }

  return (
    <div>
      <div className="admin-panel__toolbar admin-panel__toolbar--wrap">
        <div className="admin-filter-group">
          <button
            type="button"
            onClick={() => setDurumFiltre('tumu')}
            className={`admin-filter-pill${durumFiltre === 'tumu' ? ' admin-filter-pill--active' : ''}`}
          >
            Tümü ({firmalar.length})
          </button>
          <button
            type="button"
            onClick={() => setDurumFiltre('aktif')}
            className={`admin-filter-pill${durumFiltre === 'aktif' ? ' admin-filter-pill--active' : ''}`}
          >
            Anlaşmalı / Aktif ({aktifSayisi})
          </button>
          <button
            type="button"
            onClick={() => setDurumFiltre('pasif')}
            className={`admin-filter-pill${durumFiltre === 'pasif' ? ' admin-filter-pill--active' : ''}`}
          >
            Pasif ({pasifSayisi})
          </button>
        </div>

        <div className="admin-toolbar-actions">
          <Button variant="ghost" size="small" onClick={handleTitckSenkronize} disabled={syncing}>
            <RefreshCw size={14} className={syncing ? 'ui-spin' : ''} aria-hidden="true" />
            <span>{syncing ? 'TİTCK Güncelleniyor...' : 'TİTCK Kataloğunu Güncelle'}</span>
          </Button>
          <Button variant="primary" size="small" onClick={acYeniModal}>
            + Firma Ekle
          </Button>
        </div>
      </div>

      <div className="admin-search-bar">
        <Search size={15} className="admin-search-bar__icon" aria-hidden="true" />
        <input
          type="search"
          className="admin-search-bar__input"
          value={arama}
          onChange={e => setArama(e.target.value)}
          placeholder="Firma adı veya giriş kodu ara (örn: Sanovel, Pfizer, Abdi İbrahim)..."
        />
        {arama && (
          <span className="admin-search-bar__count">{filtrelenmisFirmalar.length} sonuç</span>
        )}
      </div>

      {loading ? (
        <div className="admin-panel__loading">Yükleniyor...</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Giriş Kodu</th>
                <th>Firma Adı (TİTCK)</th>
                <th className="th--nowrap">Portföy</th>
                <th className="th--nowrap">Katalog Ürünü</th>
                <th>Durum</th>
                <th className="th--right th--nowrap">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtrelenmisFirmalar.map(f => (
                <tr key={f.id}>
                  <td className="td--bold td--nowrap">
                    <div className="admin-code-cell">
                      <code>{f.firma_kodu}</code>
                      <button
                        type="button"
                        className="admin-icon-btn"
                        onClick={() => acKodDuzenleModal(f)}
                        title="Firma kodunu, adını veya portföyünü düzenle"
                        aria-label={`${f.firma_adi} düzenle`}
                      >
                        <Pencil size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                  <td>{f.firma_adi}</td>
                  <td className="td--nowrap">
                    <div className="admin-portfolio-badges">
                      {f.beseri_aktif !== false && (
                        <span className="admin-badge admin-badge--beseri">Beşeri</span>
                      )}
                      {f.teg_aktif && (
                        <span className="admin-badge admin-badge--teg">TEG</span>
                      )}
                      {f.beseri_aktif === false && !f.teg_aktif && (
                        <span className="td--muted">—</span>
                      )}
                    </div>
                  </td>
                  <td className="td--nowrap td--muted">
                    {f.urun_sayisi || 0} ilaç
                    {(f.teg_urun_sayisi || 0) > 0 ? ` · ${f.teg_urun_sayisi} TEG` : ''}
                  </td>
                  <td><Badge aktif={f.aktif} /></td>
                  <td className="td--right td--nowrap">
                    <button
                      type="button"
                      onClick={() => handleToggle(f.id, f.aktif)}
                      className={`admin-toggle-btn ${f.aktif ? 'admin-toggle-btn--deactivate' : 'admin-toggle-btn--activate'}`}
                    >
                      {f.aktif ? 'Pasif Yap' : 'Aktif Yap'}
                    </button>
                  </td>
                </tr>
              ))}
              {filtrelenmisFirmalar.length === 0 && (
                <tr>
                  <td colSpan={6} className="admin-empty-cell">
                    Arama kriterine uygun firma bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={duzenlenenFirma ? 'Firma Bilgilerini Düzenle' : 'Yeni Firma Ekle'}
        size="small"
      >
        <div className="admin-form__group">
          <label className="admin-form__label">Giriş Firma Kodu</label>
          <input
            className="admin-form__input"
            value={firmaKodu}
            onChange={e => setFirmaKodu(e.target.value)}
            placeholder="sanovel, pfizer..."
          />
        </div>
        <div className={`admin-form__group${duzenlenenFirma ? '' : ' admin-form__group--last'}`}>
          <label className="admin-form__label">Firma Adı</label>
          <input
            className="admin-form__input"
            value={firmaAdi}
            onChange={e => setFirmaAdi(e.target.value)}
            placeholder="Sanovel İlaç San. ve Tic. A.Ş."
          />
        </div>
        {duzenlenenFirma && (
          <div className="admin-form__group admin-form__group--last">
            <label className="admin-form__label">Yetkili Portföyler</label>
            <label className="admin-checkbox-row">
              <input
                type="checkbox"
                checked={beseriAktif}
                onChange={e => setBeseriAktif(e.target.checked)}
              />
              <span>Beşeri Tıbbi Ürünler</span>
            </label>
            <label className="admin-checkbox-row">
              <input
                type="checkbox"
                checked={tegAktif}
                onChange={e => setTegAktif(e.target.checked)}
              />
              <span>Takviye Edici Gıda (TEG)</span>
            </label>
          </div>
        )}
        {msg && <div className="admin-form__error">{msg}</div>}
        <div className="admin-form__actions">
          <Button variant="ghost" size="small" onClick={() => setModalOpen(false)}>İptal</Button>
          <Button variant="primary" size="small" onClick={handleKaydet} disabled={saving}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
