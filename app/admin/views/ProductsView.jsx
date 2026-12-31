'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  Sparkles,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { AdminDrawer, ScopeBar, ScopeTag, YAPI_ETIKETLERI } from '../AdminDrawer';
import {
  BOLGE_TAKSONOMISI,
  ETIKET_KANIT_DURUM_ETIKETLERI,
  ETIKET_KAYNAK_TIPI_ETIKETLERI,
  etiketBolgeAdi,
} from '@/lib/tegBolgeTaksonomisi';

const SAYFA_BOYUTU = 50;
const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

const KUB_KISIT_BASLIKLARI = [
  { key: 'cocuk', label: 'Çocuk (0–17)' },
  { key: 'ileri_yas', label: 'İleri Yaş (65+)' },
  { key: 'gebelik', label: 'Gebelik / Emzirme' },
  { key: 'bobrek', label: 'Böbrek yetmezliği' },
  { key: 'karaciger', label: 'Karaciğer yetmezliği' },
];

function KartDurumRozeti({ durum }) {
  if (durum === 'ready') {
    return <span className="fadmin-badge fadmin-badge--on">Kart hazır</span>;
  }
  if (durum === 'review') {
    return <span className="fadmin-badge fadmin-badge--warn">İnceleme / uyarı</span>;
  }
  return <span className="fadmin-badge fadmin-badge--off">Kart eksik</span>;
}

function KanitDurumRozeti({ durum }) {
  if (durum === 'admin_onayli') {
    return <span className="fadmin-badge fadmin-badge--on">Admin onaylı</span>;
  }
  if (durum === 'dogrulandi') {
    return <span className="fadmin-badge fadmin-badge--teg">Kanıt doğrulandı</span>;
  }
  return <span className="fadmin-badge fadmin-badge--warn">Kanıt bekliyor</span>;
}

