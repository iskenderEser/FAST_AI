'use client';

import { useMemo } from 'react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { TextInput } from '../ui/TextInput';
import { ReadonlyField } from '../ui/ReadonlyField';
import { SearchableSelect } from '../ui/SearchableSelect';

// ============================================
// PRODUCT DETAILS SECTION
// ============================================

function ProductDetailsSection({ selectedUrun, usageType, posology }) {
  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <div className="kart3-grid3">
        <ReadonlyField label="Tedavi Alanı" value={selectedUrun.atc_kodu} />
        <ReadonlyField label="Farmasötik Form" value={usageType} />
        <ReadonlyField label="Pozoloji" value={posology} />
      </div>
    </>
  );
}

// ============================================
// CLAIM SECTION
// ============================================

function ClaimSection({ claims, selectedClaim, onClaimChange }) {
  const claimOptions = useMemo(
    () => claims.map((c) => ({ value: c.claim, label: c.claim })),
    [claims]
  );

  if (!claims.length) return null;

  return (
    <>
      <div className="ui-divider" />
      <SearchableSelect
        label="Hasta Şikayeti"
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

  if (!selectedUrun) return null;

  return (
    <>
      <div className="ui-divider" />
      <label className="ui-field__label">Rakip Ürün Bilgileri</label>
      <div className="kart3-grid3">
        <TextInput
          label="Ürün Adı"
          labelVariant="subtle"
          value={selectedRakip}
          onChange={(e) => onRakipChange(e.target.value)}
          placeholder="Örn: Duocid"
        />
        <TextInput
          label="Etken Madde"
          labelVariant="subtle"
          value={selectedRakipEtken}
          onChange={(e) => onEtkenChange(e.target.value)}
          placeholder="Örn: ampisilin+sulbaktam"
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
        searchText: `${u.urun_adi} ${u.atc_kodu || ''}`,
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
          searchPlaceholder="Ürün ara..."
          preserveLegacyValue={false}
        />

        <ProductDetailsSection
          selectedUrun={selectedUrun}
          usageType={usageType}
          posology={posology}
        />

        <ClaimSection
          claims={claims}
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
      </div>
    </Accordion>
  );
}
