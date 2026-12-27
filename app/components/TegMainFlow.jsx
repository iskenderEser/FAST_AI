'use client';

import { useState, useEffect, useMemo } from 'react';
import { Sparkles, Loader2, AlertTriangle, Copy, Check, ExternalLink, ShieldCheck } from 'lucide-react';
import { useFastCPR } from '../context/FastCPRContext';
import { Accordion } from './ui/Accordion';
import { Button } from './ui/Button';
import { ReadonlyField } from './ui/ReadonlyField';
import { SearchableSelect } from './ui/SearchableSelect';
import { Pill } from './ui/Pill';
import { useToast } from './ui/Toast';

const YAS_SECENEKLERI = [
  { id: '4-10 yaş', label: '4–10 yaş' },
  { id: '11+ yaş', label: '11+ yaş' },
  { id: '18+ yaş', label: '18+ yaş' },
];

const STIL_META = {
  activist: { label: 'Activist', desc: 'Yeni, deneyimsel, hızlı' },
  reflector: { label: 'Reflector', desc: 'Gözlemci, dikkatli, dengeli' },
  theorist: { label: 'Theorist', desc: 'Yapısal, veriye dayalı' },
  pragmatist: { label: 'Pragmatist', desc: 'Pratik, doğrudan, uygulanabilir' },
};

