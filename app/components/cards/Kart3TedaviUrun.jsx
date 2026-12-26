'use client';

import { useMemo } from 'react';
import { Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { Button } from '../ui/Button';
import { ReadonlyField } from '../ui/ReadonlyField';
import { SearchableSelect } from '../ui/SearchableSelect';
import { Pill } from '../ui/Pill';
import {
  YAS_GRUBU_SECENEKLERI,
  CINSIYET_SECENEKLERI,
  bulEngelleyiciProfilUyarisi,
} from '@/lib/hastaProfili';

const KUB_KISIT_ETIKETLERI = [
  { key: 'cocuk', label: 'Çocuk (0–17)' },
  { key: 'ileri_yas', label: 'İleri Yaş (65+)' },
  { key: 'gebelik', label: 'Gebelik / Emzirme' },
  { key: 'bobrek', label: 'Böbrek yetmezliği' },
  { key: 'karaciger', label: 'Karaciğer yetmezliği' },
];

// ============================================
// PRODUCT DETAILS SECTION
// ============================================

function normUrunAnahtari(urun) {
  const ad = String(urun?.urun_adi || '').trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');
  return `${urun?.firma_id || ''}::${ad}`;
}

function ProductDetailsSection({ selectedUrun, usageType, posology, formSecenekleri = [], onFormSelect }) {
  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-grid3">
        <ReadonlyField label="Tedavi Alanı" value={selectedUrun.atc_kodu_4 || 'Tanımlanmadı'} />
        {formSecenekleri.length > 1 ? (
          <SearchableSelect
            label="Farmasötik Form"
            labelVariant="subtle"
            value={String(selectedUrun.id)}
            onChange={(val) => {
              if (val && val !== String(selectedUrun.id)) onFormSelect(val);
            }}
            options={formSecenekleri}
            placeholder="Form seçiniz..."
            searchPlaceholder="Form ara..."
            preserveLegacyValue={false}
          />
        ) : (
          <ReadonlyField label="Farmasötik Form" value={usageType} />
        )}
        <ReadonlyField label="Pozoloji" value={posology} placeholder="Endikasyon seçilince gelir" />
      </div>
    </>
  );
}