export default function ProductsView({
  yapi,
  onYapiChange,
  izinliYapilar,
  isAdmin,
  onOpenSyncDrawer,
  onDataChanged,
}) {
  const { toast } = useToast();

  const [urunler, setUrunler] = useState([]);
  const [toplamEslesen, setToplamEslesen] = useState(0);
  const [sayaclar, setSayaclar] = useState({ toplam: 0, tanitimda: 0, bekleyen_kart: 0 });
  const [loading, setLoading] = useState(true);

  const [arama, setArama] = useState('');
  const [aramaSorgu, setAramaSorgu] = useState('');
  const [durumFiltre, setDurumFiltre] = useState('all'); // all | active | passive | reference
  const [kartFiltre, setKartFiltre] = useState('all'); // all | ready | pending | review
  const [sinifFiltre, setSinifFiltre] = useState('all'); // all | teg | tibbi_cihaz
  const [kanitFiltre, setKanitFiltre] = useState('all'); // all | dogrulandi | admin_onayli | inceleme_bekliyor
  const [sayfa, setSayfa] = useState(1);

  // Yeni TEG / Tıbbi Cihaz ekleme çekmecesi
  const [ekleAcik, setEkleAcik] = useState(false);
  const [ekleKaydediliyor, setEkleKaydediliyor] = useState(false);
  const [yeniUrunForm, setYeniUrunForm] = useState({
    urun_sinifi: 'teg',
    barkod: '',
    urun_adi: '',
    ana_firma: '',
    marka: '',
    farmasotik_form: '',
  });

  // Detay çekmecesi durumu
  const [seciliSatir, setSeciliSatir] = useState(null);
  const [detayVeri, setDetayVeri] = useState(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);
  const [kartOkunuyor, setKartOkunuyor] = useState(false);
  const [seciliAktiflik, setSeciliAktiflik] = useState(true);
  const [durumKaydediliyor, setDurumKaydediliyor] = useState(false);
  const [duzenBolgeler, setDuzenBolgeler] = useState([]);
  const [duzenKaynakDetay, setDuzenKaynakDetay] = useState('');
  const [duzenKaynakUrl, setDuzenKaynakUrl] = useState('');
  const [etiketKaydediliyor, setEtiketKaydediliyor] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setAramaSorgu(arama.trim());
      setSayfa(1);
    }, 260);
    return () => clearTimeout(t);
  }, [arama]);

  useEffect(() => {
    setSayfa(1);
    setDurumFiltre('all');
    setKartFiltre('all');
    setSinifFiltre('all');
    setKanitFiltre('all');
    setArama('');
    setAramaSorgu('');
    setSeciliSatir(null);
    setDetayVeri(null);
  }, [yapi]);

  const yukleUrunler = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        yapi,
        durum: durumFiltre,
        kart: kartFiltre,
        sinif: sinifFiltre,
        kanit: kanitFiltre,
        sayfa: String(sayfa),
        sayfa_boyutu: String(SAYFA_BOYUTU),
      });
      if (aramaSorgu) params.set('arama', aramaSorgu);

      const res = await fetch(`/fast/api/admin/catalog-products?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setUrunler(json.urunler || []);
        setToplamEslesen(json.toplam_eslesen || 0);
        if (json.sayaclar) setSayaclar(json.sayaclar);
      } else {
        toast.error(json.error || 'Ürün kataloğu yüklenemedi.');
      }
    } catch {
      toast.error('Ürün kataloğu yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [yapi, durumFiltre, kartFiltre, sinifFiltre, kanitFiltre, sayfa, aramaSorgu, toast]);

  useEffect(() => {
    yukleUrunler();
  }, [yukleUrunler]);

  async function acUrunDrawer(satir) {
    setSeciliSatir(satir);
    setSeciliAktiflik(Boolean(satir.aktif));
    setDetayVeri(null);
    setDetayYukleniyor(true);

    try {
      if (yapi === 'med') {
        const res = await fetch(`/fast/api/urun/detail?id=${encodeURIComponent(satir.id)}&hydrate=0`);
        const json = await res.json();
        if (json.success && json.urun) {
          setDetayVeri(json.urun);
        }
      } else {
        const res = await fetch(`/fast/api/teg/urunler?id=${encodeURIComponent(satir.id)}`);
        const json = await res.json();
        if (json.success && json.urun) {
          setDetayVeri(json.urun);
          setDuzenBolgeler(Array.isArray(json.urun.bolge_etiketleri) ? json.urun.bolge_etiketleri : []);
          setDuzenKaynakDetay(json.urun.etiket_kaynak_detayi || '');
          setDuzenKaynakUrl(json.urun.etiket_kaynak_url || json.urun.icerik_adresi || '');
        }
      }
    } catch {
      toast.error('Ürün kartı detayı alınamadı.');
    } finally {
      setDetayYukleniyor(false);
    }
  }

  async function handleKartOku({ yenidenOku = false } = {}) {
    if (!seciliSatir) return;
    setKartOkunuyor(true);
    try {
      if (yapi === 'med') {
        const res = await fetch('/fast/api/urun/hydrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ urun_id: seciliSatir.id, yeniden_oku: yenidenOku }),
        });
        const json = await res.json();
        if (json.success && json.bulundu && json.urun) {
          setDetayVeri(json.urun);
          setSeciliSatir((prev) => (prev ? { ...prev, kart_durumu: json.urun.atc_kodu_4 ? 'ready' : 'review' } : prev));
          toast.success(
            json.kaynak === 'db'
              ? `${seciliSatir.urun_adi} KÜB verisi veritabanından getirildi.`
              : `${seciliSatir.urun_adi} KÜB verisi TİTCK kaynağından yüklendi.`
          );
          await yukleUrunler();
          onDataChanged?.();
        } else {
          toast.error(json.error || `${seciliSatir.urun_adi} için TİTCK KÜB belgesi bulunamadı.`);
        }
      } else {
        const res = await fetch('/fast/api/teg/hydrate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ teg_urun_id: seciliSatir.id, yeniden_oku: yenidenOku }),
        });
        const json = await res.json();
        if (json.success && json.bulundu && json.urun) {
          setDetayVeri(json.urun);
          const yeniDurum = json.urun.mevzuat_uyarisi ? 'review' : 'ready';
          setSeciliSatir((prev) => (prev ? { ...prev, kart_durumu: yeniDurum } : prev));
          toast.success(
            json.kaynak === 'db'
              ? `${seciliSatir.urun_adi} etiket kartı veritabanından getirildi.`
              : `${seciliSatir.urun_adi} etiket içeriği okundu ve kaydedildi.`
          );
          await yukleUrunler();
          onDataChanged?.();
        } else {
          toast.error(json.error || `${seciliSatir.urun_adi} için güvenilir etiket içerik tablosu bulunamadı.`);
        }
      }
    } catch {
      toast.error('Resmi içerik kartı okunurken bağlantı hatası oluştu.');
    } finally {
      setKartOkunuyor(false);
    }
  }

  async function handleTanitimDurumuKaydet() {
    if (!seciliSatir || !seciliSatir.promotable) return;
    setDurumKaydediliyor(true);
    try {
      const endpoint =
        yapi === 'med'
          ? `/fast/api/admin/urunler?id=${encodeURIComponent(seciliSatir.id)}`
          : '/fast/api/teg/urunler';
      const body =
        yapi === 'med'
          ? { aktif: seciliAktiflik }
          : { id: seciliSatir.id, aktif: seciliAktiflik };

      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Durum kaydedilemedi.');

      toast.success(
        seciliAktiflik
          ? `${seciliSatir.urun_adi} tanıtıma açıldı.`
          : `${seciliSatir.urun_adi} tanıtım dışına alındı.`
      );
      setSeciliSatir(null);
      await yukleUrunler();
      onDataChanged?.();
    } catch (err) {
      toast.error(err.message || 'Tanıtım durumu güncellenemedi.');
    } finally {
      setDurumKaydediliyor(false);
    }
  }

  async function handleBolgeEtiketiOnayla() {
    if (!seciliSatir || !isAdmin) return;
    setEtiketKaydediliyor(true);
    try {
      const res = await fetch('/fast/api/teg/urunler', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: seciliSatir.id,
          bolge_etiketleri: duzenBolgeler,
          etiket_kaynak_detayi: duzenKaynakDetay,
          etiket_kaynak_url: duzenKaynakUrl,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Bölge etiketi kaydedilemedi.');

      toast.success(`${seciliSatir.urun_adi} bölge etiketi ve kanıt künyesi Admin onaylı olarak kaydedildi.`);
      const yenile = await fetch(`/fast/api/teg/urunler?id=${encodeURIComponent(seciliSatir.id)}`).then((r) => r.json());
      if (yenile?.success && yenile.urun) {
        setDetayVeri(yenile.urun);
        setDuzenBolgeler(Array.isArray(yenile.urun.bolge_etiketleri) ? yenile.urun.bolge_etiketleri : []);
        setDuzenKaynakDetay(yenile.urun.etiket_kaynak_detayi || '');
        setDuzenKaynakUrl(yenile.urun.etiket_kaynak_url || yenile.urun.icerik_adresi || '');
      }
      await yukleUrunler();
      onDataChanged?.();
    } catch (err) {
      toast.error(err.message || 'Bölge etiketi kaydedilemedi.');
    } finally {
      setEtiketKaydediliyor(false);
    }
  }

  function toggleDuzenBolge(kod) {
    setDuzenBolgeler((prev) => (prev.includes(kod) ? prev.filter((x) => x !== kod) : [...prev, kod]));
  }

  async function handleYeniUrunEkle(e) {
    e?.preventDefault?.();
    if (!yeniUrunForm.barkod.trim() && !yeniUrunForm.urun_adi.trim()) {
      toast.error('Lütfen barkod veya ürün adını girin.');
      return;
    }
    setEkleKaydediliyor(true);
    try {
      const res = await fetch('/fast/api/teg/urunler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(yeniUrunForm),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Ürün eklenemedi.');

      toast.success(
        json.kart_hazir
          ? `${json.urun.urun_adi} kataloğa eklendi ve içerik/IFU kartı otomatik dolduruldu.`
          : `${json.urun.urun_adi} kataloğa eklendi.`
      );
      setEkleAcik(false);
      setYeniUrunForm({
        urun_sinifi: 'teg',
        barkod: '',
        urun_adi: '',
        ana_firma: '',
        marka: '',
        farmasotik_form: '',
      });
      await yukleUrunler();
      onDataChanged?.();
    } catch (err) {
      toast.error(err.message || 'Ürün eklenirken hata oluştu.');
    } finally {
      setEkleKaydediliyor(false);
    }
  }

  const toplamSayfa = Math.max(1, Math.ceil(toplamEslesen / SAYFA_BOYUTU));
  const isMed = yapi === 'med';

  const renderDrawerGovde = () => {
    if (!seciliSatir) return null;
    if (detayYukleniyor) {
      return (
        <div className="fadmin-empty">
          <Loader2 size={18} className="ui-spin" aria-hidden="true" style={{ display: 'inline-block', marginRight: 8 }} />
          Resmi içerik kartı yükleniyor...
        </div>
      );
    }

    if (isMed) {
      const u = detayVeri || {};
      const ozellikler = Array.isArray(u.ozellikler) ? u.ozellikler : [];
      const endikasyonlar = Array.isArray(u.endikasyonlar) ? u.endikasyonlar : [];
      const uyarilarObj = u.populasyon_uyarilari && typeof u.populasyon_uyarilari === 'object' ? u.populasyon_uyarilari : {};
      const kisitlar = KUB_KISIT_BASLIKLARI
        .map((k) => ({ ...k, mesaj: String(uyarilarObj[k.key] || '').trim() }))
        .filter((k) => Boolean(k.mesaj));
      const kubHazir = ozellikler.length > 0 && endikasyonlar.length > 0;

      return (
        <>
          <div className="fadmin-tagstack" style={{ marginBottom: 16 }}>
            <ScopeTag yapi="med" />
            <KartDurumRozeti durum={seciliSatir.kart_durumu} />
            {u.kub_adresi && (
              <a
                href={u.kub_adresi}
                target="_blank"
                rel="noopener noreferrer"
                className="fadmin-text-link"
                style={{ marginLeft: 'auto' }}
              >
                <span>TİTCK Resmi KÜB PDF</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="fadmin-detail-group">
            <h3>Resmi KÜB / TİTCK Kimliği (Salt Okunur)</h3>
            <div className="fadmin-kv">
              <span>Etken madde</span>
              <strong>{u.etken_madde || 'KÜB yüklendiğinde tamamlanır'}</strong>
            </div>
            <div className="fadmin-kv">
              <span>Farmasötik form</span>
              <strong>{u.kullanim_sekli || seciliSatir.form || '—'}</strong>
            </div>
            <div className="fadmin-kv">
              <span>4. seviye ATC</span>
              <strong>{u.atc_kodu_4 || u.atc_kodu || 'Henüz doğrulanmadı'}</strong>
            </div>
          </div>

          {kisitlar.length > 0 && (
            <div className="fadmin-info-band fadmin-info-band--warn">
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <strong>KÜB Özel Popülasyon Kısıtları</strong>
                <ul className="fadmin-detail-list" style={{ marginTop: 4 }}>
                  {kisitlar.map((k) => (
                    <li key={k.key}>
                      <strong>{k.label}:</strong> {k.mesaj}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <div className="fadmin-detail-group">
            <h3>Onaylı Endikasyonlar ve Pozoloji ({endikasyonlar.length})</h3>
            {endikasyonlar.length > 0 ? (
              <ul className="fadmin-detail-list">
                {endikasyonlar.map((e, i) => (
                  <li key={i}>
                    <strong>{e.endikasyon}:</strong> {e.pozoloji}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="fadmin-note">KÜB henüz yüklenmemiş; aşağıdaki butonla TİTCK kaynağından çekebilirsiniz.</p>
            )}
          </div>

          <div className="fadmin-detail-group">
            <h3>KÜB Farmakolojik Özellikleri ({ozellikler.length})</h3>
            {ozellikler.length > 0 ? (
              <ul className="fadmin-detail-list">
                {ozellikler.map((oz, i) => (
                  <li key={i}>{oz}</li>
                ))}
              </ul>
            ) : (
              <p className="fadmin-note">Farmakolojik özellik kaydı bulunmuyor.</p>
            )}
          </div>

          {(!kubHazir || isAdmin) && (
            <div style={{ marginBottom: 18 }}>
              <button
                type="button"
                className="fadmin-btn"
                onClick={() => handleKartOku({ yenidenOku: kubHazir && isAdmin })}
                disabled={kartOkunuyor}
              >
                {kartOkunuyor ? <Loader2 size={14} className="ui-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
                <span>
                  {kartOkunuyor
                    ? "TİTCK'ten okunuyor..."
                    : kubHazir
                      ? "TİTCK'ten KÜB kartını yenile"
                      : "TİTCK'ten KÜB kartını yükle"}
                </span>
              </button>
            </div>
          )}

          <div className="fadmin-field">
            <label htmlFor="fadmin-pactive">Tanıtım durumu</label>
            <select
              id="fadmin-pactive"
              className="fadmin-input"
              disabled={!seciliSatir.promotable}
              value={seciliAktiflik ? 'true' : 'false'}
              onChange={(e) => setSeciliAktiflik(e.target.value === 'true')}
            >
              <option value="true">Tanıtımda (Saha ekibi CPR üretebilir)</option>
              <option value="false">Tanıtım dışı (CPR üretiminde gizli)</option>
            </select>
          </div>
          {!seciliSatir.promotable && (
            <p className="fadmin-note">
              Bu firma anlaşmalı olmadığı (veya Beşeri Tıbbi Ürünler yetkisi kapalı olduğu) için ürün salt okunur <strong>rakip referansı</strong> olarak tutulur.
            </p>
          )}
        </>
      );
    }

    // TEG veya Tıbbi Cihaz ürün kartı çekmecesi
    const t = detayVeri || {};
    const bilesenler = Array.isArray(t.bilesenler) ? t.bilesenler : [];
    const ozellikler = Array.isArray(t.ozellikler) ? t.ozellikler : [];
    const beyanlar = Array.isArray(t.beyanlar) ? t.beyanlar : [];
    const yasVeKullanim = t.yas_ve_kullanim && typeof t.yas_ve_kullanim === 'object' ? t.yas_ve_kullanim : {};
    const kontroller = Array.isArray(yasVeKullanim.mevzuat_kontrolleri) ? yasVeKullanim.mevzuat_kontrolleri : [];
    const icerikHazir = bilesenler.length > 0;
    const isTc =
      t.urun_sinifi === 'tibbi_cihaz' ||
      seciliSatir.urun_sinifi === 'tibbi_cihaz' ||
      yasVeKullanim.urun_sinifi === 'tibbi_cihaz';
    const etkiMekanizmasi = t.etki_mekanizmasi || yasVeKullanim.etki_mekanizmasi || '';
    const bolgeEtiketleri = Array.isArray(t.bolge_etiketleri) ? t.bolge_etiketleri : (seciliSatir.bolge_etiketleri || []);
    const kanitDurumu = t.etiket_kanit_durumu || seciliSatir.etiket_kanit_durumu || 'inceleme_bekliyor';
    const kaynakTipi = t.etiket_kaynak_tipi || seciliSatir.etiket_kaynak_tipi || '';
    const kaynakDetayi = t.etiket_kaynak_detayi || seciliSatir.etiket_kaynak_detayi || '';
    const kaynakUrl = t.etiket_kaynak_url || t.icerik_adresi || seciliSatir.etiket_kaynak_url || '';

    return (
      <>
        <div className="fadmin-tagstack" style={{ marginBottom: 16 }}>
          <ScopeTag yapi="teg" urunSinifi={isTc ? 'tibbi_cihaz' : 'teg'} />
          <KartDurumRozeti durum={seciliSatir.kart_durumu} />
          <KanitDurumRozeti durum={kanitDurumu} />
          {kaynakUrl && (
            <a
              href={kaynakUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="fadmin-text-link"
              style={{ marginLeft: 'auto' }}
            >
              <span>Doğrulanan Kaynak Sayfası</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}
        </div>

        <div className="fadmin-detail-group">
          <h3>Anatomik Bölge Etiketleri ve Kanıt Künyesi</h3>
          <div className="fadmin-kv">
            <span>Atanan anatomik bölge(ler)</span>
            <strong>
              {bolgeEtiketleri.length > 0
                ? bolgeEtiketleri.map(etiketBolgeAdi).join(' · ')
                : 'Henüz atanmadı (Kanıt doğrulaması bekliyor)'}
            </strong>
          </div>
          <div className="fadmin-kv">
            <span>Kanıt durumu</span>
            <strong>{ETIKET_KANIT_DURUM_ETIKETLERI[kanitDurumu] || kanitDurumu}</strong>
          </div>
          <div className="fadmin-kv">
            <span>Kanıt türü</span>
            <strong>{ETIKET_KAYNAK_TIPI_ETIKETLERI[kaynakTipi] || 'Kaynak okuması bekleniyor'}</strong>
          </div>
          <div className="fadmin-kv">
            <span>Dayanak / kaynak detayı</span>
            <strong>{kaynakDetayi || '—'}</strong>
          </div>
          {kaynakUrl && (
            <div className="fadmin-kv">
              <span>Kaynak URL</span>
              <strong>
                <a href={kaynakUrl} target="_blank" rel="noopener noreferrer" className="fadmin-text-link">
                  <span>{kaynakUrl}</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </strong>
            </div>
          )}

          {isAdmin && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                Bölge etiketini ve kanıt kaynağını düzenle / Admin onayıyla kilitle
              </summary>
              <div style={{ display: 'grid', gap: 10, marginTop: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {BOLGE_TAKSONOMISI.map((b) => {
                    const secili = duzenBolgeler.includes(b.kod);
                    return (
                      <button
                        key={b.kod}
                        type="button"
                        onClick={() => toggleDuzenBolge(b.kod)}
                        className={`fadmin-btn ${secili ? 'fadmin-btn--teg' : ''}`}
                        style={{ padding: '4px 9px', fontSize: 12 }}
                        title={b.standart}
                      >
                        {b.etiket}
                      </button>
                    );
                  })}
                </div>
                <div className="fadmin-field" style={{ marginBottom: 0 }}>
                  <label htmlFor="fadmin-kanit-detay">Kanıt / dayanak açıklaması</label>
                  <input
                    id="fadmin-kanit-detay"
                    type="text"
                    className="fadmin-input"
                    placeholder="Örn: Üretici resmi ürün bilgisi — Propolis + C Vitamini boğaz pastili"
                    value={duzenKaynakDetay}
                    onChange={(e) => setDuzenKaynakDetay(e.target.value)}
                  />
                </div>
                <div className="fadmin-field" style={{ marginBottom: 0 }}>
                  <label htmlFor="fadmin-kanit-url">Kaynak URL (varsa)</label>
                  <input
                    id="fadmin-kanit-url"
                    type="url"
                    className="fadmin-input"
                    placeholder="https://..."
                    value={duzenKaynakUrl}
                    onChange={(e) => setDuzenKaynakUrl(e.target.value)}
                  />
                </div>
                <div>
                  <button
                    type="button"
                    className="fadmin-btn fadmin-btn--teg"
                    onClick={handleBolgeEtiketiOnayla}
                    disabled={etiketKaydediliyor}
                  >
                    {etiketKaydediliyor ? 'Kaydediliyor...' : 'Admin Onaylı Olarak Kaydet ve Kilitle'}
                  </button>
                </div>
              </div>
            </details>
          )}
        </div>

        <div className="fadmin-detail-group">
          <h3>{isTc ? 'Tıbbi Cihaz Ürün Kimliği (Salt Okunur)' : 'Etiket ve Sağlık Beyanı Kimliği (Salt Okunur)'}</h3>
          <div className="fadmin-kv">
            <span>Barkod</span>
            <strong><code>{t.barkod || seciliSatir.kimlik}</code></strong>
          </div>
          <div className="fadmin-kv">
            <span>Marka / kategori</span>
            <strong>{[t.marka, t.alt_kategori].filter(Boolean).join(' · ') || '—'}</strong>
          </div>
          <div className="fadmin-kv">
            <span>Form / uygulama</span>
            <strong>{t.farmasotik_form || seciliSatir.form || '—'}</strong>
          </div>
          {isTc && etkiMekanizmasi && (
            <div className="fadmin-kv">
              <span>Fiziksel / mekanik etki</span>
              <strong>{etkiMekanizmasi}</strong>
            </div>
          )}
          <div className="fadmin-kv">
            <span>Günlük porsiyon / doz</span>
            <strong>{yasVeKullanim.gunluk_doz || (isTc ? 'IFU okunduğunda tamamlanır' : 'Etiket okunduğunda tamamlanır')}</strong>
          </div>
          <div className="fadmin-kv">
            <span>Yaş alt sınırı / grup</span>
            <strong>{yasVeKullanim.yas_grubu || '11+ yaş'}</strong>
          </div>
        </div>

        {(t.mevzuat_uyarisi || kontroller.some((k) => k.uyari)) && (
          <div className="fadmin-info-band fadmin-info-band--warn">
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>Mevzuat ve Üst Limit Uyarıları</strong>
              <ul className="fadmin-detail-list" style={{ marginTop: 4 }}>
                {t.mevzuat_uyarisi && <li>{t.mevzuat_uyarisi}</li>}
                {kontroller.map((mk, i) =>
                  mk.uyari ? (
                    <li key={i}>
                      <strong>{mk.bilesen}:</strong> {mk.uyari}
                    </li>
                  ) : null
                )}
              </ul>
            </div>
          </div>
        )}

        <div className="fadmin-detail-group">
          <h3>{isTc ? `Ürün Bileşimi (${bilesenler.length})` : `Etiket Bileşenleri ve %BRD (${bilesenler.length})`}</h3>
          {bilesenler.length > 0 ? (
            <ul className="fadmin-detail-list">
              {bilesenler.map((b, i) => (
                <li key={i}>
                  <strong>{b.ad}</strong>
                  {b.kimyasal_form ? ` (${b.kimyasal_form})` : ''}
                  {b.miktar !== null && b.miktar !== undefined ? ` — ${b.miktar} ${b.birim || ''}` : ''}
                  {b.brd_yuzde !== null && b.brd_yuzde !== undefined ? ` (%${b.brd_yuzde} BRD)` : ''}
                </li>
              ))}
            </ul>
          ) : (
            <p className="fadmin-note">{isTc ? 'IFU bileşim tablosu henüz okunmamış.' : 'Etiket içerik tablosu henüz okunmamış.'}</p>
          )}
        </div>

        <div className="fadmin-detail-group">
          <h3>{isTc ? `Kullanım Amaçları / Etki Alanı (${beyanlar.length})` : `Eşleşen Resmi Sağlık Beyanları / Tanıtım Çerçevesi (${beyanlar.length})`}</h3>
          {beyanlar.length > 0 ? (
            <ul className="fadmin-detail-list">
              {beyanlar.map((b, i) => (
                <li key={b.id || i}>
                  {b.beyan_modu === 'formulasyon_odagi' ? <em>[Beyansız Saf Ürün Çerçevesi] </em> : null}
                  {b.beyan_metni}
                </li>
              ))}
            </ul>
          ) : (
            <p className="fadmin-note">İçerik kartı yüklendiğinde resmi sağlık beyanları otomatik eşleştirilir.</p>
          )}
        </div>

        {ozellikler.length > 0 && (
          <div className="fadmin-detail-group">
            <h3>Formülasyon Özellikleri ({ozellikler.length})</h3>
            <ul className="fadmin-detail-list">
              {ozellikler.map((oz, i) => (
                <li key={i}>{oz}</li>
              ))}
            </ul>
          </div>
        )}

        {(!icerikHazir || isAdmin) && (
          <div style={{ marginBottom: 18 }}>
            <button
              type="button"
              className="fadmin-btn"
              onClick={() => handleKartOku({ yenidenOku: icerikHazir && isAdmin })}
              disabled={kartOkunuyor}
            >
              {kartOkunuyor ? <Loader2 size={14} className="ui-spin" aria-hidden="true" /> : <Sparkles size={14} aria-hidden="true" />}
              <span>
                {kartOkunuyor
                  ? 'Etiket okunuyor...'
                  : icerikHazir
                    ? 'Etiket kartını yeniden oku'
                    : 'Etiket içerik kartını yükle'}
              </span>
            </button>
          </div>
        )}

        <div className="fadmin-field">
          <label htmlFor="fadmin-teg-active">Tanıtım durumu</label>
          <select
            id="fadmin-teg-active"
            className="fadmin-input"
            disabled={!seciliSatir.promotable}
            value={seciliAktiflik ? 'true' : 'false'}
            onChange={(e) => setSeciliAktiflik(e.target.value === 'true')}
          >
            <option value="true">Tanıtımda (Saha ekibi TEG CPR üretebilir)</option>
            <option value="false">Tanıtım dışı (CPR üretiminde gizli)</option>
          </select>
        </div>
        {!seciliSatir.promotable && (
          <p className="fadmin-note">
            Bu firma anlaşmalı olmadığı (veya Takviye Edici Gıdalar yetkisi kapalı olduğu) için ürün salt okunur <strong>rakip referansı</strong> olarak tutulur.
          </p>
        )}
      </>
    );
  };

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Ürün Katalogları</h1>
          <p className="fadmin-subtitle">
            {YAPI_ETIKETLERI[yapi]} ürün havuzunu, tanıtım durumunu ve resmi içerik hazırlığını denetleyin.
          </p>
        </div>
        {isAdmin && (
          <div className="fadmin-tagstack">
            {yapi === 'teg' && (
              <button
                type="button"
                className="fadmin-btn"
                onClick={() => setEkleAcik(true)}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Yeni ürün ekle</span>
              </button>
            )}
            <button
              type="button"
              className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
              onClick={onOpenSyncDrawer}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Katalog güncelle</span>
            </button>
          </div>
        )}
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      {isMed ? (
        <div className="fadmin-info-band">
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Beşeri Tıbbi Ürünler · Resmi TİTCK KÜB esastır</strong>
            Onaylı endikasyon, pozoloji, özel popülasyon kısıtları, 4. seviye ATC kodu ve doğrulanmış PubMed klinik çalışmaları çerçevesinde çalışır.
          </div>
        </div>
      ) : (
        <div className="fadmin-info-band fadmin-info-band--teg">
          <ShieldCheck size={17} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>TEG &amp; Tıbbi Cihazlar · Bütünleşik Portföy, Ayrı Mevzuat Motoru</strong>
            Takviye edici gıdalar %BRD ve 32169 sayılı Yönetmelik sağlık beyanlarıyla; CE belgeli tıbbi cihazlar ise resmi Kullanım Kılavuzu (IFU) fiziksel/mekanik etki sınırlarıyla çalışır.
          </div>
        </div>
      )}

      <div className="fadmin-mini-grid">
        <div className="fadmin-mini">
          <h3>Katalog ürünü</h3>
          <strong>{fmt(sayaclar.toplam)}</strong>
          <small>{isAdmin ? 'Anlaşmalı ve rakip referans ürünleri' : 'Firmanıza kayıtlı ürünler'}</small>
        </div>
        <div className="fadmin-mini">
          <h3>Tanıtımda</h3>
          <strong>{fmt(sayaclar.tanitimda)}</strong>
          <small>Anlaşmalı firma aktif ürünleri</small>
        </div>
        <div className="fadmin-mini">
          <h3>İşlem bekleyen / uyarılı kart</h3>
          <strong>{fmt(sayaclar.bekleyen_kart)}</strong>
          <small>Henüz yüklenmemiş veya mevzuat uyarılı</small>
        </div>
      </div>

      <div className="fadmin-panel">
        <div className="fadmin-toolbar">
          <div className="fadmin-filters">
            <div className="fadmin-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Ürün, firma veya kimlik ara"
                placeholder={isMed ? 'İlaç adı, etken madde, firma veya ATC ara...' : 'TEG adı, barkod, marka veya firma ara...'}
                value={arama}
                onChange={(e) => setArama(e.target.value)}
              />
            </div>

            {!isMed && (
              <>
                <select
                  className="fadmin-select"
                  aria-label="Ürün sınıfı filtresi"
                  value={sinifFiltre}
                  onChange={(e) => {
                    setSinifFiltre(e.target.value);
                    setSayfa(1);
                  }}
                >
                  <option value="all">Tüm sınıflar (TEG + Tıbbi Cihaz)</option>
                  <option value="teg">Yalnızca TEG ({fmt(sayaclar.teg_sayisi || 0)})</option>
                  <option value="tibbi_cihaz">Yalnızca Tıbbi Cihaz ({fmt(sayaclar.tibbi_cihaz_sayisi || 0)})</option>
                </select>

                <select
                  className="fadmin-select"
                  aria-label="Bölge kanıt durumu filtresi"
                  value={kanitFiltre}
                  onChange={(e) => {
                    setKanitFiltre(e.target.value);
                    setSayfa(1);
                  }}
                >
                  <option value="all">Tüm bölge kanıt durumları</option>
                  <option value="dogrulandi">Kanıt doğrulandı ({fmt(sayaclar.kanit_dogrulandi || 0)})</option>
                  <option value="admin_onayli">Admin onaylı ({fmt(sayaclar.kanit_admin_onayli || 0)})</option>
                  <option value="inceleme_bekliyor">Kanıt bekliyor ({fmt(sayaclar.kanit_bekleyen || 0)})</option>
                </select>
              </>
            )}

            <select
              className="fadmin-select"
              aria-label="Tanıtım durumu filtresi"
              value={durumFiltre}
              onChange={(e) => {
                setDurumFiltre(e.target.value);
                setSayfa(1);
              }}
            >
              <option value="all">Tüm tanıtım durumları</option>
              <option value="active">Tanıtımda</option>
              <option value="passive">Tanıtım dışı</option>
              {isAdmin && <option value="reference">Rakip referansı</option>}
            </select>

            <select
              className="fadmin-select"
              aria-label="Kart durumu filtresi"
              value={kartFiltre}
              onChange={(e) => {
                setKartFiltre(e.target.value);
                setSayfa(1);
              }}
            >
              <option value="all">Tüm kart durumları</option>
              <option value="ready">Kart hazır</option>
              <option value="pending">Kart eksik</option>
              <option value="review">İnceleme / uyarı</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="fadmin-empty">
            <Loader2 size={18} className="ui-spin" aria-hidden="true" style={{ display: 'inline-block', marginRight: 8 }} />
            Ürün kataloğu yükleniyor...
          </div>
        ) : (
          <>
            <div className="fadmin-table-wrap">
              <table className="fadmin-table">
                <thead>
                  <tr>
                    <th>Ürün / firma</th>
                    <th>Yapı</th>
                    <th>Form / kimlik</th>
                    <th>Tanıtım durumu</th>
                    <th>Resmi içerik</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {urunler.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="fadmin-empty">Filtre veya arama kriterine uygun ürün bulunamadı.</div>
                      </td>
                    </tr>
                  ) : (
                    urunler.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.urun_adi}</strong>
                          <small>
                            {u.firma_adi}
                            {u.alt_bilgi ? ` · ${u.alt_bilgi}` : ''}
                          </small>
                        </td>
                        <td>
                          <ScopeTag yapi={u.yapi} urunSinifi={u.urun_sinifi} />
                        </td>
                        <td>
                          {u.form}
                          <small><code>{u.kimlik}</code></small>
                        </td>
                        <td>
                          {!u.promotable ? (
                            <span className="fadmin-badge fadmin-badge--off">Rakip referansı</span>
                          ) : (
                            <span className={`fadmin-badge ${u.aktif ? 'fadmin-badge--on' : 'fadmin-badge--off'}`}>
                              {u.aktif ? 'Tanıtımda' : 'Tanıtım dışı'}
                            </span>
                          )}
                        </td>
                        <td>
                          <KartDurumRozeti durum={u.kart_durumu} />
                          {!isMed && (
                            <div style={{ marginTop: 4 }}>
                              <KanitDurumRozeti durum={u.etiket_kanit_durumu} />
                            </div>
                          )}
                          {!isMed && Array.isArray(u.bolge_adlari) && u.bolge_adlari.length > 0 && (
                            <small>{u.bolge_adlari.slice(0, 2).join(' · ')}</small>
                          )}
                          {isMed && u.guncelleme && <small>{u.guncelleme}</small>}
                        </td>
                        <td>
                          <button type="button" className="fadmin-btn" onClick={() => acUrunDrawer(u)}>
                            <span>Kartı aç</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="fadmin-table-foot">
              <span>
                Eşleşen {fmt(toplamEslesen)} üründen {urunler.length} kayıt gösteriliyor (Sayfa {sayfa}/{toplamSayfa})
              </span>
              {toplamSayfa > 1 && (
                <div className="fadmin-tagstack">
                  <button
                    type="button"
                    className="fadmin-btn"
                    disabled={sayfa <= 1}
                    onClick={() => setSayfa((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft size={14} aria-hidden="true" />
                    <span>Önceki</span>
                  </button>
                  <button
                    type="button"
                    className="fadmin-btn"
                    disabled={sayfa >= toplamSayfa}
                    onClick={() => setSayfa((p) => Math.min(toplamSayfa, p + 1))}
                  >
                    <span>Sonraki</span>
                    <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <AdminDrawer
        open={Boolean(seciliSatir)}
        onClose={() => setSeciliSatir(null)}
        eyebrow={isMed ? 'BEŞERİ TIBBİ ÜRÜNLER' : 'TAKVİYE EDİCİ GIDALAR'}
        title={seciliSatir?.urun_adi || ''}
        subtitle={seciliSatir ? `${seciliSatir.firma_adi} · ${YAPI_ETIKETLERI[yapi]}` : ''}
        footer={
          <>
            <button
              type="button"
              className="fadmin-btn"
              onClick={() => setSeciliSatir(null)}
              disabled={durumKaydediliyor}
            >
              Kapat
            </button>
            {seciliSatir?.promotable && (
              <button
                type="button"
                className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
                onClick={handleTanitimDurumuKaydet}
                disabled={durumKaydediliyor}
              >
                {durumKaydediliyor ? 'Kaydediliyor...' : 'Durumu kaydet'}
              </button>
            )}
          </>
        }
      >
        {renderDrawerGovde()}
      </AdminDrawer>

      <AdminDrawer
        open={ekleAcik}
        onClose={() => setEkleAcik(false)}
        eyebrow="TEG & TIBBİ CİHAZ KATALOĞU"
        title="Yeni Ürün Ekle"
        subtitle="Barkod veya Firma + Ürün Adı ile açık kaynaktan otomatik etiket / IFU okuma"
        footer={
          <>
            <button
              type="button"
              className="fadmin-btn"
              onClick={() => setEkleAcik(false)}
              disabled={ekleKaydediliyor}
            >
              Vazgeç
            </button>
            <button
              type="button"
              className="fadmin-btn fadmin-btn--teg"
              onClick={handleYeniUrunEkle}
              disabled={ekleKaydediliyor}
            >
              {ekleKaydediliyor ? 'Okunuyor ve kaydediliyor...' : 'Ekle ve kartı oku'}
            </button>
          </>
        }
      >
        <form onSubmit={handleYeniUrunEkle} style={{ display: 'grid', gap: 14 }}>
          <div className="fadmin-field">
            <label htmlFor="yeni-sinif">Ürün sınıfı</label>
            <select
              id="yeni-sinif"
              className="fadmin-input"
              value={yeniUrunForm.urun_sinifi}
              onChange={(e) => setYeniUrunForm((p) => ({ ...p, urun_sinifi: e.target.value }))}
            >
              <option value="teg">Takviye Edici Gıda (TEG)</option>
              <option value="tibbi_cihaz">Tıbbi Cihaz (IFU · Fiziksel / Mekanik Etki)</option>
            </select>
          </div>
          <div className="fadmin-field">
            <label htmlFor="yeni-barkod">Barkod (Biliniyorsa — boş bırakılırsa açık kaynaktan aranır)</label>
            <input
              id="yeni-barkod"
              type="text"
              className="fadmin-input"
              placeholder="Örn: 8699293097068"
              value={yeniUrunForm.barkod}
              onChange={(e) => setYeniUrunForm((p) => ({ ...p, barkod: e.target.value }))}
            />
          </div>
          <div className="fadmin-field">
            <label htmlFor="yeni-ad">Ticari ürün adı</label>
            <input
              id="yeni-ad"
              type="text"
              className="fadmin-input"
              placeholder="Örn: Cistus Antivirus Pastil 10 Pastil"
              value={yeniUrunForm.urun_adi}
              onChange={(e) => setYeniUrunForm((p) => ({ ...p, urun_adi: e.target.value }))}
            />
          </div>
          <div className="fadmin-field">
            <label htmlFor="yeni-firma">Firma adı</label>
            <input
              id="yeni-firma"
              type="text"
              className="fadmin-input"
              placeholder="Örn: Genveon İlaç"
              value={yeniUrunForm.ana_firma}
              onChange={(e) => setYeniUrunForm((p) => ({ ...p, ana_firma: e.target.value }))}
            />
          </div>
          <div className="fadmin-field">
            <label htmlFor="yeni-marka">Marka (İsteğe bağlı)</label>
            <input
              id="yeni-marka"
              type="text"
              className="fadmin-input"
              placeholder="Örn: Cistus Antivirus"
              value={yeniUrunForm.marka}
              onChange={(e) => setYeniUrunForm((p) => ({ ...p, marka: e.target.value }))}
            />
          </div>
        </form>
      </AdminDrawer>
    </div>
  );
}
