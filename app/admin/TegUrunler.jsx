'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import {
  ArrowLeft,
  Search,
  Eye,
  AlertTriangle,
  Link2,
  Unlink,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Sparkles,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useToast } from '../components/ui/Toast';

const TUMU_ANAHTARI = '__TUMU__';
const SAYFA_BOYUTU = 50;

function Badge({ aktif }) {
  return (
    <span className={`admin-badge ${aktif ? 'admin-badge--active' : 'admin-badge--passive'}`}>
      {aktif ? 'Aktif' : 'Pasif'}
    </span>
  );
}

export default function TegUrunler() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = currentUser?.rol === 'admin';

  // Admin için TEG ana firma listesi ve eşleştirme hedefi
  const [tegFirmalar, setTegFirmalar] = useState([]);
  const [sistemFirmalar, setSistemFirmalar] = useState([]);
  const [katalogOzet, setKatalogOzet] = useState({ toplam_firma: 0, toplam_sku: 0, bagli_sku: 0 });
  const [seciliAnaFirma, setSeciliAnaFirma] = useState(TUMU_ANAHTARI);

  // Firma bağlama modalı (Admin)
  const [baglaModalOpen, setBaglaModalOpen] = useState(false);
  const [hedefSistemFirmaId, setHedefSistemFirmaId] = useState('');
  const [tegAktifEt, setTegAktifEt] = useState(true);
  const [baglaniyor, setBaglaniyor] = useState(false);

  // Ürün listesi & filtreler
  const [urunler, setUrunler] = useState([]);
  const [toplamEslesen, setToplamEslesen] = useState(0);
  const [sayfa, setSayfa] = useState(1);
  const [sayaclar, setSayaclar] = useState({ toplam: 0, aktif: 0, pasif: 0, uyarili: 0, icerik_hazir: 0 });
  const [arama, setArama] = useState('');
  const [aramaSorgu, setAramaSorgu] = useState('');
  const [durumFiltre, setDurumFiltre] = useState('tumu');
  const [loading, setLoading] = useState(true);

  // Salt okunur detay görünümü ve içerik yükleme durumu
  const [incelenenUrun, setIncelenenUrun] = useState(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);
  const [icerikYuklenenIdler, setIcerikYuklenenIdler] = useState({});

  const yukleTegFirmalar = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch('/api/admin/teg-firmalar');
      const data = await res.json();
      if (data.success) {
        setTegFirmalar(data.teg_firmalar || []);
        setSistemFirmalar(data.sistem_firmalar || []);
        if (data.ozet) setKatalogOzet(data.ozet);
      }
    } catch {
      toast.error('TEG firma listesi yüklenemedi.');
    }
  }, [isAdmin, toast]);

  useEffect(() => {
    const t = setTimeout(() => {
      setAramaSorgu(arama.trim());
      setSayfa(1);
    }, 250);
    return () => clearTimeout(t);
  }, [arama]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    let iptal = false;
    fetch('/api/admin/teg-firmalar')
      .then(r => r.json())
      .then(data => {
        if (iptal || !data.success) return;
        setTegFirmalar(data.teg_firmalar || []);
        setSistemFirmalar(data.sistem_firmalar || []);
        if (data.ozet) setKatalogOzet(data.ozet);
      })
      .catch(() => {
        if (!iptal) toast.error('TEG firma listesi yüklenemedi.');
      });
    return () => { iptal = true; };
  }, [isAdmin, toast]);

  useEffect(() => {
    let iptal = false;
    const params = new URLSearchParams({
      durum: durumFiltre,
      sayfa: String(sayfa),
      sayfa_boyutu: String(SAYFA_BOYUTU),
    });
    if (isAdmin && seciliAnaFirma && seciliAnaFirma !== TUMU_ANAHTARI) {
      params.set('ana_firma', seciliAnaFirma);
    }
    if (aramaSorgu) {
      params.set('arama', aramaSorgu);
    }

    fetch(`/api/teg/urunler?${params.toString()}`)
      .then(r => r.json())
      .then(data => {
        if (iptal) return;
        if (data.success) {
          setUrunler(data.urunler || []);
          setToplamEslesen(data.toplam_eslesen || 0);
          if (data.sayaclar) setSayaclar(data.sayaclar);
        } else {
          toast.error(data.error || 'TEG ürün listesi yüklenemedi.');
        }
      })
      .catch(() => {
        if (!iptal) toast.error('TEG ürün listesi yüklenemedi.');
      })
      .finally(() => {
        if (!iptal) setLoading(false);
      });

    return () => { iptal = true; };
  }, [isAdmin, seciliAnaFirma, durumFiltre, aramaSorgu, sayfa, toast]);

  const seciliFirmaBilgisi = useMemo(() => {
    if (!isAdmin || seciliAnaFirma === TUMU_ANAHTARI) return null;
    return tegFirmalar.find(f => f.ana_firma === seciliAnaFirma) || null;
  }, [isAdmin, seciliAnaFirma, tegFirmalar]);

  const tegFirmaOptions = useMemo(() => {
    const tumu = [
      {
        value: TUMU_ANAHTARI,
        label: `Tümü (${katalogOzet.toplam_sku || 0} ürün · ${katalogOzet.toplam_firma || 0} firma)`,
        group: 'Genel',
        searchText: 'tumu hepsi tum katalog',
      },
    ];
    const diger = tegFirmalar.map(f => ({
      value: f.ana_firma,
      label: `${f.ana_firma} (${f.toplam_sku})${f.bagli_firma_adi ? ` → ${f.bagli_firma_adi}` : ''}`,
      group: f.bagli_firma_id ? 'Sisteme Bağlı Firmalar' : 'Diğer TEG Firmaları',
      searchText: `${f.ana_firma} ${f.bagli_firma_adi || ''} ${f.bagli_firma_kodu || ''}`,
    }));
    return [...tumu, ...diger];
  }, [tegFirmalar, katalogOzet]);

  const sistemFirmaOptions = useMemo(
    () =>
      sistemFirmalar.map(f => ({
        value: String(f.id),
        label: `${f.firma_adi}${f.aktif ? ' (Aktif)' : ''}`,
        group: f.aktif ? 'Anlaşmalı / Aktif Firmalar' : 'Pasif Firmalar',
        searchText: `${f.firma_adi} ${f.firma_kodu || ''}`,
      })),
    [sistemFirmalar]
  );

  function handleAnaFirmaDegis(yeni) {
    setLoading(true);
    setSeciliAnaFirma(yeni || TUMU_ANAHTARI);
    setIncelenenUrun(null);
    setSayfa(1);
    setArama('');
    setAramaSorgu('');
  }

  function handleDurumFiltreDegis(yeni) {
    if (yeni === durumFiltre) return;
    setLoading(true);
    setDurumFiltre(yeni);
    setSayfa(1);
  }

  function handleSayfaDegis(yeniSayfa) {
    setLoading(true);
    setSayfa(yeniSayfa);
  }

  function acBaglaModal() {
    setHedefSistemFirmaId(seciliFirmaBilgisi?.bagli_firma_id || '');
    setTegAktifEt(true);
    setBaglaModalOpen(true);
  }

  async function handleFirmaBagla() {
    if (!seciliFirmaBilgisi || !hedefSistemFirmaId) {
      toast.error('Lütfen bağlanacak sistem firmasını seçin.');
      return;
    }
    setBaglaniyor(true);
    try {
      const res = await fetch('/api/admin/teg-firmalar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ana_firma: seciliFirmaBilgisi.ana_firma,
          firma_id: hedefSistemFirmaId,
          teg_aktif_et: tegAktifEt,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(`${seciliFirmaBilgisi.ana_firma} (${data.guncellenen_sku_sayisi} ürün) firmaya bağlandı.`);
      setBaglaModalOpen(false);
      await yukleTegFirmalar();
      setUrunler(prev => prev.map(u => (u.ana_firma === seciliFirmaBilgisi.ana_firma ? { ...u, firma_id: hedefSistemFirmaId } : u)));
    } catch (err) {
      toast.error(err.message || 'Firma bağlantısı kurulamadı.');
    }
    setBaglaniyor(false);
  }

  async function handleBaglantiKaldir() {
    if (!seciliFirmaBilgisi) return;
    setBaglaniyor(true);
    try {
      const res = await fetch('/api/admin/teg-firmalar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ana_firma: seciliFirmaBilgisi.ana_firma,
          firma_id: null,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(`${seciliFirmaBilgisi.ana_firma} firma bağlantısı kaldırıldı.`);
      await yukleTegFirmalar();
      setUrunler(prev => prev.map(u => (u.ana_firma === seciliFirmaBilgisi.ana_firma ? { ...u, firma_id: null } : u)));
    } catch (err) {
      toast.error(err.message || 'Bağlantı kaldırılamadı.');
    }
    setBaglaniyor(false);
  }

  async function handleAktifDegistir(urun, e) {
    if (e) e.stopPropagation();
    const yeniAktif = !urun.aktif;
    const delta = yeniAktif ? 1 : -1;

    setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, aktif: yeniAktif } : u)));
    setSayaclar(prev => ({
      ...prev,
      aktif: Math.max(0, prev.aktif + delta),
      pasif: Math.max(0, prev.pasif - delta),
    }));
    if (incelenenUrun?.id === urun.id) {
      setIncelenenUrun(prev => (prev ? { ...prev, aktif: yeniAktif } : prev));
    }

    try {
      const res = await fetch('/api/teg/urunler', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: urun.id, aktif: yeniAktif }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(yeniAktif ? `${urun.urun_adi} tanıtıma açıldı.` : `${urun.urun_adi} pasife alındı.`);
    } catch {
      setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, aktif: urun.aktif } : u)));
      setSayaclar(prev => ({
        ...prev,
        aktif: Math.max(0, prev.aktif - delta),
        pasif: Math.max(0, prev.pasif + delta),
      }));
      if (incelenenUrun?.id === urun.id) {
        setIncelenenUrun(prev => (prev ? { ...prev, aktif: urun.aktif } : prev));
      }
      toast.error('TEG ürün durumu güncellenemedi.');
    }
  }

  async function handleIcerikYukle(urun, { yenidenOku = false } = {}) {
    setIcerikYuklenenIdler(prev => ({ ...prev, [urun.id]: true }));
    try {
      const res = await fetch('/api/teg/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teg_urun_id: urun.id, yeniden_oku: yenidenOku }),
      });
      const data = await res.json();
      if (data.success && data.bulundu && data.urun) {
        const guncel = {
          ...data.urun,
          icerik_hazir: true,
          bilesen_sayisi: Array.isArray(data.urun.bilesenler) ? data.urun.bilesenler.length : 0,
          ozellik_sayisi: Array.isArray(data.urun.ozellikler) ? data.urun.ozellikler.length : 0,
        };
        const oncedenHazir = Boolean(urun.icerik_hazir);
        setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, ...guncel } : u)));
        if (!oncedenHazir) {
          setSayaclar(prev => ({ ...prev, icerik_hazir: prev.icerik_hazir + 1 }));
        }
        if (incelenenUrun?.id === urun.id) {
          setIncelenenUrun(guncel);
        }
        toast.success(
          data.kaynak === 'db'
            ? `${urun.urun_adi} içerik kartı veritabanından getirildi.`
            : `${urun.urun_adi} içerik kartı okundu ve kalıcı kaydedildi.`
        );
      } else {
        toast.error(data.error || `${urun.urun_adi} için güvenilir etiket içerik tablosu bulunamadı.`);
      }
    } catch {
      toast.error('İçerik kartı yüklenirken bağlantı hatası oluştu.');
    } finally {
      setIcerikYuklenenIdler(prev => {
        const kopya = { ...prev };
        delete kopya[urun.id];
        return kopya;
      });
    }
  }

  async function handleIncele(urun) {
    setIncelenenUrun(urun);
    setDetayYukleniyor(true);
    try {
      const res = await fetch(`/api/teg/urunler?id=${encodeURIComponent(urun.id)}`);
      const data = await res.json();
      if (data.success && data.urun) {
        setIncelenenUrun(data.urun);
      }
    } catch {
      toast.error('TEG ürün detayı okunamadı.');
    }
    setDetayYukleniyor(false);
  }

  const toplamSayfa = Math.max(1, Math.ceil(toplamEslesen / SAYFA_BOYUTU));

  if (incelenenUrun) {
    const icerikYukleniyor = Boolean(icerikYuklenenIdler[incelenenUrun.id]);
    const bilesenListesi = Array.isArray(incelenenUrun.bilesenler) ? incelenenUrun.bilesenler : [];
    const ozellikListesi = Array.isArray(incelenenUrun.ozellikler) ? incelenenUrun.ozellikler : [];
    const beyanListesi = Array.isArray(incelenenUrun.beyanlar) ? incelenenUrun.beyanlar : [];
    const yasVeKullanim = incelenenUrun.yas_ve_kullanim && typeof incelenenUrun.yas_ve_kullanim === 'object' ? incelenenUrun.yas_ve_kullanim : {};
    const mevzuatKontrolleri = Array.isArray(yasVeKullanim.mevzuat_kontrolleri) ? yasVeKullanim.mevzuat_kontrolleri : [];
    const icerikHazir = Boolean(incelenenUrun.icerik_hazir || bilesenListesi.length > 0);

    return (
      <div className="admin-product-page">
        <div className="admin-product-page__header">
          <div className="admin-product-page__title-wrap">
            <Button variant="ghost" size="small" onClick={() => setIncelenenUrun(null)}>
              <ArrowLeft size={14} aria-hidden="true" />
              <span>TEG Listesine Dön</span>
            </Button>
            <h2 className="admin-product-page__title">{incelenenUrun.urun_adi}</h2>
            <Badge aktif={incelenenUrun.aktif} />
          </div>

          <div className="admin-form__actions">
            {(!icerikHazir || isAdmin) && (
              <Button
                variant={icerikHazir ? 'ghost' : 'primary'}
                size="small"
                onClick={() => handleIcerikYukle(incelenenUrun, { yenidenOku: icerikHazir && isAdmin })}
                disabled={icerikYukleniyor}
              >
                {icerikYukleniyor ? (
                  <Loader2 size={14} className="ui-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={14} aria-hidden="true" />
                )}
                <span>
                  {icerikYukleniyor
                    ? 'İçerik Okunuyor...'
                    : icerikHazir
                      ? 'İçeriği Yeniden Oku'
                      : 'İçerik Kartını Yükle'}
                </span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => handleAktifDegistir(incelenenUrun)}
              className={`admin-toggle-btn ${incelenenUrun.aktif ? 'admin-toggle-btn--deactivate' : 'admin-toggle-btn--activate'}`}
            >
              {incelenenUrun.aktif ? 'Tanıtıma Kapat (Pasif Yap)' : 'Tanıtıma Aç (Aktif Yap)'}
            </button>
          </div>
        </div>

        <div className="admin-product-grid admin-product-grid--stretch">
          <section className="admin-product-section">
            <h3 className="admin-product-section__title">TEG Katalog Kimliği (Salt Okunur)</h3>
            <div className="admin-readonly-list">
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Barkod</span>
                <span className="admin-readonly-item__value">
                  <code>{incelenenUrun.barkod}</code>
                  {incelenenUrun.barkod_uyarisi && (
                    <span className="admin-badge admin-badge--warn admin-badge--inline">{incelenenUrun.barkod_uyarisi}</span>
                  )}
                </span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Ürün Adı</span>
                <span className="admin-readonly-item__value">{incelenenUrun.urun_adi}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Marka</span>
                <span className="admin-readonly-item__value">{incelenenUrun.marka || '—'}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Ana Firma</span>
                <span className="admin-readonly-item__value">{incelenenUrun.ana_firma || 'Bilinmiyor'}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Alt Kategori</span>
                <span className="admin-readonly-item__value">{incelenenUrun.alt_kategori || '—'}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Form</span>
                <span className="admin-readonly-item__value">{incelenenUrun.farmasotik_form || 'Belirtilmemiş'}</span>
              </div>
              {yasVeKullanim.yas_grubu && (
                <div className="admin-readonly-item">
                  <span className="admin-readonly-item__label">Yaş Grubu</span>
                  <span className="admin-readonly-item__value">{yasVeKullanim.yas_grubu}</span>
                </div>
              )}
              {yasVeKullanim.gunluk_doz && (
                <div className="admin-readonly-item">
                  <span className="admin-readonly-item__label">Günlük Doz</span>
                  <span className="admin-readonly-item__value">{yasVeKullanim.gunluk_doz}</span>
                </div>
              )}
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Veri Kaynağı</span>
                <span className="admin-readonly-item__value">{incelenenUrun.veri_kaynagi || '—'}</span>
              </div>
            </div>

            {incelenenUrun.icerik_adresi && (
              <div className="admin-kub-notice">
                <span>Resmi etiket / içerik kaynağı doğrulandı (salt okunur).</span>
                <a href={incelenenUrun.icerik_adresi} target="_blank" rel="noopener noreferrer" className="admin-kub-link">
                  <span>Kaynak Sayfa</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            )}

            {(incelenenUrun.mevzuat_uyarisi || yasVeKullanim.uyarilar || mevzuatKontrolleri.length > 0) && (
              <div className="kart3-kub-strip" role="note" aria-label="Mevzuat ve Etiket Uyarıları">
                <div className="kart3-kub-strip__header">
                  <AlertTriangle size={13} className="kart3-kub-strip__icon" aria-hidden="true" />
                  <span>Mevzuat ve Etiket Uyarıları</span>
                </div>
                <ul className="kart3-kub-strip__list">
                  {incelenenUrun.mevzuat_uyarisi && (
                    <li>{incelenenUrun.mevzuat_uyarisi}</li>
                  )}
                  {yasVeKullanim.uyarilar && (
                    <li><strong>Etiket Uyarısı:</strong> {yasVeKullanim.uyarilar}</li>
                  )}
                  {mevzuatKontrolleri.map((mk, idx) => (
                    mk.uyari ? (
                      <li key={idx}><strong>{mk.bilesen}:</strong> {mk.uyari}</li>
                    ) : null
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="admin-product-section">
            <h3 className="admin-product-section__title">
              Formülasyon Özellikleri ({ozellikListesi.length})
            </h3>
            {detayYukleniyor ? (
              <div className="admin-panel__loading">Detaylar okunuyor...</div>
            ) : ozellikListesi.length > 0 ? (
              <ul className="admin-readonly-bullets">
                {ozellikListesi.map((oz, idx) => (
                  <li key={idx}>{oz}</li>
                ))}
              </ul>
            ) : (
              <div className="admin-kub-empty">
                <p>Bu ürünün içerik kartı henüz veritabanına yüklenmemiş.</p>
                <p className="admin-kub-empty__sub">
                  Üstteki <strong>&quot;İçerik Kartını Yükle&quot;</strong> butonuna tıklayarak şimdi okuyabilir ve kalıcı kaydedebilirsiniz.
                </p>
              </div>
            )}
          </section>
        </div>

        <section className="admin-product-section admin-product-section--full">
          <h3 className="admin-product-section__title">
            Etiket Bileşenleri ({bilesenListesi.length})
          </h3>
          {detayYukleniyor ? (
            <div className="admin-panel__loading">Yükleniyor...</div>
          ) : bilesenListesi.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bileşen</th>
                    <th>Kimyasal / Şelat Formu</th>
                    <th className="th--nowrap">Miktar</th>
                    <th className="th--nowrap">%BRD</th>
                    <th className="th--nowrap">Porsiyon</th>
                  </tr>
                </thead>
                <tbody>
                  {bilesenListesi.map((b, idx) => (
                    <tr key={idx}>
                      <td className="td--bold">{b.ad || b.bilesen}</td>
                      <td>{b.kimyasal_form || '—'}</td>
                      <td className="td--nowrap">
                        {b.miktar !== null && b.miktar !== undefined ? `${b.miktar} ${b.birim || ''}` : '—'}
                      </td>
                      <td className="td--nowrap">{b.brd_yuzde !== null && b.brd_yuzde !== undefined ? `%${b.brd_yuzde}` : '—'}</td>
                      <td className="td--nowrap td--muted">{b.porsiyon || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-kub-empty">
              Bileşen tablosu içerik kartı yüklendiğinde bu alanda salt okunur olarak listelenir.
            </div>
          )}
        </section>

        <section className="admin-product-section admin-product-section--full">
          <h3 className="admin-product-section__title">
            Eşleşen Resmi Sağlık Beyanları ve Pozoloji ({beyanListesi.length})
          </h3>
          {detayYukleniyor ? (
            <div className="admin-panel__loading">Yükleniyor...</div>
          ) : beyanListesi.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th className="th--nowrap">#</th>
                    <th>Resmi Sağlık Beyanı (TİTCK)</th>
                    <th>Günlük Kullanım / Pozoloji</th>
                  </tr>
                </thead>
                <tbody>
                  {beyanListesi.map((satir, idx) => (
                    <tr key={satir.id || idx}>
                      <td className="td--muted td--nowrap">{idx + 1}</td>
                      <td className="td--bold">{satir.beyan_metni}</td>
                      <td>{satir.pozoloji || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-kub-empty">
              TİTCK onaylı sağlık beyanı ve günlük doz bilgileri içerik kartı yüklendiğinde bu alanda salt okunur listelenir.
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div>
      {isAdmin && (
        <div className="admin-firma-picker">
          <SearchableSelect
            label={`TEG Ana Firması Seçiniz (${katalogOzet.bagli_sku || 0} / ${katalogOzet.toplam_sku || 0} SKU sisteme bağlı)`}
            sheetTitle="TEG Firması Seçiniz"
            value={seciliAnaFirma}
            onChange={handleAnaFirmaDegis}
            options={tegFirmaOptions}
            placeholder="Tüm TEG kataloğu veya firma seçin..."
            searchPlaceholder="TEG ana firması veya bağlı firma ara..."
            clearable={false}
            preserveLegacyValue={false}
          />
        </div>
      )}

      {isAdmin && seciliFirmaBilgisi && (
        <div className="admin-teg-link-bar">
          <div className="admin-teg-link-bar__info">
            <span className="admin-teg-link-bar__name">{seciliFirmaBilgisi.ana_firma}</span>
            {seciliFirmaBilgisi.bagli_firma_adi ? (
              <span className="admin-badge admin-badge--teg">
                Bağlı Firma: {seciliFirmaBilgisi.bagli_firma_adi} ({seciliFirmaBilgisi.bagli_firma_kodu})
              </span>
            ) : (
              <span className="admin-badge admin-badge--passive">Henüz sistem firmasına bağlı değil</span>
            )}
          </div>
          <div className="admin-toolbar-actions">
            <Button variant="primary" size="small" onClick={acBaglaModal} disabled={baglaniyor}>
              <Link2 size={14} aria-hidden="true" />
              <span>{seciliFirmaBilgisi.bagli_firma_id ? 'Firma Bağlantısını Değiştir' : 'Sistem Firmasına Bağla'}</span>
            </Button>
            {seciliFirmaBilgisi.bagli_firma_id && (
              <Button variant="ghost" size="small" onClick={handleBaglantiKaldir} disabled={baglaniyor}>
                <Unlink size={14} aria-hidden="true" />
                <span>Bağlantıyı Kaldır</span>
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="admin-panel__toolbar admin-panel__toolbar--wrap">
        <div className="admin-filter-group">
          <button
            type="button"
            onClick={() => handleDurumFiltreDegis('tumu')}
            className={`admin-filter-pill${durumFiltre === 'tumu' ? ' admin-filter-pill--active' : ''}`}
          >
            Tümü ({sayaclar.toplam})
          </button>
          <button
            type="button"
            onClick={() => handleDurumFiltreDegis('aktif')}
            className={`admin-filter-pill${durumFiltre === 'aktif' ? ' admin-filter-pill--active' : ''}`}
          >
            Aktif ({sayaclar.aktif})
          </button>
          <button
            type="button"
            onClick={() => handleDurumFiltreDegis('pasif')}
            className={`admin-filter-pill${durumFiltre === 'pasif' ? ' admin-filter-pill--active' : ''}`}
          >
            Pasif ({sayaclar.pasif})
          </button>
          <button
            type="button"
            onClick={() => handleDurumFiltreDegis('uyarili')}
            className={`admin-filter-pill${durumFiltre === 'uyarili' ? ' admin-filter-pill--active' : ''}`}
          >
            Mevzuat Uyarılı ({sayaclar.uyarili})
          </button>
          <button
            type="button"
            onClick={() => handleDurumFiltreDegis('icerik_hazir')}
            className={`admin-filter-pill${durumFiltre === 'icerik_hazir' ? ' admin-filter-pill--active' : ''}`}
          >
            İçerik Hazır ({sayaclar.icerik_hazir})
          </button>
        </div>
      </div>

      <div className="admin-search-bar">
        <Search size={15} className="admin-search-bar__icon" aria-hidden="true" />
        <input
          type="search"
          className="admin-search-bar__input"
          value={arama}
          onChange={e => setArama(e.target.value)}
          placeholder="TEG ürün adı, barkod, marka, kategori veya form ara..."
        />
        {(arama || durumFiltre !== 'tumu') && (
          <span className="admin-search-bar__count">{toplamEslesen} sonuç</span>
        )}
      </div>

      {loading ? (
        <div className="admin-panel__loading">Yükleniyor...</div>
      ) : (
        <>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th className="th--nowrap">Barkod</th>
                  <th>Ürün Adı / Marka</th>
                  <th>Ana Firma</th>
                  <th className="th--nowrap">Form</th>
                  <th className="th--nowrap">İçerik</th>
                  <th>Durum</th>
                  <th className="th--right th--nowrap">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {urunler.map(u => (
                  <tr key={u.id}>
                    <td className="td--nowrap td--muted">
                      <code>{u.barkod}</code>
                    </td>
                    <td>
                      <div className="td--bold">{u.urun_adi}</div>
                      <div className="admin-subtext">
                        {[u.marka, u.alt_kategori].filter(Boolean).join(' · ') || '—'}
                        {u.mevzuat_uyarisi && (
                          <span className="admin-badge admin-badge--warn admin-badge--inline" title={u.mevzuat_uyarisi}>
                            Mevzuat Uyarısı
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="td--muted">{u.ana_firma || 'Bilinmiyor'}</td>
                    <td className="td--nowrap td--muted">{u.farmasotik_form || '—'}</td>
                    <td className="td--nowrap">
                      {u.icerik_hazir ? (
                        <span className="admin-kub-ready">
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>Hazır</span>
                        </span>
                      ) : (
                        <span className="td--muted">—</span>
                      )}
                    </td>
                    <td><Badge aktif={u.aktif} /></td>
                    <td className="td--right td--nowrap">
                      <div className="admin-toolbar-actions admin-toolbar-actions--end">
                        <button
                          type="button"
                          onClick={() => handleIncele(u)}
                          className="admin-icon-btn"
                          title="TEG ürün detayını incele"
                          aria-label={`${u.urun_adi} incele`}
                        >
                          <Eye size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={e => handleAktifDegistir(u, e)}
                          className={`admin-toggle-btn ${u.aktif ? 'admin-toggle-btn--deactivate' : 'admin-toggle-btn--activate'}`}
                        >
                          {u.aktif ? 'Pasif Yap' : 'Aktif Yap'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {urunler.length === 0 && (
                  <tr>
                    <td colSpan={7} className="admin-empty-cell">
                      {!isAdmin && sayaclar.toplam === 0
                        ? 'Firmanıza bağlı henüz Takviye Edici Gıda (TEG) ürünü bulunmuyor.'
                        : 'Filtre veya arama kriterine uygun TEG ürünü bulunamadı.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {toplamSayfa > 1 && (
            <div className="admin-pagination">
              <span className="admin-subtext">
                Sayfa {sayfa} / {toplamSayfa} · Toplam {toplamEslesen} ürün
              </span>
              <div className="admin-toolbar-actions">
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => handleSayfaDegis(Math.max(1, sayfa - 1))}
                  disabled={sayfa <= 1}
                >
                  <ChevronLeft size={14} aria-hidden="true" />
                  <span>Önceki</span>
                </Button>
                <Button
                  variant="ghost"
                  size="small"
                  onClick={() => handleSayfaDegis(Math.min(toplamSayfa, sayfa + 1))}
                  disabled={sayfa >= toplamSayfa}
                >
                  <span>Sonraki</span>
                  <ChevronRight size={14} aria-hidden="true" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        isOpen={baglaModalOpen}
        onClose={() => setBaglaModalOpen(false)}
        title="TEG Ana Firmasını Sisteme Bağla"
        size="small"
      >
        <div className="admin-form__group">
          <p className="admin-form__hint">
            <strong>{seciliFirmaBilgisi?.ana_firma}</strong> altındaki{' '}
            <strong>{seciliFirmaBilgisi?.toplam_sku || 0}</strong> TEG ürünü seçtiğiniz sistem firmasına bağlanır.
            Beşeri Tıbbi Ürün kayıtları etkilenmez.
          </p>
        </div>
        <div className="admin-form__group">
          <SearchableSelect
            label="Hedef Sistem Firması"
            sheetTitle="Firma Seçiniz"
            value={hedefSistemFirmaId}
            onChange={setHedefSistemFirmaId}
            options={sistemFirmaOptions}
            placeholder="Sistem firması seçiniz..."
            searchPlaceholder="Firma adı veya kodu ara..."
            clearable={false}
            preserveLegacyValue={false}
          />
        </div>
        <label className="admin-checkbox-row admin-form__group--last">
          <input
            type="checkbox"
            checked={tegAktifEt}
            onChange={e => setTegAktifEt(e.target.checked)}
          />
          <span>Bağlanan firmada TEG portföyünü aktif et</span>
        </label>
        <div className="admin-form__actions">
          <Button variant="ghost" size="small" onClick={() => setBaglaModalOpen(false)}>İptal</Button>
          <Button variant="primary" size="small" onClick={handleFirmaBagla} disabled={baglaniyor || !hedefSistemFirmaId}>
            {baglaniyor ? 'Bağlanıyor...' : 'Bağla'}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
