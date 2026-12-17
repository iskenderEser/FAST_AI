'use client';

import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { groupFarmasotikFormlar } from '../../../lib/farmasotikFormlar';

// ============================================
// SHARED STYLES
// ============================================

const labelStyle = {
  display: 'block',
  fontSize: '11px',
  fontWeight: 600,
  color: '#6b7280',
  marginBottom: '4px'
};

const selectStyle = {
  width: '100%',
  padding: '6px 8px',
  border: '1px solid #e5e7eb',
  borderRadius: '6px',
  fontSize: '13px',
  color: '#111827',
  background: '#fff',
  cursor: 'pointer',
  outline: 'none',
  boxSizing: 'border-box'
};

const inputStyle = {
  width: '100%',
  padding: '6px 8px',
  border: '1px solid #e5e7eb',
  borderRadius: '6px',
  fontSize: '13px',
  color: '#111827',
  background: '#fff',
  outline: 'none',
  boxSizing: 'border-box'
};

const readonlyStyle = {
  padding: '6px 8px',
  border: '1px solid #e5e7eb',
  borderRadius: '6px',
  fontSize: '13px',
  color: '#374151',
  background: '#f9fafb',
  boxSizing: 'border-box'
};

const formGroupStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '0px'
};

const previewClaimStyle = {
  padding: '6px 10px',
  borderRadius: '6px',
  background: '#eff6ff',
  border: '1px solid #bfdbfe',
  fontSize: '12px',
  color: '#1d4ed8',
  marginTop: '4px'
};

const previewRakipStyle = {
  padding: '6px 10px',
  borderRadius: '6px',
  background: '#fff7ed',
  border: '1px solid #fed7aa',
  fontSize: '12px',
  color: '#c2410c',
  marginTop: '4px'
};

const dividerStyle = {
  borderTop: '1px solid #f3f4f6',
  margin: '8px 0'
};

// ============================================
// REUSABLE FORM COMPONENTS
// ============================================

function SelectField({ label, value, onChange, options, placeholder = 'Seçiniz...', disabled = false }) {
  return (
    <div style={formGroupStyle}>
      <label style={labelStyle}>{label}</label>
      <select
        style={selectStyle}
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
    </div>
  );
}

function ReadonlyField({ label, value }) {
  return (
    <div style={formGroupStyle}>
      <label style={labelStyle}>{label}</label>
      <div style={readonlyStyle}>{value || '—'}</div>
    </div>
  );
}

// ============================================
// PRODUCT DETAILS SECTION
// ============================================

function ProductDetailsSection({ selectedUrun, usageType, posology }) {
  if (!selectedUrun) return null;

  return (
    <>
      <div style={dividerStyle} />
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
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
      <div style={dividerStyle} />
      <SelectField
        label="Hasta Şikayeti"
        value={selectedClaim}
        onChange={onClaimChange}
        options={claims.map(c => c.claim)}
        placeholder="Şikayet seçiniz..."
      />
      {selectedClaim && (
        <div style={previewClaimStyle}>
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
      <div style={dividerStyle} />
      <label style={labelStyle}>Rakip Ürün Bilgileri</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '8px' }}>
        <div style={{ ...formGroupStyle, minWidth: 0 }}>
          <label style={{ ...labelStyle, fontWeight: 400 }}>Ürün Adı</label>
          <input
            type="text"
            style={{ ...inputStyle, height: '34px' }}
            value={selectedRakip}
            onChange={(e) => onRakipChange(e.target.value)}
            placeholder="Örn: Duocid"
          />
        </div>
        <div style={{ ...formGroupStyle, minWidth: 0 }}>
          <label style={{ ...labelStyle, fontWeight: 400 }}>Etken Madde</label>
          <input
            type="text"
            style={{ ...inputStyle, height: '34px' }}
            value={selectedRakipEtken}
            onChange={(e) => onEtkenChange(e.target.value)}
            placeholder="Örn: ampisilin+sulbaktam"
          />
        </div>
        <div style={{ ...formGroupStyle, minWidth: 0 }}>
          <label style={{ ...labelStyle, fontWeight: 400 }}>Farmasötik Form</label>
          <select
            style={{ ...selectStyle, height: '34px' }}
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
        </div>
      </div>
      {(selectedRakip || selectedRakipEtken || selectedRakipForm) && (
        <div style={previewRakipStyle}>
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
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