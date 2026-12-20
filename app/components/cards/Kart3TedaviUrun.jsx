'use client';

import { useMemo } from 'react';
import { Sparkles, Loader2, AlertTriangle } from 'lucide-react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { Button } from '../ui/Button';
import { TextInput } from '../ui/TextInput';
import { ReadonlyField } from '../ui/ReadonlyField';
import { SearchableSelect } from '../ui/SearchableSelect';
import { formatEtkenMaddeKubTr, isSameActiveIngredient } from '@/lib/etkenMaddeUtils';

// ============================================
// PRODUCT DETAILS SECTION
// ============================================

function ProductDetailsSection({ selectedUrun, usageType, posology }) {
  if (!selectedUrun) return null;

  const hasEtken = Boolean(selectedUrun.etken_madde && selectedUrun.etken_madde.trim());

  return (
    <>
      <div className="ui-divider" />
      <div className={hasEtken ? 'kart3-grid4' : 'kart3-grid3'}>
        <ReadonlyField label="Tedavi Alanı" value={selectedUrun.atc_kodu} />
        {hasEtken && (
          <ReadonlyField label="Etken Madde" value={selectedUrun.etken_madde} />
        )}
        <ReadonlyField label="Farmasötik Form" value={usageType} />
        <ReadonlyField label="Pozoloji" value={posology} />
      </div>
    </>
  );
}

// ============================================
// CLAIM SECTION
// ============================================

function ClaimSection({
  selectedUrun,
  claims,
  selectedClaim,
  onClaimChange,
  claimPoolMeta,
  suggestingClaims,
  onSuggestMoreClaims,
}) {
  const hasCandidates = useMemo(() => claims.some((c) => c.isCandidate), [claims]);

  const claimOptions = useMemo(
    () =>
      claims.map((c) => ({
        value: c.claim,
        label: c.claim,
        group: hasCandidates
          ? c.isCandidate
            ? 'Yeni AI Önerileri (Seçilip CPR üretildiğinde havuza kaydedilir)'
            : 'Kayıtlı Hasta Şikâyetleri'
          : undefined,
      })),
    [claims, hasCandidates]
  );

  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-claim-header">
        <label className="ui-field__label">Hasta Şikayeti</label>
        {claimPoolMeta?.canSuggestMore && (
          <Button
            variant="ghost"
            size="small"
            onClick={onSuggestMoreClaims}
            disabled={suggestingClaims}
          >
            {suggestingClaims ? (
              <>
                <Loader2 size={13} className="ui-spin" aria-hidden="true" />
                <span>Öneriliyor...</span>
              </>
            ) : (
              <>
                <Sparkles size={13} aria-hidden="true" />
                <span>+ Yeni Şikâyet Öner</span>
              </>
            )}
          </Button>
        )}
      </div>

      <SearchableSelect
        value={selectedClaim}
        onChange={onClaimChange}
        options={claimOptions}
        placeholder="Şikayet seçiniz..."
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

  const sameIngredientWarning = useMemo(
    () => isSameActiveIngredient(selectedUrun?.etken_madde, selectedRakipEtken),
    [selectedUrun?.etken_madde, selectedRakipEtken]
  );

  if (!selectedUrun) return null;

  const handleRakipEtkenBlur = () => {
    if (!selectedRakipEtken || !selectedRakipEtken.trim()) return;
    onEtkenChange(formatEtkenMaddeKubTr(selectedRakipEtken));
  };

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-competitor-header">
        <label className="ui-field__label">Rakip Ürün Bilgileri</label>
        <span className="kart3-format-tip">
          Kombine etken maddeleri tire (-) ile yazın: <code>amoksisilin-klavulanik asit</code>
        </span>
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
          onBlur={handleRakipEtkenBlur}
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
      {sameIngredientWarning && (
        <div className="kart3-same-ing-warning">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>Girilen rakip etken madde, seçili ürününüzle aynı moleküldür. Farmakolojik üstünlük kıyası için farklı etken maddeli rakip giriniz.</span>
        </div>
      )}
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
    claims,
    selectedClaim,
    handleClaimChange,
    claimPoolMeta,
    suggestingClaims,
    handleSuggestMoreClaims,
    selectedRakip,
    handleRakipChange,
    selectedRakipEtken, setSelectedRakipEtken,
    selectedRakipForm, setSelectedRakipForm,
  } = useFastCPR();

  const urunOptions = useMemo(
    () =>
      urunler.map((u) => ({
        value: String(u.id),
        label: u.urun_adi,
        searchText: `${u.urun_adi} ${u.etken_madde || ''} ${u.atc_kodu || ''}`,
      })),
    [urunler]
  );

  const isProductSelected = !!selectedUrun;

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
          searchPlaceholder="Ürün veya etken madde ara..."
          preserveLegacyValue={false}
        />

        <ProductDetailsSection
          selectedUrun={selectedUrun}
          usageType={usageType}
          posology={posology}
        />

        <ClaimSection
          selectedUrun={selectedUrun}
          claims={claims}
          selectedClaim={selectedClaim}
          onClaimChange={handleClaimChange}
          claimPoolMeta={claimPoolMeta}
          suggestingClaims={suggestingClaims}
          onSuggestMoreClaims={handleSuggestMoreClaims}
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
      </div>
    </Accordion>
  );
}