function PatientProfileSection({
  selectedUrun,
  hastaProfili,
  hastaProfiliEtiketi,
  onChange,
}) {
  if (!selectedUrun) return null;

  const hamEtken = String(selectedUrun.etken_madde || selectedUrun.urun_adi || '').trim();
  const etkenAdi = hamEtken
    ? hamEtken.charAt(0).toLocaleUpperCase('tr-TR') + hamEtken.slice(1)
    : '';
  const uyarilarObj =
    selectedUrun.populasyon_uyarilari && typeof selectedUrun.populasyon_uyarilari === 'object'
      ? selectedUrun.populasyon_uyarilari
      : {};
  const kubKisitlari = KUB_KISIT_ETIKETLERI
    .map((item) => ({ ...item, mesaj: String(uyarilarObj[item.key] || '').trim() }))
    .filter((item) => item.mesaj);

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-profil-box">
        <div className="kart3-profil-header">
          <label className="ui-field__label">Kişiye Özel Tanıtım Kriterleri</label>
          <span className="kart3-profil-badge">{hastaProfiliEtiketi}</span>
        </div>

        <div className="kart3-profil-row">
          <span className="kart3-profil-row__label">Yaş Grubu</span>
          <div className="kart3-profil-chips">
            {YAS_GRUBU_SECENEKLERI.map((opt) => {
              const yasEngel = bulEngelleyiciProfilUyarisi(
                selectedUrun.populasyon_uyarilari,
                { ...hastaProfili, yas_grubu: opt.id, ozel_durum: 'yok' }
              );
              return (
                <Pill
                  key={opt.id}
                  variant="default"
                  selected={hastaProfili.yas_grubu === opt.id}
                  disabled={Boolean(yasEngel)}
                  title={yasEngel ? yasEngel.mesaj : undefined}
                  onClick={() => onChange('yas_grubu', opt.id)}
                >
                  {opt.label}
                </Pill>
              );
            })}
          </div>
        </div>

        <div className="kart3-profil-row">
          <span className="kart3-profil-row__label">Cinsiyet</span>
          <div className="kart3-profil-chips">
            {CINSIYET_SECENEKLERI.map((opt) => (
              <Pill
                key={opt.id}
                variant="default"
                selected={hastaProfili.cinsiyet === opt.id}
                onClick={() => onChange('cinsiyet', opt.id)}
              >
                {opt.label}
              </Pill>
            ))}
          </div>
        </div>

        {kubKisitlari.length > 0 && (
          <div className="kart3-kub-strip" role="note" aria-label="KÜB Kısıtları">
            <div className="kart3-kub-strip__header">
              <AlertTriangle size={13} className="kart3-kub-strip__icon" aria-hidden="true" />
              <span>KÜB Kısıtları{etkenAdi ? ` — ${etkenAdi}` : ''}</span>
            </div>
            <ul className="kart3-kub-strip__list">
              {kubKisitlari.map((item) => (
                <li key={item.key}>
                  <strong>{item.label}:</strong> {item.mesaj}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </>
  );
}

// ============================================
// CLAIM / HASTA ŞİKÂYETİ SECTION
// ============================================

function ClaimSection({
  selectedUrun,
  kubLoading,
  selectedEndikasyon,
  onEndikasyonChange,
  dbSikayetItems,
  aiSikayetItems,
  sikayetLoading,
  onYeniSikayetUret,
  selectedClaim,
  onClaimChange,
}) {
  const hasAtc4 = Boolean(selectedUrun?.atc_kodu_4);
  const endikasyonYuklendi = Array.isArray(selectedUrun?.endikasyonlar);

  const endikasyonOptions = useMemo(() => {
    const satirlar = Array.isArray(selectedUrun?.endikasyonlar) ? selectedUrun.endikasyonlar : [];
    const seen = new Set();
    const opts = [];
    for (const satir of satirlar) {
      const ad = String(satir?.endikasyon || '').trim();
      if (!ad) continue;
      const key = ad.toLocaleLowerCase('tr-TR');
      if (seen.has(key)) continue;
      seen.add(key);
      opts.push({ value: ad, label: ad, searchText: ad });
    }
    return opts;
  }, [selectedUrun]);

  const claimOptions = useMemo(() => {
    if (!hasAtc4 || !selectedEndikasyon) return [];
    const seen = new Set();
    const opts = [];
    for (const item of [...aiSikayetItems, ...dbSikayetItems]) {
      const key = item.problem.toLocaleLowerCase('tr-TR');
      if (seen.has(key)) continue;
      seen.add(key);
      opts.push({
        value: item.problem,
        label: item.problem,
        group: item.kaynak === 'ai' && dbSikayetItems.length > 0 ? 'Yeni AI Önerileri' : undefined,
      });
    }
    return opts;
  }, [hasAtc4, selectedEndikasyon, aiSikayetItems, dbSikayetItems]);

  if (!selectedUrun) return null;

  if (kubLoading) {
    return (
      <>
        <div className="ui-divider" />
        <div className="ui-preview ui-preview--info kart3-kub-loading">
          <Loader2 size={15} className="ui-spin" aria-hidden="true" />
          <span>Ürün KÜB bilgileri TİTCK&apos;ten ilk kez yükleniyor, lütfen bekleyiniz...</span>
        </div>
      </>
    );
  }

  if (!hasAtc4) {
    return (
      <>
        <div className="ui-divider" />
        <div className="ui-preview ui-preview--warm">
          Bu ürün için TİTCK kataloğunda ATC tedavi grubu tanımlı değildir.
        </div>
      </>
    );
  }

  if (endikasyonYuklendi && endikasyonOptions.length === 0) {
    return (
      <>
        <div className="ui-divider" />
        <div className="ui-preview ui-preview--warm">
          Bu ürünün TİTCK KÜB belgesinde onaylı endikasyon ve pozoloji bilgisine ulaşılamadı.
        </div>
      </>
    );
  }

  const endikasyonBekleniyor = !selectedEndikasyon;
  const butonEtiketi = dbSikayetItems.length === 0 && aiSikayetItems.length > 0
    ? 'Yeniden Üret'
    : 'Yeni Şikâyet Üret';

  return (
    <>
      <div className="ui-divider" />
      {endikasyonOptions.length === 1 ? (
        <ReadonlyField label="Onaylı Endikasyon" value={endikasyonOptions[0].label} />
      ) : (
        <SearchableSelect
          label="Onaylı Endikasyon"
          sheetTitle="Onaylı Endikasyon"
          value={selectedEndikasyon}
          onChange={onEndikasyonChange}
          options={endikasyonOptions}
          placeholder="Endikasyon seçiniz..."
          searchPlaceholder="Endikasyon ara..."
          preserveLegacyValue={false}
        />
      )}

      <div className="ui-divider" />
      <div className="kart3-sikayet-header">
        <label className="ui-field__label">Hasta Şikayeti</label>
        <Button
          variant="ghost"
          size="small"
          onClick={onYeniSikayetUret}
          disabled={endikasyonBekleniyor || sikayetLoading}
        >
          {sikayetLoading ? (
            <>
              <Loader2 size={14} className="ui-spin" aria-hidden="true" />
              <span>Üretiliyor...</span>
            </>
          ) : (
            <>
              <Sparkles size={14} aria-hidden="true" />
              <span>{butonEtiketi}</span>
            </>
          )}
        </Button>
      </div>

      <SearchableSelect
        sheetTitle="Hasta Şikayeti"
        maxMenuHeight={388}
        value={selectedClaim}
        onChange={onClaimChange}
        options={claimOptions}
        disabled={endikasyonBekleniyor || (sikayetLoading && claimOptions.length === 0)}
        placeholder={
          endikasyonBekleniyor
            ? 'Önce onaylı endikasyon seçiniz...'
            : sikayetLoading && claimOptions.length === 0
              ? 'Hasta şikâyetleri üretiliyor...'
              : 'Şikayet seçiniz...'
        }
        searchPlaceholder="Şikayet ara..."
        preserveLegacyValue={false}
      />

      {selectedClaim && (
        <div className="ui-preview ui-preview--info">
          {selectedClaim}
        </div>
      )}
    </>
  );
}

// ============================================
// COMPETITOR SECTION
// ============================================

function CompetitorSection({
  selectedUrun,
  rakipKatalog,
  selectedRakipId,
  selectedRakip,
  selectedRakipEtken,
  selectedRakipForm,
  onRakipKatalogSelect,
}) {
  const rakipOptions = useMemo(() => {
    if (!selectedUrun || !Array.isArray(rakipKatalog)) return [];
    const seciliMarka = normUrunAnahtari(selectedUrun);
    const seciliAtc4 = String(selectedUrun.atc_kodu_4 || '').trim().toUpperCase();
    const seciliAtc2 = seciliAtc4.slice(0, 3);

    const ayniAtc4 = [];
    const ayniAtc2 = [];
    const digerleri = [];

    for (const k of rakipKatalog) {
      if (normUrunAnahtari(k) === seciliMarka) continue;
      const kAtc4 = String(k.atc_kodu_4 || '').trim().toUpperCase();
      const etkenEk = k.etken_madde ? ` · ${k.etken_madde}` : '';
      const kisaEtiket = `${k.urun_adi} — ${k.kullanim_sekli}`;
      const opt = {
        value: String(k.id),
        label: `${kisaEtiket}${etkenEk}`,
        displayLabel: kisaEtiket,
        searchText: `${k.urun_adi} ${k.etken_madde || ''} ${k.kullanim_sekli || ''} ${kAtc4}`,
      };

      if (seciliAtc4 && kAtc4 === seciliAtc4) {
        ayniAtc4.push({ ...opt, group: `Aynı Alt Grup (${seciliAtc4})` });
      } else if (seciliAtc2 && kAtc4.startsWith(seciliAtc2)) {
        ayniAtc2.push({ ...opt, group: `Aynı Tedavi Grubu (${seciliAtc2})` });
      } else {
        digerleri.push({ ...opt, group: 'Diğer TİTCK Ürünleri' });
      }
    }

    return [...ayniAtc4, ...ayniAtc2, ...digerleri];
  }, [selectedUrun, rakipKatalog]);

  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <SearchableSelect
        label="Rakip Ürün Bilgileri (TİTCK Kataloğu)"
        sheetTitle="Rakip Ürün Seçiniz"
        value={selectedRakipId}
        onChange={onRakipKatalogSelect}
        options={rakipOptions}
        maxMenuHeight={360}
        maxRenderedOptions={120}
        placeholder="Rakip ürün veya etken madde seçiniz (opsiyonel)..."
        searchPlaceholder="Rakip ürün adı, etken madde veya form ara..."
        preserveLegacyValue={false}
      />
      {(selectedRakip || selectedRakipEtken || selectedRakipForm) && (
        <div className="ui-preview ui-preview--warm">
          Rakip: <strong>{selectedRakip || 'Belirtilmedi'}</strong>
          {selectedRakipEtken && ` — ${selectedRakipEtken}`}
          {selectedRakipForm && ` — ${selectedRakipForm}`}
        </div>
      )}
    </>
  );
}

// ============================================
// MAIN COMPONENT
// ============================================

export default function Kart3TedaviUrun() {
  const {
    urunler,
    rakipKatalog,
    selectedUrun,
    kubLoading,
    handleUrunSelect,
    usageType,
    posology,
    hastaProfili,
    hastaProfiliEtiketi,
    handleHastaProfiliChange,
    selectedEndikasyon,
    handleEndikasyonChange,
    dbSikayetItems,
    aiSikayetItems,
    sikayetLoading,
    handleYeniSikayetUret,
    selectedClaim,
    handleClaimChange,
    selectedRakipId,
    handleRakipKatalogSelect,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
  } = useFastCPR();

  const urunGruplari = useMemo(() => {
    const map = new Map();
    for (const u of urunler) {
      const anahtar = normUrunAnahtari(u);
      if (!map.has(anahtar)) {
        map.set(anahtar, {
          anahtar,
          urun_adi: u.urun_adi,
          atc_kodu_4: u.atc_kodu_4 || '',
          formlar: [],
        });
      }
      map.get(anahtar).formlar.push(u);
    }
    return Array.from(map.values());
  }, [urunler]);

  const seciliGrup = useMemo(() => {
    if (!selectedUrun) return null;
    const anahtar = normUrunAnahtari(selectedUrun);
    return urunGruplari.find((g) => g.anahtar === anahtar) || null;
  }, [selectedUrun, urunGruplari]);

  const urunOptions = useMemo(
    () =>
      urunGruplari.map((g) => {
        const aktifFormUrunu =
          seciliGrup?.anahtar === g.anahtar
            ? String(selectedUrun.id)
            : String(g.formlar[0].id);
        const formMetni = g.formlar.map((f) => f.kullanim_sekli || '').filter(Boolean).join(' ');
        return {
          value: aktifFormUrunu,
          label: g.urun_adi,
          searchText: `${g.urun_adi} ${g.atc_kodu_4} ${formMetni}`,
        };
      }),
    [urunGruplari, seciliGrup, selectedUrun]
  );

  const urunFormOptions = useMemo(
    () =>
      (seciliGrup?.formlar || []).map((f) => ({
        value: String(f.id),
        label: f.kullanim_sekli || 'Tanımlanmadı',
        searchText: `${f.kullanim_sekli || ''}`,
      })),
    [seciliGrup]
  );

  const isProductSelected = !!selectedUrun;
  const tanitimEngelli = Boolean(
    selectedUrun && bulEngelleyiciProfilUyarisi(selectedUrun.populasyon_uyarilari, hastaProfili)
  );

  return (
    <Accordion
      title="Tedavi Alanı ve Tanıtım Ürünü"
      subtitle="Ürün seçimi ve bilgileri"
      defaultOpen={true}
      counterBadge={isProductSelected ? 'Hazır' : null}
    >
      <div className="kart3-stack">
        <SearchableSelect
          label="Ürün Seçiniz"
          value={selectedUrun?.id ? String(selectedUrun.id) : ''}
          onChange={handleUrunSelect}
          options={urunOptions}
          placeholder="Seçiniz..."
          searchPlaceholder="Ürün ara..."
          preserveLegacyValue={false}
        />

        <ProductDetailsSection
          selectedUrun={selectedUrun}
          usageType={usageType}
          posology={posology}
          formSecenekleri={urunFormOptions}
          onFormSelect={handleUrunSelect}
        />

        <PatientProfileSection
          selectedUrun={selectedUrun}
          hastaProfili={hastaProfili}
          hastaProfiliEtiketi={hastaProfiliEtiketi}
          onChange={handleHastaProfiliChange}
        />

        {!tanitimEngelli && (
          <>
            <ClaimSection
              selectedUrun={selectedUrun}
              kubLoading={kubLoading}
              selectedEndikasyon={selectedEndikasyon}
              onEndikasyonChange={handleEndikasyonChange}
              dbSikayetItems={dbSikayetItems}
              aiSikayetItems={aiSikayetItems}
              sikayetLoading={sikayetLoading}
              onYeniSikayetUret={handleYeniSikayetUret}
              selectedClaim={selectedClaim}
              onClaimChange={handleClaimChange}
            />

            {!kubLoading && (
              <CompetitorSection
                selectedUrun={selectedUrun}
                rakipKatalog={rakipKatalog}
                selectedRakipId={selectedRakipId}
                selectedRakip={selectedRakip}
                selectedRakipEtken={selectedRakipEtken}
                selectedRakipForm={selectedRakipForm}
                onRakipKatalogSelect={handleRakipKatalogSelect}
              />
            )}
          </>
        )}
      </div>
    </Accordion>
  );
}
