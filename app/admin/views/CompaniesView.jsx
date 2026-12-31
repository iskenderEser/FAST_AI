'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Search, RefreshCw, ArrowRight, Lock, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { AdminDrawer, ScopeBar, ScopeTag, YAPI_ETIKETLERI } from '../AdminDrawer';

const SAYFA_BOYUTU = 40;
const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

export default function CompaniesView({
  yapi,
  onYapiChange,
  izinliYapilar,
  onOpenSyncDrawer,
  onDataChanged,
}) {
  const { toast } = useToast();
  const [firmalar, setFirmalar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [arama, setArama] = useState('');
  const [sozlesmeFiltre, setSozlesmeFiltre] = useState('all'); // all | active | passive
  const [sayfa, setSayfa] = useState(1);

  // Firma yönetimi sağ çekmecesi
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState(null);
  const [firmaAdi, setFirmaAdi] = useState('');
  const [firmaKodu, setFirmaKodu] = useState('');
  const [beseriAktif, setBeseriAktif] = useState(true);
  const [tegAktif, setTegAktif] = useState(false);
  const [sozlesmeAktif, setSozlesmeAktif] = useState(false);
  const [hataMesaji, setHataMesaji] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const yukleFirmalar = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/fast/api/admin/firms?yapi=${encodeURIComponent(yapi)}`);
      const json = await res.json();
      if (json.success) {
        setFirmalar(json.data || []);
      } else {
        toast.error(json.error || 'Firma kataloğu yüklenemedi.');
      }
    } catch {
      toast.error('Firma kataloğu yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [yapi, toast]);

  useEffect(() => {
    setSayfa(1);
    yukleFirmalar();
  }, [yukleFirmalar]);

  const anlasmaliSayisi = useMemo(() => firmalar.filter((f) => f.aktif).length, [firmalar]);
  const pasifSayisi = Math.max(0, firmalar.length - anlasmaliSayisi);

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    return firmalar.filter((f) => {
      if (sozlesmeFiltre === 'active' && !f.aktif) return false;
      if (sozlesmeFiltre === 'passive' && f.aktif) return false;
      if (!q) return true;
      const saman = `${f.firma_adi || ''} ${f.firma_kodu || ''} ${f.kaynak || ''}`.toLocaleLowerCase('tr-TR');
      return saman.includes(q);
    });
  }, [firmalar, arama, sozlesmeFiltre]);

  const toplamSayfa = Math.max(1, Math.ceil(filtrelenmis.length / SAYFA_BOYUTU));
  const sayfaVerisi = useMemo(() => {
    const bas = (sayfa - 1) * SAYFA_BOYUTU;
    return filtrelenmis.slice(bas, bas + SAYFA_BOYUTU);
  }, [filtrelenmis, sayfa]);

  function acFirmaDrawer(firma = null) {
    setHataMesaji('');
    if (firma) {
      setDuzenlenen(firma);
      setFirmaAdi(firma.firma_adi || '');
      setFirmaKodu(firma.firma_kodu || '');
      setBeseriAktif(firma.beseri_aktif !== false);
      setTegAktif(Boolean(firma.teg_aktif));
      setSozlesmeAktif(Boolean(firma.aktif));
    } else {
      setDuzenlenen(null);
      setFirmaAdi('');
      setFirmaKodu('');
      setBeseriAktif(yapi === 'med');
      setTegAktif(yapi === 'teg');
      setSozlesmeAktif(true);
    }
    setDrawerOpen(true);
  }

  async function handleKaydet() {
    const temizAd = firmaAdi.trim();
    const temizKod = firmaKodu.trim();
    if (!temizAd || (!beseriAktif && !tegAktif)) {
      setHataMesaji('Resmi firma unvanı ve en az bir faaliyet alanı seçilmelidir.');
      return;
    }
    if (!temizKod) {
      setHataMesaji('Tekil firma giriş kodu zorunludur.');
      return;
    }

    setKaydediliyor(true);
    setHataMesaji('');
    try {
      const res = await fetch('/fast/api/admin/firms', {
        method: duzenlenen ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(duzenlenen ? { id: duzenlenen.id } : {}),
          firma_adi: temizAd,
          firma_kodu: temizKod,
          beseri_aktif: beseriAktif,
          teg_aktif: tegAktif,
          aktif: sozlesmeAktif,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setHataMesaji(json.error || 'Firma kaydedilemedi.');
      } else {
        toast.success(duzenlenen ? 'Firma bilgileri ve sözleşme güncellendi.' : 'Yeni firma tanımlandı.');
        setDrawerOpen(false);
        await yukleFirmalar();
        onDataChanged?.();
      }
    } catch {
      setHataMesaji('Bağlantı hatası oluştu.');
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Firma Yönetimi</h1>
          <p className="fadmin-subtitle">
            {YAPI_ETIKETLERI[yapi]} merkezi kataloğundan firmaları devreye alın; sözleşme ve portföy yetkilerini yönetin.
          </p>
        </div>
        <button
          type="button"
          className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
          onClick={() => acFirmaDrawer(null)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Firma ekle</span>
        </button>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div className="fadmin-mini-grid">
        <div className="fadmin-mini">
          <h3>Merkezi firma kataloğu</h3>
          <strong>{fmt(firmalar.length)}</strong>
          <small>{YAPI_ETIKETLERI[yapi]} alanındaki firmalar</small>
        </div>
        <div className="fadmin-mini">
          <h3>Anlaşmalı firmalar</h3>
          <strong>{fmt(anlasmaliSayisi)}</strong>
          <small>Giriş ve CPR üretim yetkisi açık</small>
        </div>
        <div className="fadmin-mini">
          <h3>Pasif / referans firmalar</h3>
          <strong>{fmt(pasifSayisi)}</strong>
          <small>Rakip referans havuzunda korunur</small>
        </div>
      </div>

      <div className="fadmin-panel">
        <div className="fadmin-toolbar">
          <div className="fadmin-filters">
            <div className="fadmin-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Firma adı veya kodu ara"
                placeholder="Firma adı veya giriş kodu ara..."
                value={arama}
                onChange={(e) => {
                  setArama(e.target.value);
                  setSayfa(1);
                }}
              />
            </div>

            <select
              className="fadmin-select"
              aria-label="Sözleşme durumu filtresi"
              value={sozlesmeFiltre}
              onChange={(e) => {
                setSozlesmeFiltre(e.target.value);
                setSayfa(1);
              }}
            >
              <option value="all">Tüm sözleşmeler ({fmt(firmalar.length)})</option>
              <option value="active">Anlaşmalı ({fmt(anlasmaliSayisi)})</option>
              <option value="passive">Pasif / referans ({fmt(pasifSayisi)})</option>
            </select>
          </div>

          <button type="button" className="fadmin-btn" onClick={onOpenSyncDrawer}>
            <RefreshCw size={14} aria-hidden="true" />
            <span>Katalog güncelle</span>
          </button>
        </div>

        {loading ? (
          <div className="fadmin-empty">
            <Loader2 size={18} className="ui-spin" aria-hidden="true" style={{ display: 'inline-block', marginRight: 8 }} />
            Firma kataloğu yükleniyor...
          </div>
        ) : (
          <>
            <div className="fadmin-table-wrap">
              <table className="fadmin-table">
                <thead>
                  <tr>
                    <th>Firma / kaynak</th>
                    <th>Portföy yetkisi</th>
                    <th>Sözleşme</th>
                    <th>Firma kodu</th>
                    <th>Katalog ürünü</th>
                    <th>Saha ekibi</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {sayfaVerisi.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        <div className="fadmin-empty">Arama veya filtre kriterine uygun firma bulunamadı.</div>
                      </td>
                    </tr>
                  ) : (
                    sayfaVerisi.map((f) => {
                      const urunAdet = yapi === 'med' ? (f.urun_sayisi || 0) : (f.teg_urun_sayisi || 0);
                      return (
                        <tr key={f.id}>
                          <td>
                            <strong>{f.firma_adi}</strong>
                            <small>{f.kaynak}</small>
                          </td>
                          <td>
                            <div className="fadmin-tagstack">
                              {f.beseri_aktif && <ScopeTag yapi="med" />}
                              {f.teg_aktif && <ScopeTag yapi="teg" />}
                            </div>
                          </td>
                          <td>
                            <span className={`fadmin-badge ${f.aktif ? 'fadmin-badge--on' : 'fadmin-badge--off'}`}>
                              {f.aktif ? 'Anlaşmalı' : 'Pasif / referans'}
                            </span>
                          </td>
                          <td>
                            <code>{f.firma_kodu || '—'}</code>
                          </td>
                          <td>
                            {fmt(urunAdet)} {yapi === 'med' ? 'ilaç' : 'TEG'}
                          </td>
                          <td>{fmt(f.saha_ekibi_sayisi || 0)}</td>
                          <td>
                            <button type="button" className="fadmin-btn" onClick={() => acFirmaDrawer(f)}>
                              <span>Yönet</span>
                              <ArrowRight size={13} aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="fadmin-table-foot">
              <span>
                Toplam {fmt(filtrelenmis.length)} firmadan {sayfaVerisi.length} kayıt gösteriliyor (Sayfa {sayfa}/{toplamSayfa})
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

      <p className="fadmin-note">
        Bir firma pasife alındığında bağlı yönetici ve mümessillerin sistem erişimi kapanır; geçmiş CPR, arşiv ve rapor kayıtları korunur. Pasif firma ürünleri yalnızca kendi yapısı içinde rakip referansı olarak kullanılır.
      </p>

      <AdminDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        eyebrow={YAPI_ETIKETLERI[yapi]}
        title={duzenlenen ? 'Firma yönetimi' : 'Yeni firma tanımla'}
        subtitle="Sözleşme durumu, resmi unvan, tekil giriş kodu ve faaliyet alanı yetkileri."
        footer={
          <>
            <button type="button" className="fadmin-btn" onClick={() => setDrawerOpen(false)} disabled={kaydediliyor}>
              Vazgeç
            </button>
            <button
              type="button"
              className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
              onClick={handleKaydet}
              disabled={kaydediliyor}
            >
              {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </>
        }
      >
        <div className="fadmin-field">
          <label htmlFor="fadmin-cname">Resmi firma unvanı</label>
          <input
            id="fadmin-cname"
            className="fadmin-input"
            value={firmaAdi}
            onChange={(e) => setFirmaAdi(e.target.value)}
            placeholder="Örn. Sanovel İlaç San. ve Tic. A.Ş."
          />
        </div>

        <div className="fadmin-field">
          <label htmlFor="fadmin-ccode">Tekil firma giriş kodu</label>
          <input
            id="fadmin-ccode"
            className="fadmin-input"
            value={firmaKodu}
            onChange={(e) => setFirmaKodu(e.target.value)}
            placeholder="Örn. sanovel, orzax..."
          />
        </div>

        <div className="fadmin-field">
          <label>Portföy / faaliyet alanı yetkisi</label>
          <label className="fadmin-check">
            <input
              type="checkbox"
              checked={beseriAktif}
              onChange={(e) => setBeseriAktif(e.target.checked)}
            />
            <ScopeTag yapi="med" />
            <span>Beşeri Tıbbi Ürünler</span>
          </label>
          <label className="fadmin-check">
            <input
              type="checkbox"
              checked={tegAktif}
              onChange={(e) => setTegAktif(e.target.checked)}
            />
            <ScopeTag yapi="teg" />
            <span>Takviye Edici Gıdalar</span>
          </label>
        </div>

        <div className="fadmin-field">
          <label htmlFor="fadmin-cactive">Sözleşme durumu</label>
          <select
            id="fadmin-cactive"
            className="fadmin-input"
            value={sozlesmeAktif ? 'true' : 'false'}
            onChange={(e) => setSozlesmeAktif(e.target.value === 'true')}
          >
            <option value="true">Anlaşmalı / aktif (Sisteme giriş ve CPR üretimi açık)</option>
            <option value="false">Pasif / referans (Sözleşme yok veya sonlandırılmış)</option>
          </select>
        </div>

        <div className="fadmin-info-band">
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Erişim ilkesi</strong>
            Pasife alma işlemi firmaya bağlı yöneticilerin ve mümessillerin sistem erişimini anında kapatır. Kayıtlı geçmiş veriler ve rakip ürün referansları silinmez.
          </div>
        </div>

        {hataMesaji && (
          <p style={{ color: '#e30a17', fontSize: 12.5, fontWeight: 600, marginTop: 10 }}>
            {hataMesaji}
          </p>
        )}
      </AdminDrawer>
    </div>
  );
}
