'use client';

import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  VARSAYILAN_HASTA_PROFILI,
  normalizeHastaProfili,
  olusturHastaProfiliEtiketi,
  olusturPopulasyonNorm,
  normEndikasyonAnahtari,
  olusturBaglamAnahtari,
  bulEngelleyiciProfilUyarisi,
} from '@/lib/hastaProfili';

const FastCPRContext = createContext(null);

function normMarkaAnahtari(urun) {
  const ad = String(urun?.urun_adi || '').trim().toLocaleLowerCase('tr-TR').replace(/ı/g, 'i');
  return `${urun?.firma_id || ''}::${ad}`;
}

function eslesenEndikasyonBul(endikasyonlar = [], aranan = '') {
  const hedef = normEndikasyonAnahtari(aranan);
  if (!hedef) return '';
  const bulunan = (endikasyonlar || []).find(
    s => normEndikasyonAnahtari(s?.endikasyon) === hedef
  );
  return bulunan?.endikasyon || '';
}

// Şikâyetin/seçimin endikasyonuna ait pozolojiyi bulur; bulunamazsa CPR üretilirken sunucu belirler.
function pozolojiBul(endikasyonlar, endikasyon) {
  const satirlar = endikasyonlar || [];
  const aranan = normEndikasyonAnahtari(endikasyon);
  const eslesen = aranan
    ? satirlar.find(s => normEndikasyonAnahtari(s.endikasyon) === aranan)
    : null;
  if (eslesen) return eslesen.pozoloji;
  return new Set(satirlar.map(s => s.pozoloji)).size === 1 ? satirlar[0]?.pozoloji || '' : '';
}

