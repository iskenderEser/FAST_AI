'use client';

import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { FormField } from '../ui/FormField';
import { TextInput } from '../ui/TextInput';
import { ReadonlyField } from '../ui/ReadonlyField';
import { groupFarmasotikFormlar } from '../../../lib/farmasotikFormlar';

// ============================================
// REUSABLE FORM COMPONENTS
// ============================================

function SelectField({ label, value, onChange, options, placeholder = 'Seçiniz...', disabled = false }) {
  return (
    <FormField label={label}>
      <select
        className="ui-control ui-select"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
      >
        <option value="">{placeholder}</option>
        {options.map((opt, idx) => (
          <option key={idx} value={typeof opt === 'string' ? opt : opt.id}>
            {typeof opt === 'string' ? opt : opt.urun_adi}
          </option>
        ))}
      </select>
    </FormField>
  );
}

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
        <ReadonlyField label="Kullanım Şekli" value={usageType} />
        <ReadonlyField label="Pozoloji" value={posology} />
      </div>
    </>
  );
}

// ============================================
// CLAIM SECTION
// ============================================

function ClaimSection({ claims, selectedClaim, onClaimChange }) {
  if (!claims.length) return null;

  return (
    <>
      <div className="ui-divider" />
      <SelectField
        label="Hasta Şikayeti"
        value={selectedClaim}
        onChange={onClaimChange}
        options={claims.map(c => c.claim)}
        placeholder="Şikayet seçiniz..."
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
  if (!selectedUrun) return null;

  const formGruplari = groupFarmasotikFormlar(farmasotikFormlar);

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
        <FormField label="Farmasötik Form" labelVariant="subtle">
          <select
            className="ui-control ui-select"
            value={selectedRakipForm || ''}
            onChange={(e) => onFormChange(e.target.value)}
          >
            <option value="">Seçiniz...</option>
            {formGruplari.map(({ grup, formlar }) => (
              <optgroup key={grup} label={grup}>
                {formlar.map((f) => (
                  <option key={f.kod} value={f.ad_tr}>
                    {f.ad_tr}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </FormField>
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

  const isProductSelected = !!selectedUrun;

  return (
    <Accordion
      title="Tedavi Alanı ve Tanıtım Ürünü"
      subtitle="Ürün seçimi ve bilgileri"
      defaultOpen={true}
      counterBadge={isProductSelected ? 'Hazır' : null}
    >
      <div className="kart3-stack">
        <SelectField
          label="Ürün Seçiniz"
          value={selectedUrun?.id || ''}
          onChange={handleUrunSelect}
          options={urunler}
          placeholder="Seçiniz..."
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