export default function TegMainFlow() {
  const { learningStyles } = useFastCPR();
  const { toast } = useToast();

  const [urunler, setUrunler] = useState([]);
  const [rakipKatalog, setRakipKatalog] = useState([]);
  const [listeYukleniyor, setListeYukleniyor] = useState(true);

  const [seciliUrunId, setSeciliUrunId] = useState('');
  const [seciliUrunDetay, setSeciliUrunDetay] = useState(null);
  const [icerikLoading, setIcerikLoading] = useState(false);

  const [yasGrubu, setYasGrubu] = useState('11+ yaş');
  const [seciliBeyan, setSeciliBeyan] = useState('');

  const [ihtiyacOnerileri, setIhtiyacOnerileri] = useState([]);
  const [seciliIhtiyac, setSeciliIhtiyac] = useState('');
  const [ihtiyacLoading, setIhtiyacLoading] = useState(false);

  const [seciliRakipId, setSeciliRakipId] = useState('');

  const [cprByStyle, setCprByStyle] = useState({});
  const [uretimLoading, setUretimLoading] = useState({});
  const [kopyalananStil, setKopyalananStil] = useState('');

  useEffect(() => {
    let iptal = false;
    Promise.all([
      fetch('/api/teg/rep-catalog?mode=own').then(r => r.json()),
      fetch('/api/teg/rep-catalog?mode=competitors').then(r => r.json()),
    ])
      .then(([ownData, compData]) => {
        if (iptal) return;
        if (ownData?.success) setUrunler(ownData.urunler || []);
        if (compData?.success) setRakipKatalog(compData.katalog || []);
      })
      .catch(() => {
        if (!iptal) toast.error('TEG ürün kataloğu yüklenemedi.');
      })
      .finally(() => {
        if (!iptal) setListeYukleniyor(false);
      });
    return () => { iptal = true; };
  }, [toast]);

  const urunOptions = useMemo(
    () =>
      urunler.map(u => ({
        value: String(u.id),
        label: u.urun_adi,
        group: u.ana_firma || 'TEG Ürünleri',
        searchText: `${u.urun_adi} ${u.marka || ''} ${u.barkod || ''} ${u.alt_kategori || ''}`,
      })),
    [urunler]
  );

  const rakipOptions = useMemo(
    () =>
      rakipKatalog
        .filter(r => String(r.id) !== seciliUrunId)
        .map(r => ({
          value: String(r.id),
          label: `${r.urun_adi}${r.farmasotik_form ? ` — ${r.farmasotik_form}` : ''}`,
          group: r.alt_kategori || 'Diğer TEG',
          searchText: `${r.urun_adi} ${r.marka || ''} ${r.ana_firma || ''} ${r.barkod || ''} ${r.alt_kategori || ''}`,
        })),
    [rakipKatalog, seciliUrunId]
  );

  const beyanOptions = useMemo(
    () =>
      (seciliUrunDetay?.beyanlar || []).map(b => ({
        value: b.beyan_metni,
        label: b.beyan_metni,
        searchText: b.beyan_metni,
      })),
    [seciliUrunDetay]
  );

  const ihtiyacOptions = useMemo(
    () => ihtiyacOnerileri.map(metin => ({ value: metin, label: metin, searchText: metin })),
    [ihtiyacOnerileri]
  );

  const melatoninEngelli = Boolean(
    seciliUrunDetay && /melatonin/i.test(String(seciliUrunDetay.mevzuat_uyarisi || ''))
  );
  const onsekizUstuKisit = Boolean(
    seciliUrunDetay && (
      (seciliUrunDetay.yas_ve_kullanim?.mevzuat_kontrolleri || []).some(k => Number(k?.yas_alt_siniri) >= 18) ||
      /18 yaş altı/i.test(String(seciliUrunDetay.mevzuat_uyarisi || ''))
    )
  );

  async function handleUrunSec(yeniId) {
    setSeciliUrunId(yeniId || '');
    setSeciliBeyan('');
    setIhtiyacOnerileri([]);
    setSeciliIhtiyac('');
    setCprByStyle({});
    setSeciliRakipId('');

    if (!yeniId) {
      setSeciliUrunDetay(null);
      return;
    }

    const ozet = urunler.find(u => String(u.id) === String(yeniId)) || null;
    setSeciliUrunDetay(ozet);
    setIcerikLoading(true);

    try {
      // İlk seçimde içerik kartı DB'de yoksa 1 kez okuyup kalıcı kaydeder; sonraki seçimlerde DB'den gelir
      const res = await fetch('/api/teg/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teg_urun_id: yeniId }),
      });
      const data = await res.json();
      if (data.success && data.urun) {
        setSeciliUrunDetay(data.urun);
        const k18 = (data.urun.yas_ve_kullanim?.mevzuat_kontrolleri || []).some(k => Number(k?.yas_alt_siniri) >= 18) ||
          /18 yaş altı/i.test(String(data.urun.mevzuat_uyarisi || ''));
        if (k18) setYasGrubu('18+ yaş');
        const beyanlar = data.urun.beyanlar || [];
        if (beyanlar.length === 1) {
          setSeciliBeyan(beyanlar[0].beyan_metni);
        }
        if (!data.bulundu) {
          toast.error(`${data.urun.urun_adi} için güvenilir etiket içerik tablosu bulunamadı.`);
        }
      } else {
        toast.error(data.error || 'TEG içerik kartı yüklenemedi.');
      }
    } catch {
      toast.error('TEG içerik kartı alınırken hata oluştu.');
    }
    setIcerikLoading(false);
  }

  function handleBeyanDegis(yeniBeyan) {
    setSeciliBeyan(yeniBeyan || '');
    setIhtiyacOnerileri([]);
    setSeciliIhtiyac('');
    setCprByStyle({});
  }

  async function handleIhtiyacUret() {
    if (!seciliUrunId || !seciliBeyan) {
      toast.error('Önce ürün ve TİTCK onaylı sağlık beyanı seçin.');
      return;
    }
    setIhtiyacLoading(true);
    try {
      const res = await fetch('/api/teg/suggest-needs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teg_urun_id: seciliUrunId,
          beyan_metni: seciliBeyan,
          yas_grubu: yasGrubu,
          haric_tut: ihtiyacOnerileri,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.oneriler)) {
        setIhtiyacOnerileri(data.oneriler);
        if (data.oneriler.length === 0) {
          toast.error('Uygun günlük ihtiyaç cümlesi üretilemedi, tekrar deneyin.');
        }
      } else {
        toast.error(data.error || 'İhtiyaç cümleleri üretilemedi.');
      }
    } catch {
      toast.error('İhtiyaç cümleleri alınırken hata oluştu.');
    }
    setIhtiyacLoading(false);
  }

  async function handleCprUret(stil) {
    if (!seciliUrunId || !seciliBeyan || !seciliIhtiyac) {
      toast.error('TEG ürünü, onaylı sağlık beyanı ve günlük ihtiyaç cümlesini seçin.');
      return;
    }
    setUretimLoading(prev => ({ ...prev, [stil]: true }));
    try {
      const res = await fetch('/api/teg/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teg_urun_id: seciliUrunId,
          rakip_teg_id: seciliRakipId || null,
          beyan_metni: seciliBeyan,
          ihtiyac_cumlesi: seciliIhtiyac,
          stil,
          yas_grubu: yasGrubu,
        }),
      });
      const data = await res.json();
      if (data.success && data.cpr) {
        setCprByStyle(prev => ({ ...prev, [stil]: data }));
      } else {
        toast.error(data.error || 'TEG CPR üretilemedi.');
      }
    } catch {
      toast.error('TEG CPR üretilirken bağlantı hatası oluştu.');
    }
    setUretimLoading(prev => ({ ...prev, [stil]: false }));
  }

  async function handleKopyala(stil, metin) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalananStil(stil);
      toast.success('CPR metni kopyalandı.');
      setTimeout(() => setKopyalananStil(''), 1800);
    } catch {
      toast.error('Kopyalanamadı.');
    }
  }

  const bilesenler = Array.isArray(seciliUrunDetay?.bilesenler) ? seciliUrunDetay.bilesenler : [];
  const aktifStiller = Array.isArray(learningStyles) ? learningStyles : [];
  const seciliRakipObj = rakipKatalog.find(r => String(r.id) === seciliRakipId) || null;
  const beyanlar = seciliUrunDetay?.beyanlar || [];

  return (
    <>
      <Accordion
        title="Takviye Edici Gıda (TEG) Seçimi"
        subtitle="İçerik kartı ve TİTCK onaylı sağlık beyanı"
        defaultOpen={true}
        counterBadge={seciliUrunDetay ? 'Hazır' : null}
      >
        <div className="kart3-stack">
          <SearchableSelect
            label="TEG Ürünü Seçiniz"
            value={seciliUrunId}
            onChange={handleUrunSec}
            options={urunOptions}
            placeholder={listeYukleniyor ? 'Katalog yükleniyor...' : 'Seçiniz...'}
            searchPlaceholder="Ürün, marka, barkod veya firma ara..."
            preserveLegacyValue={false}
          />

          {seciliUrunDetay && (
            <>
              <div className="ui-divider" />
              <div className="kart3-grid3">
                <ReadonlyField label="Kategori" value={seciliUrunDetay.alt_kategori || '—'} />
                <ReadonlyField label="Form" value={seciliUrunDetay.farmasotik_form || '—'} />
                <ReadonlyField
                  label="Günlük Doz"
                  value={seciliUrunDetay.yas_ve_kullanim?.gunluk_doz || ''}
                  placeholder={icerikLoading ? 'İçerik okunuyor...' : 'İçerik kartı yüklenince gelir'}
                />
              </div>

              {icerikLoading && (
                <div className="admin-panel__loading">
                  <Loader2 size={15} className="ui-spin" aria-hidden="true" /> Etiket içerik kartı okunuyor ve sağlık beyanları eşleştiriliyor...
                </div>
              )}

              {!icerikLoading && bilesenler.length > 0 && (
                <div className="teg-bilesen-ozet">
                  <div className="teg-bilesen-ozet__title">
                    <ShieldCheck size={13} aria-hidden="true" />
                    <span>Etiket İçeriği ({bilesenler.length} bileşen)</span>
                    {seciliUrunDetay.icerik_adresi && (
                      <a
                        href={seciliUrunDetay.icerik_adresi}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="admin-kub-link"
                      >
                        <span>Kaynak</span>
                        <ExternalLink size={11} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <div className="teg-bilesen-chips">
                    {bilesenler.slice(0, 8).map((b, idx) => (
                      <span key={idx} className="teg-bilesen-chip">
                        <strong>{b.ad}</strong>
                        {b.kimyasal_form ? ` (${b.kimyasal_form})` : ''}
                        {b.miktar !== null && b.miktar !== undefined ? `: ${b.miktar} ${b.birim || ''}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="ui-divider" />
              <div className="kart3-profil-box">
                <div className="kart3-profil-header">
                  <label className="ui-field__label">Hedef Yaş Grubu</label>
                  <span className="kart3-profil-badge">{yasGrubu}</span>
                </div>
                <div className="kart3-profil-row">
                  <span className="kart3-profil-row__label">Yaş Grubu</span>
                  <div className="kart3-profil-chips">
                    {YAS_SECENEKLERI.map(opt => {
                      const kapali = onsekizUstuKisit && opt.id === '4-10 yaş';
                      return (
                        <Pill
                          key={opt.id}
                          variant="default"
                          selected={yasGrubu === opt.id}
                          disabled={kapali}
                          title={kapali ? '18 yaş altı bireylerde kullanılmaz' : undefined}
                          onClick={() => setYasGrubu(opt.id)}
                        >
                          {opt.label}
                        </Pill>
                      );
                    })}
                  </div>
                </div>

                {seciliUrunDetay.mevzuat_uyarisi && (
                  <div className="kart3-kub-strip" role="note" aria-label="Mevzuat Uyarısı">
                    <div className="kart3-kub-strip__header">
                      <AlertTriangle size={13} className="kart3-kub-strip__icon" aria-hidden="true" />
                      <span>Mevzuat Uyarısı</span>
                    </div>
                    <p className="admin-teg-warn-text">{seciliUrunDetay.mevzuat_uyarisi}</p>
                  </div>
                )}
              </div>

              {!melatoninEngelli && !icerikLoading && (
                <>
                  <div className="ui-divider" />
                  <SearchableSelect
                    label="TİTCK Onaylı Sağlık Beyanı"
                    value={seciliBeyan}
                    onChange={handleBeyanDegis}
                    options={beyanOptions}
                    placeholder={
                      beyanlar.length > 0
                        ? 'Onaylı sağlık beyanı seçiniz...'
                        : 'Bu ürünün bileşenlerine bağlı standart Ek-1/Ek-2 beyanı henüz eşleşmedi'
                    }
                    searchPlaceholder="Sağlık beyanı ara..."
                    preserveLegacyValue={false}
                  />

                  {seciliBeyan && (
                    <div className="teg-need-row">
                      <div className="teg-need-row__head">
                        <label className="ui-field__label">Günlük İhtiyaç / Danışan Cümlesi</label>
                        <Button
                          variant="ghost"
                          size="small"
                          onClick={handleIhtiyacUret}
                          disabled={ihtiyacLoading}
                        >
                          {ihtiyacLoading ? (
                            <Loader2 size={13} className="ui-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles size={13} aria-hidden="true" />
                          )}
                          <span>{ihtiyacOnerileri.length > 0 ? 'Yeniden Üret' : '10 Cümle Üret'}</span>
                        </Button>
                      </div>
                      {ihtiyacOptions.length > 0 ? (
                        <SearchableSelect
                          value={seciliIhtiyac}
                          onChange={setSeciliIhtiyac}
                          options={ihtiyacOptions}
                          placeholder="Günlük ihtiyaç cümlesi seçiniz..."
                          searchPlaceholder="İhtiyaç ara..."
                          preserveLegacyValue={false}
                        />
                      ) : (
                        <div className="admin-subtext">
                          Seçili sağlık beyanına uygun 10 günlük ihtiyaç cümlesi oluşturmak için <strong>&quot;10 Cümle Üret&quot;</strong> butonuna basın.
                        </div>
                      )}
                    </div>
                  )}

                  <div className="ui-divider" />
                  <SearchableSelect
                    label="Rakip TEG Ürünü (İsteğe Bağlı)"
                    value={seciliRakipId}
                    onChange={setSeciliRakipId}
                    options={rakipOptions}
                    placeholder="Kıyaslamak için rakip TEG seçebilirsiniz..."
                    searchPlaceholder="Rakip ürün, marka veya barkod ara..."
                    preserveLegacyValue={false}
                  />
                  {seciliRakipObj && (
                    <div className="admin-subtext">
                      Rakip: <strong>{seciliRakipObj.urun_adi}</strong>
                      {seciliRakipObj.ana_firma ? ` — ${seciliRakipObj.ana_firma}` : ''}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </Accordion>

      <Accordion
        title="TEG Stil Bazlı CPR"
        subtitle="Sağlık beyanı uyumlu metin üretimi"
        defaultOpen={true}
        counterBadge={aktifStiller.length > 0 ? `${aktifStiller.length} stil` : null}
      >
        {aktifStiller.length === 0 ? (
          <div className="admin-kub-empty">
            Yukarıdaki <strong>Öğrenme Stili</strong> kartından en az bir stil seçin.
          </div>
        ) : (
          <div className="teg-style-list">
            {aktifStiller.map(stil => {
              const meta = STIL_META[stil] || { label: stil, desc: '' };
              const sonuc = cprByStyle[stil];
              const yukleniyor = Boolean(uretimLoading[stil]);

              return (
                <div key={stil} className="teg-style-card">
                  <div className="teg-style-card__head">
                    <div>
                      <div className="teg-style-card__title">{meta.label}</div>
                      <div className="admin-subtext">{meta.desc}</div>
                    </div>
                    <Button
                      variant="primary"
                      size="small"
                      onClick={() => handleCprUret(stil)}
                      disabled={yukleniyor || !seciliUrunId || !seciliBeyan || !seciliIhtiyac || melatoninEngelli}
                    >
                      {yukleniyor ? (
                        <Loader2 size={14} className="ui-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles size={14} aria-hidden="true" />
                      )}
                      <span>{yukleniyor ? 'Üretiliyor...' : 'TEG CPR Üret'}</span>
                    </Button>
                  </div>

                  {sonuc?.uyumluluk_uyarisi && (
                    <div className="kart3-kub-strip" role="note">
                      <div className="kart3-kub-strip__header">
                        <AlertTriangle size={13} className="kart3-kub-strip__icon" aria-hidden="true" />
                        <span>Mevzuat Kontrol Uyarısı</span>
                      </div>
                      <p className="admin-teg-warn-text">{sonuc.uyumluluk_uyarisi}</p>
                    </div>
                  )}

                  {sonuc?.cpr && (
                    <>
                      <div className="teg-cpr-text">
                        {sonuc.cpr.split(/\n\s*\n/).map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                      <div className="teg-cpr-footer">
                        <span className="admin-badge admin-badge--teg">
                          Resmi Beyan Uyumlu
                        </span>
                        <div className="admin-toolbar-actions">
                          {sonuc.kaynak_urun?.icerik_adresi && (
                            <a
                              href={sonuc.kaynak_urun.icerik_adresi}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="admin-kub-link"
                            >
                              <span>Kaynak Etiket</span>
                              <ExternalLink size={11} aria-hidden="true" />
                            </a>
                          )}
                          <Button
                            variant="ghost"
                            size="small"
                            onClick={() => handleKopyala(stil, sonuc.cpr)}
                          >
                            {kopyalananStil === stil ? (
                              <Check size={13} aria-hidden="true" />
                            ) : (
                              <Copy size={13} aria-hidden="true" />
                            )}
                            <span>{kopyalananStil === stil ? 'Kopyalandı' : 'Kopyala'}</span>
                          </Button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Accordion>
    </>
  );
}
