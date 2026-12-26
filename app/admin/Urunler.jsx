'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { Sparkles, Loader2, Trash2, ArrowLeft, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useToast } from '../components/ui/Toast';

const BOS_ENDIKASYON = { endikasyon: '', pozoloji: '' };

function kubAnahtari(ad, etken, form) {
  return [ad, etken, form].map(d => d.trim().toLocaleLowerCase('tr-TR')).join('|');
}

function normUrunAnahtari(urun) {
  const ad = String(urun?.urun_adi || '').trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');
  return `${urun?.firma_id || ''}::${ad}`;
}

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

  // Özelliklerin okunduğu KÜB'ün adresi; boşsa özellikler elle girilmiştir
  const [kubAdresi, setKubAdresi]           = useState('');
  const [kubEsdegerAd, setKubEsdegerAd]     = useState('');
  const [populasyonUyarilari, setPopulasyonUyarilari] = useState({});
  const [kubYukleniyor, setKubYukleniyor]   = useState(false);
  const [kubMesaji, setKubMesaji]           = useState('');
  // Son aranan ürün; aynı ürün iki kez aranmaz, geç gelen eski yanıt ekrana yazılmaz
  const sonKubAnahtari = useRef('');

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

  // Ürün adı, etken madde ve form tamamlanınca ürün bilgisini sistemden, yoksa KÜB'den getirir
  async function kubBilgisiGetir({ form = kullanim, yenidenAra = false } = {}) {
    if (!urunAdi.trim() || !etkenMadde.trim() || !form) {
      if (yenidenAra) setKubMesaji('Önce ürün adını, etken maddeyi ve farmasötik formu girin.');
      return;
    }
    // KÜB'e bağlı olmayan kayıtlı ürün, yönetici istemeden değiştirilmez
    if (editUrun && !kubAdresi && !yenidenAra) return;

    const anahtar = kubAnahtari(urunAdi, etkenMadde, form);
    if (!yenidenAra && anahtar === sonKubAnahtari.current) return;
    sonKubAnahtari.current = anahtar;

    setKubYukleniyor(true);
    setKubMesaji('');
    let sonuc = null;
    let hata = '';
    try {
      const res = await fetch('/api/admin/urunler/kub', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urun_adi: urunAdi,
          etken_madde: etkenMadde,
          kullanim_sekli: form,
          // Bilgi zaten geldiyse ya da ürün kayıtlıysa buton KÜB'ü baştan okutur
          yeniden_oku: yenidenAra && Boolean(editUrun || kubAdresi),
        }),
      });
      const data = await res.json();
      if (data.success) sonuc = data;
      else hata = data.error || '';
    } catch (e) {
      hata = 'Bağlantı hatası.';
    }
    if (sonKubAnahtari.current !== anahtar) return;

    setKubYukleniyor(false);
    if (sonuc?.bulundu) {
      setKubAdresi(sonuc.kub_adresi);
      setKubEsdegerAd(sonuc.esdeger_kullanildi ? (sonuc.esdeger_urun_adi || 'eşdeğer ürün') : '');
      setPopulasyonUyarilari(sonuc.populasyon_uyarilari || {});
      setOzellikler(sonuc.ozellikler.join('\n'));
      // Yeni üründe veya yönetici "KÜB'den Getir" butonuna bastığında endikasyonlar da KÜB'den yenilenir
      if ((!editUrun || yenidenAra) && sonuc.endikasyonlar.length > 0) {
        setEndikasyonlar(sonuc.endikasyonlar);
      }
      return;
    }
    // Önceki KÜB başka ürüne aitse bilgisi ekranda kalmasın
    if (kubAdresi) {
      setKubAdresi('');
      setKubEsdegerAd('');
      setPopulasyonUyarilari({});
      setOzellikler('');
      if (!editUrun) setEndikasyonlar([BOS_ENDIKASYON]);
    }
    setKubMesaji(hata
      ? `KÜB okunamadı: ${hata} Yeniden deneyin ya da özellikleri elle girin.`
      : 'Bu ürünün KÜB\'ü bulunamadı. Özellikleri elle girin.');
  }

  function handleFormDegis(form) {
    setKullanim(form);
    kubBilgisiGetir({ form });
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
    if (!kullanim) return setMsg('Farmasötik formu seçin.');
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
        kub_adresi:     kubAdresi,
        populasyon_uyarilari: populasyonUyarilari,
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
    setKubAdresi(''); setKubEsdegerAd(''); setPopulasyonUyarilari({}); setKubYukleniyor(false); setKubMesaji('');
    sonKubAnahtari.current = '';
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
        setKubAdresi(d.kub_adresi || '');
        setKubEsdegerAd('');
        setPopulasyonUyarilari(d.populasyon_uyarilari || {});
        setKubYukleniyor(false);
        setKubMesaji('');
        sonKubAnahtari.current = kubAnahtari(d.urun_adi, d.etken_madde || '', d.kullanim_sekli || '');
        setMsg('');
        setModalOpen(true);
      }
    } catch (e) {
      toast.error('Ürün detayı yüklenemedi.');
    }
  }

  async function handleYeniFormEkle(grup) {
    const kaynak = grup?.formlar?.[0];
    if (!kaynak) return;
    resetForm();
    setSeciliFirmaId(kaynak.firma_id || '');
    setUrunAdi(kaynak.urun_adi || '');
    setAtcKodu(kaynak.atc_kodu_4 || '');
    setEskiAtc2(kaynak.atc_kodu || '');
    try {
      const res = await fetch(`/api/urun/detail?id=${kaynak.id}`);
      const data = await res.json();
      if (data.success && data.urun) {
        setEtkenMadde(data.urun.etken_madde || '');
      }
    } catch {
      // Etken madde elle girilebilir
    }
    setModalOpen(true);
  }

  const grupluUrunler = useMemo(() => {
    const map = new Map();
    for (const u of urunler) {
      const anahtar = normUrunAnahtari(u);
      if (!map.has(anahtar)) {
        map.set(anahtar, {
          anahtar,
          urun_adi: u.urun_adi,
          atc_kodu_4: u.atc_kodu_4 || u.atc_kodu || '',
          formlar: [],
        });
      }
      map.get(anahtar).formlar.push(u);
    }
    return Array.from(map.values());
  }, [urunler]);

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

  if (modalOpen) {
    return (
      <div className="admin-product-page">
        <div className="admin-product-page__header">
          <div className="admin-product-page__title-wrap">
            <Button
              variant="ghost"
              size="small"
              onClick={() => { setModalOpen(false); resetForm(); }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Ürünlere Dön</span>
            </Button>
            <h2 className="admin-product-page__title">
              {editUrun ? 'Ürün Düzenle' : 'Yeni Ürün / Form Ekle'}
            </h2>
          </div>
          <div className="admin-form__actions">
            <Button variant="ghost" size="small" onClick={() => { setModalOpen(false); resetForm(); }}>
              İptal
            </Button>
            <Button variant="primary" size="small" onClick={handleKaydet} disabled={saving || kubYukleniyor}>
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </Button>
          </div>
        </div>

        <div className="admin-product-grid">
          <section className="admin-product-section">
            <h3 className="admin-product-section__title">Temel Ürün Bilgileri</h3>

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
              <input
                className="admin-form__input"
                value={urunAdi}
                onChange={e => setUrunAdi(e.target.value)}
                onBlur={() => kubBilgisiGetir()}
                placeholder="Örn: Zitromax"
              />
            </div>

            <div className="admin-form__group">
              <label className="admin-form__label">Etken Madde</label>
              <input
                className="admin-form__input"
                value={etkenMadde}
                onChange={e => setEtkenMadde(e.target.value)}
                onBlur={() => kubBilgisiGetir()}
                placeholder="Örn: azitromisin veya amoksisilin-klavulanik asit"
              />
              <div className="admin-form__hint">
                Tek etken maddeyi düz yazın; kombine ürünlerde etken maddeleri tire (-) ile ayırın.
              </div>
            </div>

            <div className="admin-form__group">
              <label className="admin-form__label">Farmasötik Form *</label>
              <SearchableSelect
                value={kullanim}
                onChange={handleFormDegis}
                options={formOptions}
                placeholder="Seçiniz..."
                searchPlaceholder="Form ara..."
                preserveLegacyValue={true}
              />
            </div>

            <div className="admin-form__group admin-form__group--last">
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
          </section>

          <section className="admin-product-section">
            <div className="admin-product-section__header">
              <h3 className="admin-product-section__title">KÜB Özellikleri</h3>
              <Button variant="ghost" size="small" onClick={() => kubBilgisiGetir({ yenidenAra: true })} disabled={kubYukleniyor}>
                {kubYukleniyor ? (
                  <Loader2 size={14} className="ui-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={14} aria-hidden="true" />
                )}
                <span>{kubYukleniyor ? 'KÜB okunuyor...' : "KÜB'den Getir"}</span>
              </Button>
            </div>

            <textarea
              className="admin-form__textarea admin-product-textarea"
              value={ozellikler}
              onChange={e => setOzellikler(e.target.value)}
              readOnly={kubYukleniyor}
              placeholder="Her satıra bir özellik. Ürün adı, etken madde ve farmasötik form girilince KÜB'den otomatik gelir."
              rows={kubAdresi ? 12 : 8}
            />

            {kubAdresi && kubEsdegerAd && (
              <div className="admin-kub-notice admin-kub-notice--info">
                Bu markaya ait KÜB bulunamadı; aynı etken madde ve formdaki eşdeğer TİTCK KÜB&apos;ü getirildi ({kubEsdegerAd}).
              </div>
            )}
            {kubAdresi && (
              <div className="admin-kub-notice">
                <span>Özellikler TİTCK KÜB belgesinden alındı. Kaydetmeden önce kontrol edin.</span>
                <a href={kubAdresi} target="_blank" rel="noopener noreferrer" className="admin-kub-link">
                  <span>KÜB&apos;ü aç</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            )}
            {kubMesaji && <div className="admin-kub-notice admin-kub-notice--warn">{kubMesaji}</div>}
          </section>
        </div>

        <section className="admin-product-section admin-product-section--full">
          <div className="admin-product-section__header">
            <h3 className="admin-product-section__title">
              Onaylı Endikasyonlar ve Pozolojileri ({endikasyonlar.filter(s => s.endikasyon.trim()).length})
            </h3>
            <Button variant="ghost" size="small" onClick={handleEndikasyonEkle}>
              + Endikasyon Ekle
            </Button>
          </div>

          <div className="admin-endikasyon-list">
            {endikasyonlar.map((satir, i) => (
              <div key={i} className="admin-endikasyon-row">
                <span className="admin-endikasyon-row__idx">{i + 1}</span>
                <input
                  className="admin-form__input"
                  value={satir.endikasyon}
                  onChange={e => handleEndikasyonDegis(i, 'endikasyon', e.target.value)}
                  placeholder="Endikasyon (örn: Akut bronşit)"
                  aria-label={`${i + 1}. endikasyon`}
                />
                <input
                  className="admin-form__input"
                  value={satir.pozoloji}
                  onChange={e => handleEndikasyonDegis(i, 'pozoloji', e.target.value)}
                  placeholder="Pozoloji (örn: Günde iki kez)"
                  aria-label={`${i + 1}. endikasyonun pozolojisi`}
                />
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
          </div>

          <div className="admin-form__hint">
            KÜB&apos;den gelen endikasyonlardan tanıtımını yapmadıklarınızı silebilirsiniz. Yeni satırda pozoloji bir öncekinden kopyalanır, farklıysa değiştirebilirsiniz.
          </div>
        </section>

        {msg && <div className="admin-form__error">{msg}</div>}

        <div className="admin-product-page__footer">
          <Button variant="ghost" size="small" onClick={() => { setModalOpen(false); resetForm(); }}>İptal</Button>
          <Button variant="primary" size="small" onClick={handleKaydet} disabled={saving || kubYukleniyor}>
            {saving ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="admin-panel__toolbar">
        <span className="admin-panel__count">
          {grupluUrunler.length} ürün ({urunler.length} form) kayıtlı
        </span>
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
                <th className="th--nowrap">ATC Kodu</th>
                <th>Farmasötik Form</th>
                <th className="th--right th--nowrap">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {grupluUrunler.map(g => (
                <tr key={g.anahtar}>
                  <td className="td--bold td--nowrap">{g.urun_adi}</td>
                  <td className="td--nowrap">
                    <span className="admin-badge admin-badge--atc">
                      {g.atc_kodu_4}
                    </span>
                  </td>
                  <td>
                    <div className="admin-form-chips">
                      {g.formlar.map(f => (
                        <button
                          key={f.id}
                          type="button"
                          className="admin-form-chip"
                          onClick={() => handleDuzenle(f)}
                          title="Bu formu düzenle"
                        >
                          {f.kullanim_sekli || 'Tanımlanmadı'}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="td--right td--nowrap">
                    <div className="admin-row-actions">
                      <Button variant="ghost" size="small" onClick={() => handleYeniFormEkle(g)}>+ Form Ekle</Button>
                      <Button variant="ghost" size="small" onClick={() => handleDuzenle(g.formlar[0])}>Düzenle</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}