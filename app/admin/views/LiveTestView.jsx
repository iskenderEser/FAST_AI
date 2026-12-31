'use client';

import { useState, useEffect, useMemo } from 'react';
import { RefreshCw, ShieldCheck } from 'lucide-react';
import { FastCPRProvider } from '../../context/FastCPRContext';
import { SearchableSelect } from '../../components/ui/SearchableSelect';
import PDFStock from '../../components/PDFStock';
import Kart1KonforAlani from '../../components/cards/Kart1KonforAlani';
import Kart2OgrenmStili from '../../components/cards/Kart2OgrenmStili';
import Kart3TedaviUrun from '../../components/cards/Kart3TedaviUrun';
import Kart5StilCPR from '../../components/cards/Kart5StilCPR';
import TegMainFlow from '../../components/TegMainFlow';
import { ScopeBar, YAPI_ETIKETLERI } from '../AdminDrawer';

const TUM_TEG_ANAHTARI = '__TUM_TEG__';

export default function LiveTestView({
  yapi,
  onYapiChange,
  izinliYapilar,
  isAdmin,
  currentUser,
}) {
  const [firmalar, setFirmalar] = useState([]);
  const [seciliFirmaId, setSeciliFirmaId] = useState(
    !isAdmin && currentUser?.firma_id ? String(currentUser.firma_id) : ''
  );
  const [testSayac, setTestSayac] = useState(1);

  useEffect(() => {
    if (!isAdmin) return undefined;

    let iptal = false;
    fetch(`/fast/api/admin/firms?yapi=${encodeURIComponent(yapi)}`)
      .then((r) => r.json())
      .then((json) => {
        if (iptal || !json.success) return;
        const liste = json.data || [];
        setFirmalar(liste);

        if (yapi === 'med') {
          const varsayilan =
            liste.find((f) => f.aktif && (f.urun_sayisi || 0) > 0) ||
            liste.find((f) => (f.urun_sayisi || 0) > 0) ||
            liste[0];
          setSeciliFirmaId(varsayilan ? String(varsayilan.id) : '');
        } else {
          const anlasmaliTeg = liste.find((f) => f.aktif && (f.teg_urun_sayisi || 0) > 0);
          setSeciliFirmaId(anlasmaliTeg ? String(anlasmaliTeg.id) : TUM_TEG_ANAHTARI);
        }
      })
      .catch(() => {});

    return () => {
      iptal = true;
    };
  }, [yapi, isAdmin]);

  const firmaOptions = useMemo(() => {
    if (yapi === 'med') {
      return firmalar
        .filter((f) => (f.urun_sayisi || 0) > 0 || f.aktif)
        .map((f) => ({
          value: String(f.id),
          label: `${f.firma_adi} (${f.urun_sayisi || 0} ilaç)${f.aktif ? ' · Anlaşmalı' : ''}`,
          group: f.aktif ? 'Anlaşmalı Firmalar' : 'Merkezi Katalog Firmaları',
          searchText: `${f.firma_adi} ${f.firma_kodu || ''}`,
        }));
    }

    const genelOption = {
      value: TUM_TEG_ANAHTARI,
      label: 'Tüm TEG Kataloğu (Hızlı Arama — ilk 500 ürün)',
      group: 'Genel Test Modu',
      searchText: 'tum katalog genel teg',
    };

    const firmaSatirlar = firmalar
      .filter((f) => (f.teg_urun_sayisi || 0) > 0 || f.aktif)
      .map((f) => ({
        value: String(f.id),
        label: `${f.firma_adi} (${f.teg_urun_sayisi || 0} TEG)${f.aktif ? ' · Anlaşmalı' : ''}`,
        group: f.aktif ? 'Anlaşmalı Firmalar' : 'Merkezi TEG Firmaları',
        searchText: `${f.firma_adi} ${f.firma_kodu || ''}`,
      }));

    return [genelOption, ...firmaSatirlar];
  }, [firmalar, yapi]);

  const etkinOverrideFirmaId =
    !isAdmin
      ? (currentUser?.firma_id || null)
      : (seciliFirmaId && seciliFirmaId !== TUM_TEG_ANAHTARI ? seciliFirmaId : null);

  const isMed = yapi === 'med';

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Canlı Test (Mümessil Deneyimi)</h1>
          <p className="fadmin-subtitle">
            Oturumdan çıkmadan saha mümessilinin gerçek üretim akışını ({YAPI_ETIKETLERI[yapi]}) uçtan uca test edin.
          </p>
        </div>
        <div className="fadmin-tagstack">
          <PDFStock />
          <button
            type="button"
            className="fadmin-btn"
            onClick={() => setTestSayac((s) => s + 1)}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>Yeni test</span>
          </button>
        </div>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      {isAdmin && (
        <div className="fadmin-test-bar">
          <div>
            <SearchableSelect
              label="Test Edilecek Firma Portföyü"
              value={seciliFirmaId}
              onChange={(val) => {
                setSeciliFirmaId(val || '');
                setTestSayac((s) => s + 1);
              }}
              options={firmaOptions}
              placeholder="Test firması seçin..."
              searchPlaceholder="Firma adı veya giriş kodu ara..."
              clearable={false}
              preserveLegacyValue={false}
            />
          </div>

          <div className={`fadmin-info-band ${!isMed ? 'fadmin-info-band--teg' : ''}`} style={{ marginBottom: 0 }}>
            <ShieldCheck size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
            <div>
              <strong>
                {isMed
                  ? 'Canlı FAST v18 · KÜB + PubMed + Türkçe Seslendirme + PDF'
                  : 'Canlı TEG v2 · Etiket + Sağlık Beyanı + PubMed + Türkçe Seslendirme + PDF'}
              </strong>
              Seçtiğiniz firmanın ürünleriyle tıpkı saha kullanıcısı gibi gerçek CPR üretebilir, seslendirmeyi dinleyebilir ve PDF indirebilirsiniz.
            </div>
          </div>
        </div>
      )}

      <div className="fadmin-test-stage">
        <FastCPRProvider
          key={`${yapi}-${etkinOverrideFirmaId || 'all'}-${testSayac}`}
          overrideFirmaId={etkinOverrideFirmaId}
        >
          <div className="main-container">
            <Kart1KonforAlani />
            <Kart2OgrenmStili />
            {isMed ? (
              <>
                <Kart3TedaviUrun />
                <Kart5StilCPR />
              </>
            ) : (
              <TegMainFlow overrideFirmaId={etkinOverrideFirmaId} />
            )}
          </div>
        </FastCPRProvider>
      </div>
    </div>
  );
}
