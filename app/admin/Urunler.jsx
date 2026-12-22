'use client';

import { useState, useEffect, useMemo } from 'react';
import { Sparkles, Loader2, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useToast } from '../components/ui/Toast';

const BOS_ENDIKASYON = { endikasyon: '', pozoloji: '' };

export default function Urunler() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = currentUser?.rol === 'admin';

  const [urunler, setUrunler]               = useState([]);
  const [atcKodlari, setAtcKodlari]         = useState([]);
  const [farmasotikFormlar, setFarmasotikFormlar] = useState([]);
  const [firmalar, setFirmalar]             = useState([]);
  const [loading, setLoading]               = useState(true);
  const [modalOpen, setModalOpen]           = useState(false);
  const [editUrun, setEditUrun]             = useState(null);
  const [msg, setMsg]                       = useState('');

  const [seciliFirmaId, setSeciliFirmaId]   = useState('');
  const [urunAdi, setUrunAdi]               = useState('');
  const [etkenMadde, setEtkenMadde]         = useState('');
  const [endikasyonlar, setEndikasyonlar]   = useState([BOS_ENDIKASYON]);
  const [atcKodu, setAtcKodu]               = useState('');
  const [eskiAtc2, setEskiAtc2]             = useState('');
  const [atcOneri, setAtcOneri]             = useState('');
  const [atcYukleniyor, setAtcYukleniyor]   = useState(false);
  const [kullanim, setKullanim]             = useState('');
  const [ozellikler, setOzellikler]         = useState('');
  const [saving, setSaving]                 = useState(false);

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
      const res  = await fetch('/api/admin/atc-kodlari?seviye=4');
      const data = await res.json();
      if (data.success) setAtcKodlari(data.data || []);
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

  function handleEndikasyonDegis(index, alan, deger) {
    setEndikasyonlar(prev => prev.map((s, i) => (i === index ? { ...s, [alan]: deger } : s)));
  }

  // Yeni satırın pozolojisi bir öncekinden kopyalanır; yönetici yalnızca farklı olanı değiştirir
  function handleEndikasyonEkle() {
    setEndikasyonlar(prev => [...prev, { endikasyon: '', pozoloji: prev[prev.length - 1]?.pozoloji || '' }]);
  }

  function handleEndikasyonSil(index) {
    setEndikasyonlar(prev => (prev.length > 1 ? prev.filter((_, i) => i !== index) : [BOS_ENDIKASYON]));
  }

  async function handleAtcOner() {
    const endikasyonMetni = endikasyonlar.map(s => s.endikasyon.trim()).filter(Boolean).join('\n');
    if (!urunAdi.trim()) return setAtcOneri('Önce ürün adını girin.');
    if (!etkenMadde.trim() && !endikasyonMetni && !ozellikler.trim()) {
      return setAtcOneri('Önce Etken Madde, Onaylı Endikasyonlar veya Özellikler alanlarından en az birini girin.');
    }
    setAtcYukleniyor(true);
    setAtcOneri('');
    try {
      const res  = await fetch('/api/admin/atc-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urun_adi: urunAdi,
          etken_madde: etkenMadde,
          endikasyonlar: endikasyonMetni,
          ozellikler,
        })
      });
      const data = await res.json();
      if (data.success && data.atc_kodu_4) {
        setAtcOneri(data.oneri);
        setAtcKodlari(prev => {
          if (prev.some(k => k.kod === data.atc_kodu_4)) return prev;
          return [...prev, {
            kod: data.atc_kodu_4,
            aciklama: data.atc_adi_4 || data.atc_kodu_4,
            seviye: 4,
            ust_kod: data.ust_kod || data.atc_kodu_4.slice(0, 3),
          }].sort((a, b) => a.kod.localeCompare(b.kod));
        });
        setAtcKodu(data.atc_kodu_4);
      } else {
        setAtcOneri(data.error || 'Öneri alınamadı.');
      }
    } catch (e) {
      setAtcOneri('Hata oluştu.');
    }
    setAtcYukleniyor(false);
  }

  async function handleKaydet() {
    const firmaId = isAdmin ? seciliFirmaId : currentUser?.firma_id;
    if (!firmaId) return setMsg('Firma seçiniz.');
    if (!urunAdi.trim() || !atcKodu) return setMsg('Ürün adı ve 4. seviye ATC kodu zorunlu.');
    const doluEndikasyonlar = endikasyonlar
      .map(s => ({ endikasyon: s.endikasyon.trim(), pozoloji: s.pozoloji.trim() }))
      .filter(s => s.endikasyon);
    if (doluEndikasyonlar.length === 0) return setMsg('En az bir endikasyon girin.');
    if (doluEndikasyonlar.some(s => !s.pozoloji)) return setMsg('Her endikasyonun pozolojisini girin.');
    setSaving(true);
    try {
      const seciliAtcKaydi = atcKodlari.find(a => a.kod === atcKodu);
      const body = {
        firma_id:       firmaId,
        urun_adi:       urunAdi.trim(),
        etken_madde:    etkenMadde.trim(),
        endikasyonlar:  doluEndikasyonlar,
        atc_kodu_4:     atcKodu,
        atc_adi_4:      seciliAtcKaydi?.aciklama || '',
        atc_kodu:       atcKodu.slice(0, 3),
        kullanim_sekli: kullanim,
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
    setUrunAdi(''); setEtkenMadde(''); setEndikasyonlar([BOS_ENDIKASYON]);
    setAtcKodu(''); setEskiAtc2(''); setAtcOneri('');
    setKullanim(''); setOzellikler('');
    setEditUrun(null); setMsg('');
  }

  async function handleDuzenle(u) {
    try {
      const res  = await fetch(`/api/urun/detail?id=${u.id}`);
      const data = await res.json();
      if (data.success) {
        const d = data.urun;
        setEditUrun(d);
        setSeciliFirmaId(d.firma_id || '');
        setUrunAdi(d.urun_adi);
        setEtkenMadde(d.etken_madde || '');
        setEndikasyonlar(
          d.endikasyonlar?.length
            ? d.endikasyonlar.map(s => ({ endikasyon: s.endikasyon, pozoloji: s.pozoloji }))
            : [BOS_ENDIKASYON]
        );
        setAtcKodu(d.atc_kodu_4 || '');
        setEskiAtc2(d.atc_kodu || '');
        setAtcOneri('');
        setKullanim(d.kullanim_sekli || '');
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
                <th>ATC Kodu</th>
                <th>Farmasötik Form</th>
                <th className="admin-table th--right">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {urunler.map(u => (
                <tr key={u.id}>
                  <td className="admin-table td--bold">{u.urun_adi}</td>
                  <td>
                    <span className="admin-badge admin-badge--atc">
                      {u.atc_kodu_4 || u.atc_kodu}
                    </span>
                  </td>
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
          <input className="admin-form__input" value={urunAdi} onChange={e => setUrunAdi(e.target.value)} placeholder="Örn: Zitromax" />
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Etken Madde</label>
          <input
            className="admin-form__input"
            value={etkenMadde}
            onChange={e => setEtkenMadde(e.target.value)}
            placeholder="Örn: azitromisin veya amoksisilin-klavulanik asit"
          />
          <div className="admin-form__hint">
            Tek etken maddeyi düz yazın; kombine ürünlerde etken maddeleri tire (-) ile ayırın.
          </div>
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Onaylı Endikasyonlar ve Pozolojileri *</label>
          {endikasyonlar.map((satir, i) => (
            <div key={i} className="admin-form__group admin-form__row admin-form__row--center">
              <div className="admin-form__flex">
                <input
                  className="admin-form__input"
                  value={satir.endikasyon}
                  onChange={e => handleEndikasyonDegis(i, 'endikasyon', e.target.value)}
                  placeholder="Endikasyon (örn: Dismenore)"
                  aria-label={`${i + 1}. endikasyon`}
                />
              </div>
              <div className="admin-form__flex">
                <input
                  className="admin-form__input"
                  value={satir.pozoloji}
                  onChange={e => handleEndikasyonDegis(i, 'pozoloji', e.target.value)}
                  placeholder="Pozoloji (örn: Günde iki kez)"
                  aria-label={`${i + 1}. endikasyonun pozolojisi`}
                />
              </div>
              <Button
                variant="ghost"
                size="small"
                onClick={() => handleEndikasyonSil(i)}
                aria-label={`${i + 1}. endikasyonu sil`}
              >
                <Trash2 size={14} aria-hidden="true" />
              </Button>
            </div>
          ))}
          <Button variant="ghost" size="small" onClick={handleEndikasyonEkle}>+ Endikasyon Ekle</Button>
          <div className="admin-form__hint">
            Ürünün KÜB&apos;ünde yer alan ve poliklinikte tanıtımı yapılan endikasyonları yazın. Yeni satırda pozoloji bir öncekinden kopyalanır, farklıysa değiştirin.
          </div>
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">Özellikler (her satır bir özellik)</label>
          <textarea
            className="admin-form__textarea"
            value={ozellikler}
            onChange={e => setOzellikler(e.target.value)}
            placeholder={'Hızlı etki\nUzun salınım\nYan etki profili...'}
            rows={3}
          />
        </div>

        <div className="admin-form__group">
          <label className="admin-form__label">ATC Kodu (4. Seviye) *</label>
          <div className="admin-form__row admin-form__row--center">
            <div className="admin-form__flex">
              <SearchableSelect
                value={atcKodu}
                onChange={setAtcKodu}
                options={atcOptions}
                placeholder="AI Öner ile bulun veya seçin..."
                searchPlaceholder="4. seviye ATC kodu veya alt grup ara..."
                preserveLegacyValue={false}
              />
            </div>
            <Button variant="ghost" size="small" onClick={handleAtcOner} disabled={atcYukleniyor}>
              {atcYukleniyor ? (
                <Loader2 size={14} className="ui-spin" aria-hidden="true" />
              ) : (
                <>
                  <Sparkles size={14} aria-hidden="true" />
                  <span>AI Öner</span>
                </>
              )}
            </Button>
          </div>
          {!atcKodu && eskiAtc2 && (
            <div className="admin-form__hint">
              Mevcut 2. seviye kod: {eskiAtc2} — 4. seviye ATC kodunu tanımlamak için &quot;AI Öner&quot; butonuna tıklayın.
            </div>
          )}
          {atcOneri && <div className="admin-atc-oneri">{atcOneri}</div>}
        </div>

        <div className="admin-form__group admin-form__group--last">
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