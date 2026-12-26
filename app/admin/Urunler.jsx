'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Sparkles, Loader2, ArrowLeft, ExternalLink, Search, Eye, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import { SearchableSelect } from '../components/ui/SearchableSelect';
import { useToast } from '../components/ui/Toast';

const KUB_KISIT_ETIKETLERI = [
  { key: 'cocuk', label: 'Çocuk (0–17)' },
  { key: 'ileri_yas', label: 'İleri Yaş (65+)' },
  { key: 'gebelik', label: 'Gebelik / Emzirme' },
  { key: 'bobrek', label: 'Böbrek yetmezliği' },
  { key: 'karaciger', label: 'Karaciğer yetmezliği' },
];

function cikarKubKisitListesi(populasyonUyarilari) {
  if (!populasyonUyarilari || typeof populasyonUyarilari !== 'object') return [];
  return KUB_KISIT_ETIKETLERI
    .map(({ key, label }) => ({
      key,
      label,
      mesaj: String(populasyonUyarilari[key] || '').trim(),
    }))
    .filter(item => Boolean(item.mesaj));
}

function Badge({ aktif }) {
  return (
    <span className={`admin-badge ${aktif ? 'admin-badge--active' : 'admin-badge--passive'}`}>
      {aktif ? 'Aktif' : 'Pasif'}
    </span>
  );
}

