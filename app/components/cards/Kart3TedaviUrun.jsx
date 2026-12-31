'use client';

import { useState, useMemo } from 'react';
import {
  Loader2,
  AlertCircle,
  Package,
  FileText,
  Users,
  MessageSquare,
  RefreshCw,
  Plus,
  ArrowLeftRight,
  ChevronDown,
  ExternalLink,
  Lock,
} from 'lucide-react';
import { useFastCPR } from '../../context/FastCPRContext';
import { Accordion } from '../ui/Accordion';
import { ReadonlyField } from '../ui/ReadonlyField';
import { SearchableSelect } from '../ui/SearchableSelect';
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

function normUrunAnahtari(urun) {
  const ad = String(urun?.urun_adi || '').trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');
  return `${urun?.firma_id || ''}::${ad}`;
}

// ============================================
// BÖLÜM 3A — ÜRÜN VE KÜB KÜNYESİ
// ============================================

function ProductSheetSection({ selectedUrun, usageType, posology, formSecenekleri = [], onFormSelect }) {
  if (!selectedUrun) return null;

  const etkenMadde = String(selectedUrun.etken_madde || '').trim();
  const kubUrl = String(selectedUrun.kub_url || selectedUrun.kaynak_url || '').trim();
  const kubKalemler = [
    etkenMadde ? ['Etken Madde', etkenMadde] : null,
    usageType ? ['Farmasötik Form', usageType] : null,
  ].filter(Boolean);

  return (
    <div className="fast-sheet">
      <dl className="fast-facts">
        <div>
          <dt>Tedavi Alanı (ATC)</dt>
          <dd>{selectedUrun.atc_kodu_4 || 'Tanımlanmadı'}</dd>
        </div>
        <div>
          <dt>Farmasötik Form</dt>
          <dd>
            {formSecenekleri.length > 1 && formSecenekleri.length <= 4 ? (
              <div className="fast-form-pills" role="tablist" aria-label="Farmasötik Form">
                {formSecenekleri.map((f) => {
                  const active = f.value === String(selectedUrun.id);
                  return (
                    <button
                      key={f.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`fast-form-pill${active ? ' is-active' : ''}`}
                      onClick={() => {
                        if (!active) onFormSelect(f.value);
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            ) : formSecenekleri.length > 4 ? (
              <SearchableSelect
                value={String(selectedUrun.id)}
                onChange={(val) => {
                  if (val && val !== String(selectedUrun.id)) onFormSelect(val);
                }}
                options={formSecenekleri}
                placeholder="Form seçiniz..."
                searchPlaceholder="Form ara..."
                clearable={false}
                preserveLegacyValue={false}
              />
            ) : (
              usageType || '—'
            )}
          </dd>
        </div>
      </dl>

      <p className="fast-fact-line">
        <b>Pozoloji</b>
        {posology || 'Onaylı endikasyon seçildiğinde pozoloji bilgisi burada gösterilir.'}
      </p>

      {kubKalemler.length > 0 && (
        <details className="fast-sheet-disclosure">
          <summary>
            <span>KÜB Özeti ve Etken Madde</span>
            <span className="fast-meta-count">{kubKalemler.length} kalem</span>
            <ChevronDown size={17} className="fast-push-end fast-chev" aria-hidden="true" />
          </summary>
          <ul className="fast-ingredients-list">
            {kubKalemler.map(([ad, deger]) => (
              <li key={ad}>
                <span>{ad}</span>
                <strong>{deger}</strong>
              </li>
            ))}
          </ul>
          <div className="fast-source-row">
            <span>Kaynak: TİTCK Onaylı Kısa Ürün Bilgisi (KÜB)</span>
            {kubUrl && (
              <a href={kubUrl} target="_blank" rel="noopener noreferrer" className="fast-ext-link">
                <span>Resmi KÜB</span>
                <ExternalLink size={13} aria-hidden="true" />
              </a>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

// ============================================
// BÖLÜM 3B — KİŞİYE ÖZEL TANITIM KRİTERLERİ
// ============================================

function PatientProfileSection({ selectedUrun, hastaProfili, onChange }) {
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
    <section className="fast-card-section">
      <div className="fast-section-heading">
        <Users size={18} aria-hidden="true" />
        <h3>Kişiye Özel Tanıtım Kriterleri</h3>
      </div>

      <div className="fast-criteria-grid">
        <fieldset className="fast-criteria-group">
          <legend className="fast-field-label">Yaş Grubu</legend>
          <div className="fast-choices">
            {YAS_GRUBU_SECENEKLERI.map((opt) => {
              const yasEngel = bulEngelleyiciProfilUyarisi(
                selectedUrun.populasyon_uyarilari,
                { ...hastaProfili, yas_grubu: opt.id, ozel_durum: 'yok' }
              );
              const isSelected = hastaProfili.yas_grubu === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={Boolean(yasEngel)}
                  title={yasEngel ? yasEngel.mesaj : undefined}
                  className={`fast-choice-btn${isSelected ? ' is-selected' : ''}`}
                  onClick={() => onChange('yas_grubu', opt.id)}
                >
                  {yasEngel && <Lock size={12} className="fast-lock-ico" aria-hidden="true" />}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="fast-criteria-group">
          <legend className="fast-field-label">Cinsiyet</legend>
          <div className="fast-choices">
            {CINSIYET_SECENEKLERI.map((opt) => {
              const isSelected = hastaProfili.cinsiyet === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  className={`fast-choice-btn${isSelected ? ' is-selected' : ''}`}
                  onClick={() => onChange('cinsiyet', opt.id)}
                >
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
      </div>

      {kubKisitlari.length > 0 && (
        <div className="fast-kub-alert" role="note" aria-label="KÜB Kısıtları">
          <AlertCircle size={15} aria-hidden="true" />
          <div>
            <strong>KÜB Kısıtı{etkenAdi ? ` — ${etkenAdi}` : ''}: </strong>
            {kubKisitlari.map((item, i) => (
              <span key={item.key}>
                {i > 0 ? ' · ' : ''}
                <strong>{item.label}:</strong> {item.mesaj}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// ============================================
// BÖLÜM 3C — TANITIM ÇERÇEVESİ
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
      <section className="fast-card-section">
        <div className="ui-preview ui-preview--info kart3-kub-loading">
          <Loader2 size={15} className="ui-spin" aria-hidden="true" />
          <span>Ürün KÜB bilgileri TİTCK&apos;ten ilk kez yükleniyor, lütfen bekleyiniz...</span>
        </div>
      </section>
    );
  }

  if (!hasAtc4) {
    return (
      <section className="fast-card-section">
        <div className="ui-preview ui-preview--warm">
          Bu ürün için TİTCK kataloğunda ATC tedavi grubu tanımlı değildir.
        </div>
      </section>
    );
  }

  if (endikasyonYuklendi && endikasyonOptions.length === 0) {
    return (
      <section className="fast-card-section">
        <div className="ui-preview ui-preview--warm">
          Bu ürünün TİTCK KÜB belgesinde onaylı endikasyon ve pozoloji bilgisine ulaşılamadı.
        </div>
      </section>
    );
  }

  const endikasyonBekleniyor = !selectedEndikasyon;
  const butonEtiketi = dbSikayetItems.length === 0 && aiSikayetItems.length > 0
    ? 'Yeniden Üret'
    : 'Yeni Şikâyet Üret';

  return (
    <section className="fast-card-section">
      <div className="fast-section-heading">
        <MessageSquare size={18} aria-hidden="true" />
        <h3>Tanıtım Çerçevesi</h3>
      </div>

      <div className="fast-field-block">
        {endikasyonOptions.length === 1 ? (
          <ReadonlyField label="Onaylı Endikasyon" value={endikasyonOptions[0].label} />
        ) : (
          <SearchableSelect
            label="Onaylı Endikasyon"
            sheetTitle="Onaylı Endikasyon"
            multilineTrigger
            value={selectedEndikasyon}
            onChange={onEndikasyonChange}
            options={endikasyonOptions}
            placeholder="Endikasyon seçiniz..."
            searchPlaceholder="Endikasyon ara..."
            preserveLegacyValue={false}
          />
        )}
      </div>

      <div className="fast-field-block">
        <SearchableSelect
          label="Hasta Şikâyeti / Hekim Gözlemi"
          sheetTitle="Hasta Şikâyeti"
          multilineTrigger
          triggerClassName="fast-select--speech"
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
                : 'Şikâyet seçiniz...'
          }
          searchPlaceholder="Şikâyet ara..."
          preserveLegacyValue={false}
        />

        <button
          type="button"
          className="fast-text-action"
          onClick={onYeniSikayetUret}
          disabled={endikasyonBekleniyor || sikayetLoading}
        >
          {sikayetLoading ? (
            <>
              <Loader2 size={15} className="ui-spin" aria-hidden="true" />
              <span>Üretiliyor...</span>
            </>
          ) : (
            <>
              <RefreshCw size={15} aria-hidden="true" />
              <span>{butonEtiketi}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}

// ============================================
// BÖLÜM 3D — KARŞILAŞTIRILACAK ÜRÜN (İSTEĞE BAĞLI)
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
  const [openManual, setOpenManual] = useState(false);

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

  const hasSelection = Boolean(selectedRakipId || selectedRakip);
  const isOpen = openManual || hasSelection;

  const handleDismiss = () => {
    onRakipKatalogSelect('');
    setOpenManual(false);
  };

  return (
    <section className="fast-card-section fast-card-section--compact" aria-label="Karşılaştırılacak Ürün">
      {!isOpen ? (
        <button
          type="button"
          className="fast-compare-trigger"
          onClick={() => setOpenManual(true)}
        >
          <Plus size={17} aria-hidden="true" />
          <span className="fast-compare-trigger__text">Karşılaştırılacak Ürün ekle</span>
          <span className="fast-optional-tag">İsteğe bağlı</span>
        </button>
      ) : (
        <div className="fast-compare-open-box">
          <div className="fast-compare-open-head">
            <span className="fast-compare-open-title">
              <ArrowLeftRight size={16} aria-hidden="true" />
              <span>Karşılaştırılacak Ürün</span>
            </span>
            <button
              type="button"
              className="fast-compare-dismiss-btn"
              onClick={handleDismiss}
            >
              {hasSelection ? 'Seçimi Kaldır' : 'Vazgeç'}
            </button>
          </div>

          <SearchableSelect
            sheetTitle="Karşılaştırılacak Ürün Seçiniz"
            multilineTrigger
            value={selectedRakipId}
            onChange={onRakipKatalogSelect}
            options={rakipOptions}
            maxMenuHeight={360}
            maxRenderedOptions={120}
            placeholder="Karşılaştırmak için ürün veya etken madde seçiniz..."
            searchPlaceholder="Ürün adı, etken madde veya form ara..."
            preserveLegacyValue={false}
          />

          {(selectedRakip || selectedRakipEtken || selectedRakipForm) && (
            <p className="fast-compare-caption">
              Beşeri İlaç
              {selectedRakipEtken ? ` · ${selectedRakipEtken}` : ''}
              {selectedRakipForm ? ` — ${selectedRakipForm}` : ''}
            </p>
          )}
        </div>
      )}
    </section>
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
      variant="step"
      stepLabel="Adım 03"
      icon={Package}
      title="Tanıtım İçeriği"
      subtitle="Tanıtım yapmak istediğiniz ürünü, hasta şikâyetini ya da ihtiyacını ve rakip ürünü seçin"
      defaultOpen={true}
      counterBadge={isProductSelected ? 'Beşeri İlaç · Hazır' : null}
    >
      <section className="fast-card-section" aria-label="Ürün bilgileri">
        <div className="fast-section-heading">
          <FileText size={18} aria-hidden="true" />
          <h3>Ürün ve KÜB Künyesi</h3>
        </div>

        <SearchableSelect
          label="Tanıtım Ürünü Seçiniz"
          multilineTrigger
          triggerClassName="fast-select--product"
          value={selectedUrun?.id ? String(selectedUrun.id) : ''}
          onChange={handleUrunSelect}
          options={urunOptions}
          placeholder="Ürün seçiniz..."
          searchPlaceholder="Ürün ara..."
          preserveLegacyValue={false}
        />

        <ProductSheetSection
          selectedUrun={selectedUrun}
          usageType={usageType}
          posology={posology}
          formSecenekleri={urunFormOptions}
          onFormSelect={handleUrunSelect}
        />
      </section>

      <PatientProfileSection
        selectedUrun={selectedUrun}
        hastaProfili={hastaProfili}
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
    </Accordion>
  );
}
