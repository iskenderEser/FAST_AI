'use client';

import { useState, useEffect, useMemo } from 'react';
import { Sparkles, Loader2, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useToast } from '../components/ui/Toast';
import { formatEtkenMaddeKubTr } from '@/lib/etkenMaddeUtils';

export default function Urunler() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = currentUser?.rol === 'admin';

  const [urunler, setUrunler]                     = useState([]);
  const [atcKodlari, setAtcKodlari]               = useState([]);
  const [farmasotikFormlar, setFarmasotikFormlar] = useState([]);
  const [firmalar, setFirmalar]                   = useState([]);
  const [loading, setLoading]                     = useState(true);
  const [modalOpen, setModalOpen]                 = useState(false);
  const [editUrun, setEditUrun]                   = useState(null);
  const [msg, setMsg]                             = useState('');

  const [seciliFirmaId, setSeciliFirmaId] = useState('');
  const [urunAdi, setUrunAdi]             = useState('');
  const [etkenMadde, setEtkenMadde]       = useState('');
  const [endikasyonlar, setEndikasyonlar] = useState('');
  const [atcKodu, setAtcKodu]             = useState('');
  const [atcOneri, setAtcOneri]           = useState('');
  const [atcYukleniyor, setAtcYukleniyor] = useState(false);
  const [kullanim, setKullanim]           = useState('');
  const [pozoloji, setPozoloji]           = useState('');
  const [ozellikler, setOzellikler]       = useState('');
  const [saving, setSaving]               = useState(false);

  useEffect(() => {
    loadUrunler();
    loadAtcKodlari();
    loadFarmasotikFormlar();
    if (isAdmin) loadFirmalar();
  }, []);

  async function loadUrunler() {
    setLoading(true);
    try {
      const url = isAdmin ? '/api/urun/list' : `/api/urun/list?firma_id=${currentUser?.firma_id}`;
      const res  = await fetch(url);
      const data = await res.json();
      if (data.success) setUrunler(data.urunler);
    } catch (e) {}
    setLoading(false);
  }

  async function loadAtcKodlari() {
    try {
      const res  = await fetch('/api/admin/atc-kodlari');
      const data = await res.json();
      if (data.success) setAtcKodlari(data.data);
    } catch (e) {}
  }

  async function loadFarmasotikFormlar() {
    try {
      const res  = await fetch('/api/urun/farmasotik-formlar');
      const data = await res.json();
      if (data.success) setFarmasotikFormlar(data.data || []);
    } catch (e) {}
  }

  async function loadFirmalar() {
    try {
      const res  = await fetch('/api/admin/firms');
      const data = await res.json();
      if (data.success) setFirmalar(data.data);
    } catch (e) {}
  }

  async function handleAiDoldur() {
    if (!urunAdi.trim() && !etkenMadde.trim()) {
      return setAtcOneri('Önce ürün adını veya etken maddeyi girin.');
    }
    setAtcYukleniyor(true);
    setAtcOneri('');
    try {
      const res = await fetch('/api/admin/atc-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urun_adi: urunAdi.trim(),
          etken_madde: etkenMadde.trim(),
          endikasyonlar,
          ozellikler,
        })
      });
      const data = await res.json();
      if (data.success) {
        setAtcOneri(data.oneri || 'Taslak bilgiler dolduruldu.');
        if (data.atc_kodu) setAtcKodu(data.atc_kodu);
        if (data.etken_madde && !etkenMadde.trim()) {
          setEtkenMadde(data.etken_madde);
        }
        if (Array.isArray(data.endikasyonlar) && data.endikasyonlar.length > 0 && !endikasyonlar.trim()) {
          setEndikasyonlar(data.endikasyonlar.join('\n'));
        }
        if (Array.isArray(data.ozellikler) && data.ozellikler.length > 0 && !ozellikler.trim()) {
          setOzellikler(data.ozellikler.join('\n'));
        }
      } else {
        setAtcOneri('Öneri alınamadı.');
      }
    } catch (e) {
      setAtcOneri('Hata oluştu.');
    }
    setAtcYukleniyor(false);
  }

  function handleEtkenBlur() {
    if (!etkenMadde.trim()) return;
    setEtkenMadde(formatEtkenMaddeKubTr(etkenMadde));
  }

  async function handleKaydet() {
    const firmaId = isAdmin ? seciliFirmaId : currentUser?.firma_id;
    if (!firmaId) return setMsg('Firma seçiniz.');
    if (!urunAdi.trim() || !atcKodu) return setMsg('Ürün adı ve ATC kodu zorunlu.');
    setSaving(true);
    try {
      const normalizedEtken = formatEtkenMaddeKubTr(etkenMadde);
      const body = {
        firma_id:       firmaId,
        urun_adi:       urunAdi.trim(),
        etken_madde:    normalizedEtken,
        endikasyonlar:  endikasyonlar.split('\n').map(s => s.trim()).filter(Boolean),
        atc_kodu:       atcKodu,
        kullanim_sekli: kullanim,
        pozoloji:       pozoloji.split('\n').map(s => s.trim()).filter(Boolean),
        ozellikler:     ozellikler.split('\n').map(s => s.trim()).filter(Boolean),
        aktif:          true,
      };

      const url    = editUrun ? `/api/admin/urunler?id=${editUrun.id}` : '/api/admin/urunler';
      const method = editUrun ? 'PATCH' : 'POST';

      const res  = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (data.success) {
        toast.success(editUrun ? 'Ürün güncellendi.' : 'Ürün kaydedildi.');
        setModalOpen(false);
        resetForm();
        loadUrunler();
      } else {
        setMsg(data.error || 'İşlem başarısız.');
      }
    } catch (e) {
      setMsg('Hata oluştu.');
    }
    setSaving(false);
  }

  function resetForm() {
    setSeciliFirmaId('');
    setUrunAdi('');
    setEtkenMadde('');
    setEndikasyonlar('');
    setAtcKodu('');
    setAtcOneri('');
    setKullanim('');
    setPozoloji('');
    setOzellikler('');
    setEditUrun(null);
    setMsg('');
  }

  async function handleDuzenle(u) {
    try {
      const res  = await fetch(`/api/urun/detail?id=${u.id}`);
      const data = await res.json();
      if (data.success) {
        const d = data.urun;
        setEditUrun(d);
        setSeciliFirmaId(d.firma_id || '');
        setUrunAdi(d.urun_adi || '');
        setEtkenMadde(d.etken_madde || '');
        setEndikasyonlar((d.endikasyonlar || []).join('\n'));
        setAtcKodu(d.atc_kodu || '');
        setKullanim(d.kullanim_sekli || '');
        setPozoloji((d.pozoloji || []).join('\n'));
        setOzellikler((d.ozellikler || []).join('\n'));
        setMsg('');
        setModalOpen(true);
      }
    } catch (e) {
      toast.error('Ürün detayı yüklenemedi.');
    }
  }

  const firmaOptions = useMemo(
    () =>
      firmalar
        .filter((f) => f.aktif || f.id === seciliFirmaId)
        .map((f) => ({
          value: String(f.id),
          label: f.firma_adi,
          searchText: `${f.firma_adi} ${f.firma_kodu || ''}`,
        })),
    [firmalar, seciliFirmaId]
  );

  const atcOptions = useMemo(
    () =>
      atcKodlari.map((a) => ({
        value: a.kod,
        label: `${a.kod} — ${a.aciklama}`,
        searchText: `${a.kod} ${a.aciklama}`,
      })),
    [atcKodlari]
  );

  const formOptions = useMemo(
    () =>
      farmasotikFormlar.map((f) => ({
        value: f.ad_tr,
        label: f.ad_tr,
        group: f.grup,
        searchText: `${f.ad_tr} ${f.ad_en || ''} ${f.kod || ''}`,
      })),
    [farmasotikFormlar]
  );

  return (
    <div>
      <div className="admin-panel__toolbar">
        <span className="admin-panel__count">{urunler.length} ürün kayıtlı</span>
        <Button variant="primary" size="small" onClick={() => { resetForm(); setModalOpen(true); }}>
          + Ürün Ekle
        </Button>
      </div>

      {msg && <div className="admin-panel__msg">{msg}</div>}

      {loading ? (
        <div className="admin-panel__loading">Yükleniyor...</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Ürün Adı</th>
                <th>Etken Madde</th>
                <th>ATC Kodu</th>
                <th>Farmasötik Form</th>
                <th className="admin-table th--right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {urunler.map(u => (
                <tr key={u.id}>
                  <td className="admin-table td--bold">{u.urun_adi}</td>
                  <td className="admin-table td--muted">{u.etken_madde || '—'}</td>
                  <td><span className="admin-badge admin-badge--atc">{u.atc_kodu}</span></td>
                  <td className="admin-table td--muted">{u.kullanim_sekli || '—'}</td>
                  <td className="admin-table td--right">
                    <Button variant="ghost" size="small" onClick={() => handleDuzenle(u)}>Düzenle</Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); resetForm(); }}
        title={editUrun ? 'Ürün Düzenle' : 'Yeni Ürün Ekle'}
        size="default"
      >
        {isAdmin && (
          <div className="admin-form__group">
            <label className="admin-form__label">Firma *</label>
            <SearchableSelect
              value={seciliFirmaId}
              onChange={setSeciliFirmaId}
              options={firmaOptions}
              placeholder="Seçiniz..."
              searchPlaceholder="Firma ara..."
              preserveLegacyValue={false}
            />
          </div>
        )}

        <div className="admin-form__group">
          <label className="admin-form__label">Ürün Adı *</label>
          <div className="admin-form__row admin-form__row--center">
            <div className="admin-form__flex">
              <input
                className="admin-form__input"
                value={urunAdi}
                onChange={e => setUrunAdi(e.target.value)}
                placeholder="Örn: Majezik, Augmentin, Zoramisin..."
              />
            </div>
            <Button variant="ghost" size="small" onClick={handleAiDoldur} disabled={atcYukleniyor}>
              {atcYukleniyor ? (
                <Loader2 size={14} className="ui-spin" aria-hidden="true" />
              ) : (
                <>
                  <Sparkles size={14} aria-hidden="true" />
                  <span>AI ile Doldur</span>
                </>
              )}
            </Button>
          </div>
          {atcOneri && <div className="admin-atc-oneri">{atcOneri}</div>}
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Etken Madde</label>
          <input
            className="admin-form__input"
            value={etkenMadde}
            onChange={e => setEtkenMadde(e.target.value)}
            onBlur={handleEtkenBlur}
            placeholder="Örn: flurbiprofen veya amoksisilin-klavulanik asit"
          />
          <div className="admin-form__hint">
            <Info size={13} aria-hidden="true" />
            <span>
              <strong>Yazım kuralı:</strong> Tek etken maddede doğrudan molekül adını yazın (örn. <code>flurbiprofen</code>). Kombine ürünlerde <code>ve</code> kullanmayın; bileşenleri <strong>tire (-)</strong> ile birleştirerek yazın (örn. <code>amoksisilin-klavulanik asit</code>, <code>ampisilin-sulbaktam</code>).
            </span>
          </div>
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Onaylı Endikasyonlar (KÜB — her satır bir endikasyon)</label>
          <textarea
            className="admin-form__textarea"
            value={endikasyonlar}
            onChange={e => setEndikasyonlar(e.target.value)}
            placeholder={'Akut bakteriyel tonsillofarenjit\nAkut bakteriyel sinüzit\nAkut otitis media'}
            rows={3}
          />
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Özellikler (her satır bir özellik)</label>
          <textarea
            className="admin-form__textarea"
            value={ozellikler}
            onChange={e => setOzellikler(e.target.value)}
            placeholder={'Hızlı emilim — 1,5 saatte doruk plazma düzeyi\nYüksek doku penetrasyonu...'}
            rows={3}
          />
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">ATC Kodu (2. Seviye) *</label>
          <SearchableSelect
            value={atcKodu}
            onChange={setAtcKodu}
            options={atcOptions}
            placeholder="Seçiniz..."
            searchPlaceholder="ATC kodu veya tedavi alanı ara..."
            preserveLegacyValue={false}
          />
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Farmasötik Form</label>
          <SearchableSelect
            value={kullanim}
            onChange={setKullanim}
            options={formOptions}
            placeholder="Seçiniz..."
            searchPlaceholder="Form ara..."
            preserveLegacyValue={true}
          />
        </div>

        <div className="admin-form__group admin-form__group--last">
          <label className="admin-form__label">Pozoloji (her satır bir seçenek)</label>
          <textarea
            className="admin-form__textarea"
            value={pozoloji}
            onChange={e => setPozoloji(e.target.value)}
            placeholder={'Günde tek doz\n2x1'}
            rows={2}
          />
        </div>

        {msg && <div className="admin-form__error">{msg}</div>}

        <div className="admin-form__actions">
          <Button variant="ghost" size="small" onClick={() => { setModalOpen(false); resetForm(); }}>İptal</Button>
          <Button variant="primary" size="small" onClick={handleKaydet} disabled={saving}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