export default function Urunler() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = currentUser?.rol === 'admin';

  const [firmalar, setFirmalar] = useState([]);
  const [seciliFirmaId, setSeciliFirmaId] = useState(isAdmin ? '' : (currentUser?.firma_id || ''));
  const [urunler, setUrunler] = useState([]);
  const [loading, setLoading] = useState(true);

  const [arama, setArama] = useState('');
  const [durumFiltre, setDurumFiltre] = useState('tumu'); // tumu | aktif | pasif | kub_hazir
  const [kubYuklenenIdler, setKubYuklenenIdler] = useState({});

  // Detay (salt okunur KÜB inceleme) görünümü
  const [incelenenUrun, setIncelenenUrun] = useState(null);
  const [detayYukleniyor, setDetayYukleniyor] = useState(false);

  const yukleFirmaUrunleri = useCallback(async (hedefFirmaId) => {
    if (!hedefFirmaId) {
      setUrunler([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/urun/list?firma_id=${encodeURIComponent(hedefFirmaId)}&tum_durumlar=1`);
      const data = await res.json();
      if (data.success) {
        setUrunler(data.urunler || []);
      }
    } catch {
      toast.error('Ürün listesi yüklenemedi.');
    }
    setLoading(false);
  }, [toast]);

  useEffect(() => {
    let iptal = false;
    if (isAdmin) {
      fetch('/api/admin/firms')
        .then(r => r.json())
        .then(data => {
          if (iptal || !data.success) return;
          const liste = data.data || [];
          setFirmalar(liste);
          const varsayilan =
            liste.find(f => f.aktif && (f.urun_sayisi || 0) > 0) ||
            liste.find(f => (f.urun_sayisi || 0) > 0) ||
            liste[0];
          if (varsayilan) {
            const idStr = String(varsayilan.id);
            setSeciliFirmaId(idStr);
            yukleFirmaUrunleri(idStr);
          } else {
            setLoading(false);
          }
        })
        .catch(() => {
          if (!iptal) setLoading(false);
        });
    } else {
      const fId = currentUser?.firma_id ? String(currentUser.firma_id) : '';
      if (fId) {
        yukleFirmaUrunleri(fId);
      } else {
        setLoading(false);
      }
    }
    return () => { iptal = true; };
  }, [isAdmin, currentUser?.firma_id, yukleFirmaUrunleri]);

  function handleFirmaDegis(yeniFirmaId) {
    setSeciliFirmaId(yeniFirmaId);
    setIncelenenUrun(null);
    setArama('');
    yukleFirmaUrunleri(yeniFirmaId);
  }

  async function handleAktifDegistir(urun, e) {
    if (e) e.stopPropagation();
    const yeniAktif = !urun.aktif;

    setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, aktif: yeniAktif } : u)));
    if (incelenenUrun?.id === urun.id) {
      setIncelenenUrun(prev => (prev ? { ...prev, aktif: yeniAktif } : prev));
    }

    try {
      const res = await fetch(`/api/admin/urunler?id=${encodeURIComponent(urun.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ aktif: yeniAktif }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      toast.success(yeniAktif ? `${urun.urun_adi} tanıtıma açıldı.` : `${urun.urun_adi} pasife alındı.`);
    } catch {
      setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, aktif: urun.aktif } : u)));
      if (incelenenUrun?.id === urun.id) {
        setIncelenenUrun(prev => (prev ? { ...prev, aktif: urun.aktif } : prev));
      }
      toast.error('Ürün durumu güncellenemedi.');
    }
  }

  async function handleKubYukle(urun, { yenidenOku = false } = {}) {
    setKubYuklenenIdler(prev => ({ ...prev, [urun.id]: true }));
    try {
      const res = await fetch('/api/urun/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urun_id: urun.id, yeniden_oku: yenidenOku }),
      });
      const data = await res.json();
      if (data.success && data.bulundu && data.urun) {
        const guncel = {
          ...data.urun,
          kub_hazir: true,
          ozellik_sayisi: Array.isArray(data.urun.ozellikler) ? data.urun.ozellikler.length : 0,
        };
        setUrunler(prev => prev.map(u => (u.id === urun.id ? { ...u, ...guncel } : u)));
        if (incelenenUrun?.id === urun.id) {
          setIncelenenUrun(guncel);
        }
        toast.success(
          data.kaynak === 'db'
            ? `${urun.urun_adi} KÜB bilgileri veritabanından getirildi.`
            : `${urun.urun_adi} KÜB bilgileri TİTCK'ten yüklendi ve kaydedildi.`
        );
      } else {
        toast.error(`${urun.urun_adi} için TİTCK KÜB belgesine ulaşılamadı.`);
      }
    } catch {
      toast.error('KÜB yüklenirken bağlantı hatası oluştu.');
    } finally {
      setKubYuklenenIdler(prev => {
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
      // Yalnızca veritabanındaki mevcut detayı oku (hydrate=0); yüklüyse salt okunur gösterir
      const res = await fetch(`/api/urun/detail?id=${encodeURIComponent(urun.id)}&hydrate=0`);
      const data = await res.json();
      if (data.success && data.urun) {
        setIncelenenUrun({
          ...urun,
          ...data.urun,
        });
      }
    } catch {
      toast.error('Ürün detayı okunamadı.');
    }
    setDetayYukleniyor(false);
  }

  const firmaOptions = useMemo(
    () =>
      firmalar.map(f => ({
        value: String(f.id),
        label: `${f.firma_adi}${f.aktif ? ' (Aktif)' : ''}`,
        group: f.aktif ? 'Anlaşmalı / Aktif Firmalar' : 'Diğer TİTCK Firmaları',
        searchText: `${f.firma_adi} ${f.firma_kodu || ''}`,
      })),
    [firmalar]
  );

  const sayaclar = useMemo(() => {
    let aktif = 0;
    let kubHazir = 0;
    for (const u of urunler) {
      if (u.aktif) aktif++;
      if (u.kub_hazir) kubHazir++;
    }
    return {
      toplam: urunler.length,
      aktif,
      pasif: urunler.length - aktif,
      kubHazir,
    };
  }, [urunler]);

  const filtrelenmisUrunler = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    return urunler.filter(u => {
      if (durumFiltre === 'aktif' && !u.aktif) return false;
      if (durumFiltre === 'pasif' && u.aktif) return false;
      if (durumFiltre === 'kub_hazir' && !u.kub_hazir) return false;
      if (!q) return true;
      const metin = `${u.urun_adi || ''} ${u.etken_madde || ''} ${u.kullanim_sekli || ''} ${u.atc_kodu_4 || ''}`.toLocaleLowerCase('tr-TR');
      return metin.includes(q);
    });
  }, [urunler, arama, durumFiltre]);

  if (incelenenUrun) {
    const kubYukleniyor = Boolean(kubYuklenenIdler[incelenenUrun.id]);
    const ozellikListesi = Array.isArray(incelenenUrun.ozellikler) ? incelenenUrun.ozellikler : [];
    const endikasyonListesi = Array.isArray(incelenenUrun.endikasyonlar) ? incelenenUrun.endikasyonlar : [];
    const kubKisitListesi = cikarKubKisitListesi(incelenenUrun.populasyon_uyarilari);
    const kubHazir = Boolean(incelenenUrun.kub_hazir || (ozellikListesi.length > 0 && endikasyonListesi.length > 0));

    return (
      <div className="admin-product-page">
        <div className="admin-product-page__header">
          <div className="admin-product-page__title-wrap">
            <Button variant="ghost" size="small" onClick={() => setIncelenenUrun(null)}>
              <ArrowLeft size={14} aria-hidden="true" />
              <span>Ürünlere Dön</span>
            </Button>
            <h2 className="admin-product-page__title">
              {incelenenUrun.urun_adi} — {incelenenUrun.kullanim_sekli || 'Form Belirtilmedi'}
            </h2>
            <Badge aktif={incelenenUrun.aktif} />
          </div>

          <div className="admin-form__actions">
            {(!kubHazir || isAdmin) && (
              <Button
                variant={kubHazir ? 'ghost' : 'primary'}
                size="small"
                onClick={() => handleKubYukle(incelenenUrun, { yenidenOku: kubHazir && isAdmin })}
                disabled={kubYukleniyor}
              >
                {kubYukleniyor ? (
                  <Loader2 size={14} className="ui-spin" aria-hidden="true" />
                ) : (
                  <Sparkles size={14} aria-hidden="true" />
                )}
                <span>
                  {kubYukleniyor
                    ? "TİTCK'ten Yükleniyor..."
                    : kubHazir
                      ? "TİTCK'ten Yenile"
                      : "TİTCK'ten KÜB Yükle"}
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
            <h3 className="admin-product-section__title">TİTCK Katalog Kimliği (Salt Okunur)</h3>
            <div className="admin-readonly-list">
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Ürün Adı</span>
                <span className="admin-readonly-item__value">{incelenenUrun.urun_adi}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Etken Madde</span>
                <span className="admin-readonly-item__value">{incelenenUrun.etken_madde || 'KÜB yüklendiğinde tamamlanır'}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Farmasötik Form</span>
                <span className="admin-readonly-item__value">{incelenenUrun.kullanim_sekli || '—'}</span>
              </div>
              <div className="admin-readonly-item">
                <span className="admin-readonly-item__label">Tedavi Alanı (ATC)</span>
                <span className="admin-readonly-item__value">{incelenenUrun.atc_kodu_4 || incelenenUrun.atc_kodu || '—'}</span>
              </div>
            </div>

            {incelenenUrun.kub_adresi && (
              <div className="admin-kub-notice">
                <span>Resmi TİTCK KÜB kaynağı doğrulandı (salt okunur).</span>
                <a href={incelenenUrun.kub_adresi} target="_blank" rel="noopener noreferrer" className="admin-kub-link">
                  <span>TİTCK KÜB PDF</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              </div>
            )}

            {kubKisitListesi.length > 0 && (
              <div className="kart3-kub-strip" role="note" aria-label="KÜB Kısıtları">
                <div className="kart3-kub-strip__header">
                  <AlertTriangle size={13} className="kart3-kub-strip__icon" aria-hidden="true" />
                  <span>KÜB Popülasyon Kısıtları</span>
                </div>
                <ul className="kart3-kub-strip__list">
                  {kubKisitListesi.map(item => (
                    <li key={item.key}>
                      <strong>{item.label}:</strong> {item.mesaj}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section className="admin-product-section">
            <h3 className="admin-product-section__title">
              KÜB Farmakolojik Özellikleri ({ozellikListesi.length})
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
                <p>Bu ürünün KÜB özellikleri henüz veritabanına yüklenmemiş.</p>
                <p className="admin-kub-empty__sub">
                  Üstteki <strong>&quot;TİTCK&apos;ten KÜB Yükle&quot;</strong> butonuna tıklayarak şimdi yükleyebilirsiniz; yüklemezseniz temsilci ürünü ilk seçtiğinde otomatik yüklenir.
                </p>
              </div>
            )}
          </section>
        </div>

        <section className="admin-product-section admin-product-section--full">
          <h3 className="admin-product-section__title">
            Onaylı Endikasyonlar ve Pozolojiler ({endikasyonListesi.length})
          </h3>
          {detayYukleniyor ? (
            <div className="admin-panel__loading">Yükleniyor...</div>
          ) : endikasyonListesi.length > 0 ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th className="th--nowrap">#</th>
                    <th>Onaylı Endikasyon</th>
                    <th>KÜB Pozolojisi</th>
                  </tr>
                </thead>
                <tbody>
                  {endikasyonListesi.map((satir, idx) => (
                    <tr key={idx}>
                      <td className="td--muted td--nowrap">{idx + 1}</td>
                      <td className="td--bold">{satir.endikasyon}</td>
                      <td>{satir.pozoloji}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="admin-kub-empty">
              Onaylı endikasyon ve pozoloji bilgileri KÜB yüklendiğinde bu alanda salt okunur olarak listelenir.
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
            label="Firma Kataloğu Seçiniz"
            sheetTitle="Firma Seçiniz"
            value={seciliFirmaId}
            onChange={handleFirmaDegis}
            options={firmaOptions}
            placeholder="Firma seçiniz..."
            searchPlaceholder="Firma adı veya kodu ara..."
            clearable={false}
            preserveLegacyValue={false}
          />
        </div>
      )}

      <div className="admin-panel__toolbar admin-panel__toolbar--wrap">
        <div className="admin-filter-group">
          <button
            type="button"
            onClick={() => setDurumFiltre('tumu')}
            className={`admin-filter-pill${durumFiltre === 'tumu' ? ' admin-filter-pill--active' : ''}`}
          >
            Tümü ({sayaclar.toplam})
          </button>
          <button
            type="button"
            onClick={() => setDurumFiltre('aktif')}
            className={`admin-filter-pill${durumFiltre === 'aktif' ? ' admin-filter-pill--active' : ''}`}
          >
            Tanıtımda / Aktif ({sayaclar.aktif})
          </button>
          <button
            type="button"
            onClick={() => setDurumFiltre('pasif')}
            className={`admin-filter-pill${durumFiltre === 'pasif' ? ' admin-filter-pill--active' : ''}`}
          >
            Pasif ({sayaclar.pasif})
          </button>
          <button
            type="button"
            onClick={() => setDurumFiltre('kub_hazir')}
            className={`admin-filter-pill${durumFiltre === 'kub_hazir' ? ' admin-filter-pill--active' : ''}`}
          >
            KÜB Yüklü ({sayaclar.kubHazir})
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
          placeholder="Ürün adı, etken madde, form veya ATC kodu ara..."
        />
        {arama && (
          <span className="admin-search-bar__count">{filtrelenmisUrunler.length} sonuç</span>
        )}
      </div>

      {loading ? (
        <div className="admin-panel__loading">Yükleniyor...</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Ürün Adı</th>
                <th>Farmasötik Form</th>
                <th className="th--nowrap">ATC</th>
                <th className="th--nowrap">TİTCK KÜB</th>
                <th className="th--nowrap">Durum</th>
                <th className="th--right th--nowrap">İşlem</th>
              </tr>
            </thead>
            <tbody>
              {filtrelenmisUrunler.map(u => {
                const yukleniyor = Boolean(kubYuklenenIdler[u.id]);
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="td--bold">{u.urun_adi}</div>
                      {u.etken_madde && (
                        <div className="admin-subtext">{u.etken_madde}</div>
                      )}
                    </td>
                    <td>{u.kullanim_sekli || '—'}</td>
                    <td className="td--nowrap">
                      <span className="admin-badge admin-badge--atc">
                        {u.atc_kodu_4 || u.atc_kodu || '—'}
                      </span>
                    </td>
                    <td className="td--nowrap">
                      {u.kub_hazir ? (
                        <span className="admin-kub-ready">
                          <CheckCircle2 size={13} aria-hidden="true" />
                          <span>KÜB Yüklü</span>
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="small"
                          onClick={() => handleKubYukle(u)}
                          disabled={yukleniyor}
                        >
                          {yukleniyor ? (
                            <Loader2 size={13} className="ui-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles size={13} aria-hidden="true" />
                          )}
                          <span>{yukleniyor ? 'Yükleniyor...' : "TİTCK'ten Yükle"}</span>
                        </Button>
                      )}
                    </td>
                    <td className="td--nowrap">
                      <Badge aktif={u.aktif} />
                    </td>
                    <td className="td--right td--nowrap">
                      <div className="admin-row-actions">
                        <Button variant="ghost" size="small" onClick={() => handleIncele(u)}>
                          <Eye size={13} aria-hidden="true" />
                          <span>İncele</span>
                        </Button>
                        <button
                          type="button"
                          onClick={(e) => handleAktifDegistir(u, e)}
                          className={`admin-toggle-btn ${u.aktif ? 'admin-toggle-btn--deactivate' : 'admin-toggle-btn--activate'}`}
                        >
                          {u.aktif ? 'Pasif Yap' : 'Aktif Yap'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtrelenmisUrunler.length === 0 && (
                <tr>
                  <td colSpan={6} className="admin-empty-cell">
                    Bu filtreye uygun ürün bulunamadı.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
