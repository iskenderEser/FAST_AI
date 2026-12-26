'use client';

import { useMemo } from 'react';
import { Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/TextInput';
import { ReadonlyField } from '../ui/ReadonlyField';
import { SearchableSelect } from '../ui/SearchableSelect';
import { Pill } from '../ui/Pill';
import {
  YAS_GRUBU_SECENEKLERI,
  CINSIYET_SECENEKLERI,
  OZEL_DURUM_SECENEKLERI,
  bulProfilUyarilari,
  bulEngelleyiciProfilUyarisi,
} from '@/lib/hastaProfili';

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
        <ReadonlyField label="Pozoloji" value={posology} placeholder="Şikâyet seçilince gelir" />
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

  const gebelikUygun =
    hastaProfili.yas_grubu === 'eriskin' && hastaProfili.cinsiyet !== 'erkek';
  const profilUyarilari = bulProfilUyarilari(selectedUrun.populasyon_uyarilari, hastaProfili);
  const engelleyiciUyari = bulEngelleyiciProfilUyarisi(selectedUrun.populasyon_uyarilari, hastaProfili);
  const hamEtken = String(selectedUrun.etken_madde || selectedUrun.urun_adi || '').trim();
  const etkenAdi = hamEtken
    ? hamEtken.charAt(0).toLocaleUpperCase('tr-TR') + hamEtken.slice(1)
    : '';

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
            {YAS_GRUBU_SECENEKLERI.map((opt) => (
              <Pill
                key={opt.id}
                variant="default"
                selected={hastaProfili.yas_grubu === opt.id}
                onClick={() => onChange('yas_grubu', opt.id)}
              >
                {opt.label}
              </Pill>
            ))}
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

        <div className="kart3-profil-row">
          <span className="kart3-profil-row__label">Özel Durum</span>
          <div className="kart3-profil-chips">
            {OZEL_DURUM_SECENEKLERI.filter(opt => opt.id !== 'gebelik' || gebelikUygun).map((opt) => (
              <Pill
                key={opt.id}
                variant="default"
                selected={hastaProfili.ozel_durum === opt.id}
                onClick={() => onChange('ozel_durum', opt.id)}
              >
                {opt.label}
              </Pill>
            ))}
          </div>
        </div>

        {profilUyarilari.length > 0 && (
          <div className="kart3-profil-warnings" role="alert">
            {profilUyarilari.map((u) => (
              <div key={u.key} className="kart3-profil-warning">
                <AlertTriangle size={14} className="kart3-profil-warning__icon" aria-hidden="true" />
                <div className="kart3-profil-warning__text">
                  <strong>
                    {etkenAdi}, {u.kriterEtiketi} grubu için önerilmemektedir!
                  </strong>
                  <span>{u.mesaj}</span>
                  {engelleyiciUyari?.key === u.key && (
                    <span>Bu profil için şikâyet ve CPR üretimi KÜB kısıtı nedeniyle kapatılmıştır.</span>
                  )}
                </div>
              </div>
            ))}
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
  dbSikayetItems,
  aiSikayetItems,
  sikayetLoading,
  onYeniSikayetUret,
  selectedClaim,
  onClaimChange,
}) {
  const hasAtc4 = Boolean(selectedUrun?.atc_kodu_4);

  const claimOptions = useMemo(() => {
    if (!hasAtc4) return [];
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
  }, [hasAtc4, aiSikayetItems, dbSikayetItems]);

  if (!selectedUrun) return null;

  if (!hasAtc4) {
    return (
      <>
        <div className="ui-divider" />
        <div className="ui-preview ui-preview--warm">
          Bu ürün için henüz 4. seviye ATC kodu tanımlanmamış. Lütfen Yönetici Paneli &gt; Ürünler ekranından 4. seviye ATC kodunu kaydedin.
        </div>
      </>
    );
  }

  const butonEtiketi = dbSikayetItems.length === 0 && aiSikayetItems.length > 0
    ? 'Yeniden Üret'
    : 'Yeni Şikâyet Üret';

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-sikayet-header">
        <label className="ui-field__label">Hasta Şikayeti</label>
        <Button
          variant="ghost"
          size="small"
          onClick={onYeniSikayetUret}
          disabled={sikayetLoading}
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
        value={selectedClaim}
        onChange={onClaimChange}
        options={claimOptions}
        disabled={sikayetLoading && claimOptions.length === 0}
        placeholder={
          sikayetLoading && claimOptions.length === 0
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
  farmasotikFormlar,
  selectedRakip,
  selectedRakipEtken,
  selectedRakipForm,
  onRakipChange,
  onEtkenChange,
  onFormChange
}) {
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

  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-rakip-header">
        <label className="ui-field__label">Rakip Ürün Bilgileri</label>
      </div>
      <div className="kart3-grid3">
        <TextInput
          label="Ürün Adı"
          labelVariant="subtle"
          value={selectedRakip}
          onChange={(e) => onRakipChange(e.target.value)}
          placeholder="Örn: Augmentin"
        />
        <TextInput
          label="Etken Madde"
          labelVariant="subtle"
          value={selectedRakipEtken}
          onChange={(e) => onEtkenChange(e.target.value)}
          placeholder="Örn: amoksisilin-klavulanik asit"
        />
        <SearchableSelect
          label="Farmasötik Form"
          labelVariant="subtle"
          value={selectedRakipForm || ''}
          onChange={onFormChange}
          options={formOptions}
          placeholder="Seçiniz..."
          searchPlaceholder="Form ara..."
        />
      </div>
      <strong className="kart3-rakip-hint">
        Kombine etken maddeleri aralarında tire &quot;-&quot; işareti ile yazın. Örnek &quot;<code className="kart3-rakip-hint__code">amoksisilin-klavulanik asit</code>&quot; gibi.
      </strong>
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
    farmasotikFormlar,
    selectedUrun,
    handleUrunSelect,
    usageType,
    posology,
    hastaProfili,
    hastaProfiliEtiketi,
    handleHastaProfiliChange,
    dbSikayetItems,
    aiSikayetItems,
    sikayetLoading,
    handleYeniSikayetUret,
    selectedClaim,
    handleClaimChange,
    selectedRakip,
    handleRakipChange,
    selectedRakipEtken, setSelectedRakipEtken,
    selectedRakipForm, setSelectedRakipForm,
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
              dbSikayetItems={dbSikayetItems}
              aiSikayetItems={aiSikayetItems}
              sikayetLoading={sikayetLoading}
              onYeniSikayetUret={handleYeniSikayetUret}
              selectedClaim={selectedClaim}
              onClaimChange={handleClaimChange}
            />

            <CompetitorSection
              selectedUrun={selectedUrun}
              farmasotikFormlar={farmasotikFormlar}
              selectedRakip={selectedRakip}
              selectedRakipEtken={selectedRakipEtken}
              selectedRakipForm={selectedRakipForm}
              onRakipChange={handleRakipChange}
              onEtkenChange={setSelectedRakipEtken}
              onFormChange={setSelectedRakipForm}
            />
          </>
        )}
      </div>
    </Accordion>
  );
}