export function FastCPRProvider({ children, overrideFirmaId = null }) {

  const { currentUser } = useAuth();
  const etkinFirmaId = overrideFirmaId || currentUser?.firma_id || null;

  // ─── Ürün Listesi ───────────────────────────────────────────────
  const [urunler, setUrunler] = useState([]);
  const [rakipKatalog, setRakipKatalog] = useState([]);

  // ─── Farmasötik Form Listesi (HL7 v3-orderableDrugForm) ─────────
  const [farmasotikFormlar, setFarmasotikFormlar] = useState([]);

  // ─── Seçili Ürün ────────────────────────────────────────────────
  const [selectedUrun, setSelectedUrun] = useState(null);
  const [kubLoading, setKubLoading] = useState(false);

  // ─── Kullanım Şekli ─────────────────────────────────────────────
  const [usageType, setUsageType] = useState('');

  // ─── Pozoloji ───────────────────────────────────────────────────
  const [posology, setPosology] = useState('');

  // ─── Kişiye Özel Tanıtım Kriterleri (Hedef Hasta Profili) ───────
  const [hastaProfili, setHastaProfili] = useState(VARSAYILAN_HASTA_PROFILI);
  const profilBellekRef = useRef(new Map());
  const profilGecisiRef = useRef(false);
  const aktifProfilAnahtarRef = useRef('');
  const sikayetIstekleriRef = useRef(new Set());
  const urunDetayCacheRef = useRef(new Map());
  const urunSecimIstekRef = useRef(0);

  // ─── Seçili Onaylı Endikasyon & Hasta Şikâyeti Havuzu ───────────
  const [selectedEndikasyon, setSelectedEndikasyon] = useState('');
  const [claims, setClaims]                       = useState([]);
  const [problems, setProblems]                   = useState([]);
  const [dbSikayetItems, setDbSikayetItems]       = useState([]);
  const [aiSikayetItems, setAiSikayetItems]       = useState([]);
  const [sikayetLoading, setSikayetLoading]       = useState(false);
  const [selectedSikayetObj, setSelectedSikayetObj] = useState(null);

  // ─── Seçili Claim ───────────────────────────────────────────────
  const [selectedClaim, setSelectedClaim]         = useState('');
  const [selectedClaimText, setSelectedClaimText] = useState('');

  // ─── Seçili Problem ─────────────────────────────────────────────
  const [selectedProblem, setSelectedProblem] = useState('');

  // ─── Rakip ──────────────────────────────────────────────────────
  const [selectedRakipId, setSelectedRakipId]       = useState('');
  const [selectedRakip, setSelectedRakip]           = useState('');
  const [selectedRakipEtken, setSelectedRakipEtken] = useState('');
  const [selectedRakipForm, setSelectedRakipForm]   = useState('');

  // ─── Öğrenme Stilleri ───────────────────────────────────────────
  const [learningStyles, setLearningStyles] = useState([]);

  // ─── CPR Metinleri & Meta / Alternatif Literatür ───────────────
  const [cprTexts, setCprTexts] = useState({
    activist: '', reflector: '', theorist: '', pragmatist: ''
  });
  const [cprMetaByStyle, setCprMetaByStyle] = useState({});
  const [altLitByStyle, setAltLitByStyle] = useState({});

  // ─── Feedback ID'leri (stil bazlı) ──────────────────────────────
  const [feedbackIds, setFeedbackIds] = useState({
    activist: null, reflector: null, theorist: null, pragmatist: null
  });

  // Rakip bilgisi değiştiğinde eski profile ait önbellekleri temizle
  const rakipAnahtarIlkRef = useRef(true);
  useEffect(() => {
    if (rakipAnahtarIlkRef.current) {
      rakipAnahtarIlkRef.current = false;
      return;
    }
    profilBellekRef.current.clear();
  }, [selectedRakip, selectedRakipEtken, selectedRakipForm]);

  // ────────────────────────────────────────────────────────────────
  // Uygulama açılırken ürün listesini ve farmasötik formları çek
  // ────────────────────────────────────────────────────────────────
  useEffect(() => {
    urunDetayCacheRef.current.clear();
    if (!currentUser) return;
    async function loadUrunler() {
      try {
        const url = etkinFirmaId ? `/fast/api/urun/list?firma_id=${encodeURIComponent(etkinFirmaId)}` : '/fast/api/urun/list';
        const res  = await fetch(url);
        const data = await res.json();
        if (data.success) setUrunler(data.urunler);
      } catch (err) {
        console.error('Ürün listesi yüklenemedi:', err);
      }
    }
    async function loadFarmasotikFormlar() {
      try {
        const res  = await fetch('/fast/api/urun/farmasotik-formlar');
        const data = await res.json();
        if (data.success) setFarmasotikFormlar(data.data || []);
      } catch (err) {
        console.error('Farmasötik form listesi yüklenemedi:', err);
      }
    }
    async function loadRakipKatalog() {
      try {
        const res = await fetch('/fast/api/urun/katalog');
        const data = await res.json();
        if (data.success) setRakipKatalog(data.katalog || []);
      } catch (err) {
        console.error('Rakip kataloğu yüklenemedi:', err);
      }
    }
    loadUrunler();
    loadFarmasotikFormlar();
    loadRakipKatalog();
  }, [currentUser, etkinFirmaId]);

  async function fetchYeniSikayetOnerileri(
    urunObj,
    haricMetinler = [],
    profilObj = hastaProfili,
    hedefEndikasyon = selectedEndikasyon
  ) {
    if (!urunObj?.atc_kodu_4 || !hedefEndikasyon) return [];
    const hedefAnahtar = olusturBaglamAnahtari(urunObj.id, profilObj, hedefEndikasyon);
    aktifProfilAnahtarRef.current = hedefAnahtar;
    sikayetIstekleriRef.current.add(hedefAnahtar);
    setSikayetLoading(true);
    try {
      const res = await fetch('/fast/api/cpr/suggest-problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          atc_kodu_4: urunObj.atc_kodu_4,
          urun_id: urunObj.id,
          endikasyon: hedefEndikasyon,
          haric_tut: haricMetinler,
          hasta_profili: normalizeHastaProfili(profilObj),
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.suggestions)) {
        // Kullanıcı başka profile/endikasyona geçtiyse bile sonucu istendiği bağlamın belleğine kaydet
        const mevcutKayit = profilBellekRef.current.get(hedefAnahtar);
        if (mevcutKayit) {
          profilBellekRef.current.set(hedefAnahtar, {
            ...mevcutKayit,
            aiSikayetItems: data.suggestions,
          });
        } else {
          profilBellekRef.current.set(hedefAnahtar, {
            posology: pozolojiBul(urunObj.endikasyonlar, hedefEndikasyon),
            aiSikayetItems: data.suggestions,
            selectedSikayetObj: null,
            selectedClaim: '',
            selectedClaimText: '',
            selectedProblem: '',
            cprTexts: { activist: '', reflector: '', theorist: '', pragmatist: '' },
            cprMetaByStyle: {},
            altLitByStyle: {},
            feedbackIds: { activist: null, reflector: null, theorist: null, pragmatist: null },
          });
        }
        if (aktifProfilAnahtarRef.current === hedefAnahtar) {
          setAiSikayetItems(data.suggestions);
        }
        return data.suggestions;
      }
    } catch (err) {
      console.error('Yeni hasta şikâyeti önerileri alınamadı:', err);
    } finally {
      sikayetIstekleriRef.current.delete(hedefAnahtar);
      if (aktifProfilAnahtarRef.current === hedefAnahtar) {
        setSikayetLoading(false);
      }
    }
    return [];
  }

  // ────────────────────────────────────────────────────────────────
  // Ürün seçilince detay + (tek endikasyonluysa veya form geçişinde korunduysa) şikâyet listesini çek
  // ────────────────────────────────────────────────────────────────
  async function handleUrunSelect(urunId) {
    const istekId = ++urunSecimIstekRef.current;
    profilBellekRef.current.clear();
    sikayetIstekleriRef.current.clear();

    if (!urunId) {
      aktifProfilAnahtarRef.current = '';
      setKubLoading(false);
      setSikayetLoading(false);
      setSelectedUrun(null);
      setSelectedEndikasyon('');
      setUsageType('');
      setPosology('');
      setClaims([]);
      setProblems([]);
      setDbSikayetItems([]);
      setAiSikayetItems([]);
      setSelectedSikayetObj(null);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setSelectedRakipId('');
      setSelectedRakip('');
      setSelectedRakipEtken('');
      setSelectedRakipForm('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setCprMetaByStyle({});
      setAltLitByStyle({});
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
      return;
    }

    try {
      const anahtarId = String(urunId);
      const onbellekDetay = urunDetayCacheRef.current.get(anahtarId) || null;
      const listeUrunu = urunler.find(item => String(item.id) === anahtarId) || null;
      const baslangicUrun = onbellekDetay || listeUrunu;

      const ayniMarkaFormGecisi = Boolean(
        selectedUrun &&
        baslangicUrun &&
        normMarkaAnahtari(selectedUrun) === normMarkaAnahtari(baslangicUrun)
      );
      const onEndikasyonlar = Array.isArray(baslangicUrun?.endikasyonlar)
        ? baslangicUrun.endikasyonlar
        : [];
      let aktifEndikasyon = ayniMarkaFormGecisi
        ? eslesenEndikasyonBul(onEndikasyonlar, selectedEndikasyon)
        : '';
      if (!aktifEndikasyon && onEndikasyonlar.length === 1) {
        aktifEndikasyon = onEndikasyonlar[0].endikasyon;
      }

      const ilkEngel = baslangicUrun
        ? bulEngelleyiciProfilUyarisi(baslangicUrun.populasyon_uyarilari, hastaProfili)
        : null;
      let aktifProfil = ilkEngel ? VARSAYILAN_HASTA_PROFILI : hastaProfili;
      let aktifPop = olusturPopulasyonNorm(aktifProfil);
      if (ilkEngel) {
        setHastaProfili(VARSAYILAN_HASTA_PROFILI);
      }
      aktifProfilAnahtarRef.current = olusturBaglamAnahtari(anahtarId, aktifProfil, aktifEndikasyon);

      setSelectedEndikasyon(aktifEndikasyon);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setSelectedSikayetObj(null);
      setDbSikayetItems([]);
      setAiSikayetItems([]);
      setClaims([]);
      setProblems([]);
      if (!ayniMarkaFormGecisi) {
        setSelectedRakipId('');
        setSelectedRakip('');
        setSelectedRakipEtken('');
        setSelectedRakipForm('');
      }
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setCprMetaByStyle({});
      setAltLitByStyle({});
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });

      const ilkKubBekliyor = Boolean(
        baslangicUrun &&
        !onbellekDetay &&
        !baslangicUrun.kub_hazir &&
        onEndikasyonlar.length === 0
      );
      setKubLoading(ilkKubBekliyor);

      // Seçilen ürünü ağ yanıtını beklemeden 0 ms içinde kutuda ve detay alanlarında göster
      if (baslangicUrun) {
        setSelectedUrun(baslangicUrun);
        setUsageType(baslangicUrun.kullanim_sekli || '');
        setPosology(pozolojiBul(onEndikasyonlar, aktifEndikasyon));
        setSikayetLoading(Boolean(!ilkKubBekliyor && baslangicUrun.atc_kodu_4 && aktifEndikasyon));
      } else {
        setSikayetLoading(false);
      }

      const detayPromise = onbellekDetay
        ? Promise.resolve(onbellekDetay)
        : fetch(`/fast/api/urun/detail?id=${encodeURIComponent(anahtarId)}`)
            .then(r => r.json())
            .then(d => {
              if (!d?.success || !d.urun) return null;
              urunDetayCacheRef.current.set(anahtarId, d.urun);
              return d.urun;
            });

      const onAtc4 = baslangicUrun?.atc_kodu_4 || '';
      const onPop = aktifPop;
      const onEnd = aktifEndikasyon;
      const contentPromise = onAtc4 && onEnd
        ? fetch(
            `/fast/api/cpr/get-content?atc4=${encodeURIComponent(onAtc4)}&pop=${encodeURIComponent(onPop)}&endikasyon=${encodeURIComponent(onEnd)}`
          )
            .then(r => r.json())
            .catch(() => null)
        : Promise.resolve(null);

      const [u, ilkContentData] = await Promise.all([detayPromise, contentPromise]);
      if (urunSecimIstekRef.current !== istekId) return;
      setKubLoading(false);
      if (!u) {
        setSikayetLoading(false);
        return;
      }

      if (u.kub_hazir) {
        setUrunler(prev =>
          prev.map(item =>
            String(item.id) === anahtarId
              ? {
                  ...item,
                  etken_madde: u.etken_madde || item.etken_madde,
                  atc_kodu_4: u.atc_kodu_4 || item.atc_kodu_4,
                  kub_adresi: u.kub_adresi || item.kub_adresi,
                  kub_hazir: true,
                  populasyon_uyarilari: u.populasyon_uyarilari || item.populasyon_uyarilari,
                  endikasyonlar: Array.isArray(u.endikasyonlar) ? u.endikasyonlar : item.endikasyonlar,
                }
              : item
          )
        );
      }

      const tamEndikasyonlar = Array.isArray(u.endikasyonlar) ? u.endikasyonlar : [];
      if (!aktifEndikasyon) {
        if (ayniMarkaFormGecisi && selectedEndikasyon) {
          aktifEndikasyon = eslesenEndikasyonBul(tamEndikasyonlar, selectedEndikasyon);
        }
        if (!aktifEndikasyon && tamEndikasyonlar.length === 1) {
          aktifEndikasyon = tamEndikasyonlar[0].endikasyon;
        }
      }

      const sonEngel = bulEngelleyiciProfilUyarisi(u.populasyon_uyarilari, aktifProfil);
      if (sonEngel) {
        aktifProfil = VARSAYILAN_HASTA_PROFILI;
        aktifPop = olusturPopulasyonNorm(aktifProfil);
        setHastaProfili(VARSAYILAN_HASTA_PROFILI);
      }

      aktifProfilAnahtarRef.current = olusturBaglamAnahtari(anahtarId, aktifProfil, aktifEndikasyon);
      setSelectedUrun(u);
      setSelectedEndikasyon(aktifEndikasyon);
      setUsageType(u.kullanim_sekli || '');
      setPosology(pozolojiBul(tamEndikasyonlar, aktifEndikasyon));

      if (!u.atc_kodu_4 || !aktifEndikasyon) {
        setSikayetLoading(false);
        return;
      }

      let contentData =
        u.atc_kodu_4 === onAtc4 &&
        aktifPop === onPop &&
        aktifEndikasyon === onEnd &&
        ilkContentData
          ? ilkContentData
          : null;

      if (!contentData) {
        setSikayetLoading(true);
        const contentRes = await fetch(
          `/fast/api/cpr/get-content?atc4=${encodeURIComponent(u.atc_kodu_4)}&pop=${encodeURIComponent(aktifPop)}&endikasyon=${encodeURIComponent(aktifEndikasyon)}`
        );
        contentData = await contentRes.json();
        if (urunSecimIstekRef.current !== istekId) return;
      }

      const kayitliItems = contentData?.success ? (contentData.items || []) : [];
      setDbSikayetItems(kayitliItems);
      setProblems(contentData?.problems || []);
      setClaims(contentData?.claims || []);

      // DB'de bu profil + endikasyona ait henüz onaylı kayıt yoksa otomatik 10 hasta şikâyeti üret
      if (kayitliItems.length === 0) {
        await fetchYeniSikayetOnerileri(u, [], aktifProfil, aktifEndikasyon);
      } else {
        setSikayetLoading(false);
      }
    } catch (err) {
      if (urunSecimIstekRef.current === istekId) {
        setKubLoading(false);
        setSikayetLoading(false);
      }
      console.error('Ürün detayı yüklenemedi:', err);
    }
  }

  // ────────────────────────────────────────────────────────────────
  // Onaylı Endikasyon seçilince yalnızca o endikasyona ait şikâyetleri yükle / üret
  // ────────────────────────────────────────────────────────────────
  function handleEndikasyonChange(yeniEndikasyonDegeri) {
    const yeniEndikasyon = String(yeniEndikasyonDegeri || '').trim();
    if (!selectedUrun?.id || yeniEndikasyon === selectedEndikasyon) return;

    const popNorm = olusturPopulasyonNorm(hastaProfili);
    if (selectedEndikasyon) {
      const eskiAnahtar = olusturBaglamAnahtari(selectedUrun.id, hastaProfili, selectedEndikasyon);
      profilBellekRef.current.set(eskiAnahtar, {
        posology,
        aiSikayetItems,
        selectedSikayetObj,
        selectedClaim,
        selectedClaimText,
        selectedProblem,
        cprTexts,
        cprMetaByStyle,
        altLitByStyle,
        feedbackIds,
      });
    }

    profilGecisiRef.current = true;

    if (!yeniEndikasyon) {
      aktifProfilAnahtarRef.current = olusturBaglamAnahtari(selectedUrun.id, hastaProfili, '');
      setSelectedEndikasyon('');
      setSikayetLoading(false);
      setPosology(pozolojiBul(selectedUrun.endikasyonlar, ''));
      setDbSikayetItems([]);
      setAiSikayetItems([]);
      setSelectedSikayetObj(null);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setCprMetaByStyle({});
      setAltLitByStyle({});
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
      return;
    }

    const yeniAnahtar = olusturBaglamAnahtari(selectedUrun.id, hastaProfili, yeniEndikasyon);
    const kayitli = profilBellekRef.current.get(yeniAnahtar);
    const istekSuruyor = sikayetIstekleriRef.current.has(yeniAnahtar);
    const yeniPozoloji = pozolojiBul(selectedUrun.endikasyonlar, yeniEndikasyon);

    aktifProfilAnahtarRef.current = yeniAnahtar;
    setSelectedEndikasyon(yeniEndikasyon);

    if (kayitli) {
      setPosology(kayitli.posology || yeniPozoloji);
      setAiSikayetItems(kayitli.aiSikayetItems || []);
      setSelectedSikayetObj(kayitli.selectedSikayetObj);
      setSelectedClaim(kayitli.selectedClaim);
      setSelectedClaimText(kayitli.selectedClaimText);
      setSelectedProblem(kayitli.selectedProblem);
      setCprTexts(kayitli.cprTexts);
      setCprMetaByStyle(kayitli.cprMetaByStyle || {});
      setAltLitByStyle(kayitli.altLitByStyle || {});
      setFeedbackIds(kayitli.feedbackIds);

      if (selectedUrun.atc_kodu_4) {
        fetch(
          `/fast/api/cpr/get-content?atc4=${encodeURIComponent(selectedUrun.atc_kodu_4)}&pop=${encodeURIComponent(popNorm)}&endikasyon=${encodeURIComponent(yeniEndikasyon)}`
        )
          .then(res => res.json())
          .then(contentData => {
            if (aktifProfilAnahtarRef.current !== yeniAnahtar) return;
            const kayitliDb = contentData?.success ? (contentData.items || []) : [];
            setDbSikayetItems(kayitliDb);
            setProblems(contentData?.problems || []);
            setClaims(contentData?.claims || []);

            const listeBos = !Array.isArray(kayitli.aiSikayetItems) || kayitli.aiSikayetItems.length === 0;
            if (istekSuruyor) {
              setSikayetLoading(true);
            } else if (listeBos && kayitliDb.length === 0) {
              fetchYeniSikayetOnerileri(selectedUrun, [], hastaProfili, yeniEndikasyon);
            } else {
              setSikayetLoading(false);
            }
          })
          .catch(() => {
            if (aktifProfilAnahtarRef.current === yeniAnahtar) {
              setSikayetLoading(istekSuruyor);
            }
          });
      } else {
        setSikayetLoading(istekSuruyor);
      }
      return;
    }

    setPosology(yeniPozoloji);
    setDbSikayetItems([]);
    setAiSikayetItems([]);
    setSelectedSikayetObj(null);
    setSelectedClaim('');
    setSelectedClaimText('');
    setSelectedProblem('');
    setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
    setCprMetaByStyle({});
    setAltLitByStyle({});
    setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });

    if (!selectedUrun.atc_kodu_4) {
      setSikayetLoading(false);
      return;
    }

    setSikayetLoading(true);
    fetch(
      `/fast/api/cpr/get-content?atc4=${encodeURIComponent(selectedUrun.atc_kodu_4)}&pop=${encodeURIComponent(popNorm)}&endikasyon=${encodeURIComponent(yeniEndikasyon)}`
    )
      .then(res => res.json())
      .then(contentData => {
        if (aktifProfilAnahtarRef.current !== yeniAnahtar) return;
        const kayitliItems = contentData?.success ? (contentData.items || []) : [];
        setDbSikayetItems(kayitliItems);
        setProblems(contentData?.problems || []);
        setClaims(contentData?.claims || []);
        if (kayitliItems.length === 0) {
          fetchYeniSikayetOnerileri(selectedUrun, [], hastaProfili, yeniEndikasyon);
        } else {
          setSikayetLoading(false);
        }
      })
      .catch(() => {
        if (aktifProfilAnahtarRef.current === yeniAnahtar) {
          fetchYeniSikayetOnerileri(selectedUrun, [], hastaProfili, yeniEndikasyon);
        }
      });
  }

  // ────────────────────────────────────────────────────────────────
  // Kullanıcı "Yeni Şikâyet Üret / Yeniden Üret" tıkladığında yeni öneriler al
  // ────────────────────────────────────────────────────────────────
  async function handleYeniSikayetUret() {
    if (!selectedUrun?.atc_kodu_4 || !selectedEndikasyon || sikayetLoading) return;
    const haricMetinler = [
      ...dbSikayetItems.map(i => i.problem),
      ...aiSikayetItems.map(i => i.problem),
    ];
    // Mevcut seçim bir AI önerisiyse temizle
    if (selectedSikayetObj?.kaynak === 'ai') {
      setSelectedSikayetObj(null);
      setPosology(pozolojiBul(selectedUrun.endikasyonlar, selectedEndikasyon));
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
    }
    await fetchYeniSikayetOnerileri(selectedUrun, haricMetinler, hastaProfili, selectedEndikasyon);
  }

  function handleHastaProfiliChange(alan, deger) {
    const yeniProfil = normalizeHastaProfili({ ...hastaProfili, [alan]: deger });
    const eskiNorm = olusturPopulasyonNorm(hastaProfili);
    const yeniNorm = olusturPopulasyonNorm(yeniProfil);

    if (eskiNorm === yeniNorm) return;

    if (selectedUrun?.id) {
      const eskiAnahtar = olusturBaglamAnahtari(selectedUrun.id, hastaProfili, selectedEndikasyon);
      const yeniAnahtar = olusturBaglamAnahtari(selectedUrun.id, yeniProfil, selectedEndikasyon);

      if (selectedEndikasyon) {
        // Mevcut profil + endikasyona ait şikâyet, CPR, meta ve alternatif literatür durumunu bellek önbelleğine kaydet
        profilBellekRef.current.set(eskiAnahtar, {
          posology,
          aiSikayetItems,
          selectedSikayetObj,
          selectedClaim,
          selectedClaimText,
          selectedProblem,
          cprTexts,
          cprMetaByStyle,
          altLitByStyle,
          feedbackIds,
        });
      }

      const engelUyari = bulEngelleyiciProfilUyarisi(selectedUrun.populasyon_uyarilari, yeniProfil);
      if (engelUyari || !selectedEndikasyon) {
        aktifProfilAnahtarRef.current = yeniAnahtar;
        setSikayetLoading(false);
        setDbSikayetItems([]);
        setAiSikayetItems([]);
        setSelectedSikayetObj(null);
        setSelectedClaim('');
        setSelectedClaimText('');
        setSelectedProblem('');
        setPosology(pozolojiBul(selectedUrun.endikasyonlar, selectedEndikasyon));
        setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
        setCprMetaByStyle({});
        setAltLitByStyle({});
        setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
        setHastaProfili(yeniProfil);
        return;
      }

      const kayitli = profilBellekRef.current.get(yeniAnahtar);
      const istekSuruyor = sikayetIstekleriRef.current.has(yeniAnahtar);
      profilGecisiRef.current = true;

      if (kayitli) {
        aktifProfilAnahtarRef.current = yeniAnahtar;
        setPosology(kayitli.posology);
        setAiSikayetItems(kayitli.aiSikayetItems || []);
        setSelectedSikayetObj(kayitli.selectedSikayetObj);
        setSelectedClaim(kayitli.selectedClaim);
        setSelectedClaimText(kayitli.selectedClaimText);
        setSelectedProblem(kayitli.selectedProblem);
        setCprTexts(kayitli.cprTexts);
        setCprMetaByStyle(kayitli.cprMetaByStyle || {});
        setAltLitByStyle(kayitli.altLitByStyle || {});
        setFeedbackIds(kayitli.feedbackIds);
        setHastaProfili(yeniProfil);

        if (selectedUrun.atc_kodu_4) {
          fetch(
            `/fast/api/cpr/get-content?atc4=${encodeURIComponent(selectedUrun.atc_kodu_4)}&pop=${encodeURIComponent(yeniNorm)}&endikasyon=${encodeURIComponent(selectedEndikasyon)}`
          )
            .then(res => res.json())
            .then(contentData => {
              if (aktifProfilAnahtarRef.current !== yeniAnahtar) return;
              const kayitliDb = contentData?.success ? (contentData.items || []) : [];
              setDbSikayetItems(kayitliDb);
              setProblems(contentData?.problems || []);
              setClaims(contentData?.claims || []);

              const listeBos = !Array.isArray(kayitli.aiSikayetItems) || kayitli.aiSikayetItems.length === 0;
              if (istekSuruyor) {
                setSikayetLoading(true);
              } else if (listeBos && kayitliDb.length === 0) {
                fetchYeniSikayetOnerileri(selectedUrun, [], yeniProfil, selectedEndikasyon);
              } else {
                setSikayetLoading(false);
              }
            })
            .catch(() => {
              if (aktifProfilAnahtarRef.current === yeniAnahtar) {
                setSikayetLoading(istekSuruyor);
              }
            });
        } else {
          setSikayetLoading(istekSuruyor);
        }
        return;
      }

      aktifProfilAnahtarRef.current = yeniAnahtar;
      setSikayetLoading(Boolean(selectedUrun.atc_kodu_4));
      setDbSikayetItems([]);
      setPosology(pozolojiBul(selectedUrun.endikasyonlar, selectedEndikasyon));
      setAiSikayetItems([]);
      setSelectedSikayetObj(null);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setCprMetaByStyle({});
      setAltLitByStyle({});
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
      setHastaProfili(yeniProfil);

      if (selectedUrun.atc_kodu_4) {
        fetch(
          `/fast/api/cpr/get-content?atc4=${encodeURIComponent(selectedUrun.atc_kodu_4)}&pop=${encodeURIComponent(yeniNorm)}&endikasyon=${encodeURIComponent(selectedEndikasyon)}`
        )
          .then(res => res.json())
          .then(contentData => {
            if (aktifProfilAnahtarRef.current !== yeniAnahtar) return;
            const kayitliItems = contentData?.success ? (contentData.items || []) : [];
            setDbSikayetItems(kayitliItems);
            setProblems(contentData?.problems || []);
            setClaims(contentData?.claims || []);
            if (kayitliItems.length === 0) {
              fetchYeniSikayetOnerileri(selectedUrun, [], yeniProfil, selectedEndikasyon);
            } else {
              setSikayetLoading(false);
            }
          })
          .catch(() => {
            if (aktifProfilAnahtarRef.current === yeniAnahtar) {
              fetchYeniSikayetOnerileri(selectedUrun, [], yeniProfil, selectedEndikasyon);
            }
          });
      }
      return;
    }

    setHastaProfili(yeniProfil);
  }

  // ────────────────────────────────────────────────────────────────
  // Hasta Şikâyeti seçilince — 4. seviye ATC problem + (varsa onaylı claim) eşleştir
  // ────────────────────────────────────────────────────────────────
  function handleClaimChange(secilenDeger) {
    setSelectedClaim(secilenDeger);
    const birlesikListe = [...aiSikayetItems, ...dbSikayetItems];
    const bulunan = birlesikListe.find(item => item.problem === secilenDeger) || null;
    setSelectedSikayetObj(bulunan);
    setPosology(pozolojiBul(selectedUrun?.endikasyonlar, bulunan?.endikasyon || selectedEndikasyon));
    setSelectedProblem(bulunan?.problem || secilenDeger || '');
    setSelectedClaimText(bulunan?.claim || bulunan?.problem || secilenDeger || '');
  }

  // ────────────────────────────────────────────────────────────────
  // Rakip (TİTCK Merkezi Kataloğundan Seçim)
  // ────────────────────────────────────────────────────────────────
  function handleRakipChange(value) {
    setSelectedRakip(value);
  }

  function handleRakipKatalogSelect(katalogId) {
    if (!katalogId) {
      setSelectedRakipId('');
      setSelectedRakip('');
      setSelectedRakipEtken('');
      setSelectedRakipForm('');
      return;
    }
    const idStr = String(katalogId);
    const bulunan = rakipKatalog.find(item => String(item.id) === idStr) || null;
    if (!bulunan) return;
    setSelectedRakipId(idStr);
    setSelectedRakip(bulunan.urun_adi || '');
    setSelectedRakipEtken(bulunan.etken_madde || '');
    setSelectedRakipForm(bulunan.kullanim_sekli || '');
  }

  // ────────────────────────────────────────────────────────────────
  // Öğrenme Stili — manuel toggle
  // ────────────────────────────────────────────────────────────────
  function handleLearningStyleToggle(styleId) {
    setLearningStyles(prev =>
      prev.includes(styleId)
        ? prev.filter(s => s !== styleId)
        : [...prev, styleId]
    );
  }

  // ────────────────────────────────────────────────────────────────
  // Öğrenme Stili — hepsini seç / kaldır
  // ────────────────────────────────────────────────────────────────
  function handleToggleAll(allStyles) {
    if (learningStyles.length === allStyles.length) {
      setLearningStyles([]);
    } else {
      setLearningStyles(allStyles.map(s => s.id));
    }
  }

  // ────────────────────────────────────────────────────────────────
  // Öğrenme Stili — LSA testi sonucu otomatik hesaplama
  // ────────────────────────────────────────────────────────────────
  function handleLSAStyleCalculated(stilAdi, styleToId) {
    const styleId = styleToId[stilAdi];
    if (!styleId) return;
    setLearningStyles([styleId]);
  }

  // ────────────────────────────────────────────────────────────────
  // Context Value
  // ────────────────────────────────────────────────────────────────
  const value = {
    // Ürün
    urunler,
    rakipKatalog,
    farmasotikFormlar,
    selectedUrun,
    kubLoading,
    handleUrunSelect,

    // Kullanım & Pozoloji
    usageType,
    setUsageType,
    posology,
    setPosology,

    // Kişiye Özel Tanıtım Kriterleri
    hastaProfili,
    hastaProfiliEtiketi: olusturHastaProfiliEtiketi(hastaProfili),
    handleHastaProfiliChange,
    profilGecisiRef,
    profilBellekRef,
    aktifProfilAnahtarRef,

    // Seçili Onaylı Endikasyon & 4. Seviye ATC Hasta Şikâyeti Havuzu
    selectedEndikasyon,
    handleEndikasyonChange,
    claims,
    dbSikayetItems,
    aiSikayetItems,
    sikayetLoading,
    selectedSikayetObj,
    setDbSikayetItems,
    setAiSikayetItems,
    setSelectedSikayetObj,
    handleYeniSikayetUret,
    selectedClaim,
    selectedClaimText,
    setSelectedClaimText,
    handleClaimChange,

    // Problem
    problems,
    selectedProblem,

    // Rakip
    selectedRakipId,
    handleRakipKatalogSelect,
    selectedRakip,
    handleRakipChange,
    selectedRakipEtken,
    setSelectedRakipEtken,
    selectedRakipForm,
    setSelectedRakipForm,

    // Öğrenme Stili
    learningStyles,
    handleLearningStyleToggle,
    handleToggleAll,
    handleLSAStyleCalculated,

    // CPR Metinleri & Meta / Alternatif Literatür
    cprTexts,
    setCprTexts,
    cprMetaByStyle,
    setCprMetaByStyle,
    altLitByStyle,
    setAltLitByStyle,

    // Feedback (stil bazlı)
    feedbackIds,
    setFeedbackIds,
  };

  return (
    <FastCPRContext.Provider value={value}>
      {children}
    </FastCPRContext.Provider>
  );
}

export function useFastCPR() {
  const ctx = useContext(FastCPRContext);
  if (!ctx) throw new Error('useFastCPR, FastCPRProvider içinde kullanılmalıdır.');
  return ctx;
}