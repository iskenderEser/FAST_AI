'use client';

import { createContext, useContext, useState, useEffect } from 'react';
import { useAuth } from './AuthContext';

const FastCPRContext = createContext(null);

export function FastCPRProvider({ children }) {

  const { currentUser } = useAuth();

  // ─── Ürün Listesi ───────────────────────────────────────────────
  const [urunler, setUrunler] = useState([]);

  // ─── Farmasötik Form Listesi (HL7 v3-orderableDrugForm) ─────────
  const [farmasotikFormlar, setFarmasotikFormlar] = useState([]);

  // ─── Seçili Ürün ────────────────────────────────────────────────
  const [selectedUrun, setSelectedUrun] = useState(null);

  // ─── Kullanım Şekli ─────────────────────────────────────────────
  const [usageType, setUsageType] = useState('');

  // ─── Pozoloji ───────────────────────────────────────────────────
  const [posologyOptions, setPosologyOptions] = useState([]);
  const [posology, setPosology] = useState('');

  // ─── Claim / Hasta Şikâyeti Havuzu (4. Seviye ATC + Geriye Uyum) ─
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
  const [selectedRakip, setSelectedRakip]           = useState('');
  const [selectedRakipEtken, setSelectedRakipEtken] = useState('');
  const [selectedRakipForm, setSelectedRakipForm]   = useState('');

  // ─── Öğrenme Stilleri ───────────────────────────────────────────
  const [learningStyles, setLearningStyles] = useState([]);

  // ─── CPR Metinleri ──────────────────────────────────────────────
  const [cprTexts, setCprTexts] = useState({
    activist: '', reflector: '', theorist: '', pragmatist: ''
  });

  // ─── Feedback ID'leri (stil bazlı) ──────────────────────────────
  const [feedbackIds, setFeedbackIds] = useState({
    activist: null, reflector: null, theorist: null, pragmatist: null
  });

  // ────────────────────────────────────────────────────────────────
  // Uygulama açılırken ürün listesini ve farmasötik formları çek
  // ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!currentUser) return;
    async function loadUrunler() {
      try {
        const firmaId = currentUser?.firma_id;
        const url = firmaId ? `/api/urun/list?firma_id=${firmaId}` : '/api/urun/list';
        const res  = await fetch(url);
        const data = await res.json();
        if (data.success) setUrunler(data.urunler);
      } catch (err) {
        console.error('Ürün listesi yüklenemedi:', err);
      }
    }
    async function loadFarmasotikFormlar() {
      try {
        const res  = await fetch('/api/urun/farmasotik-formlar');
        const data = await res.json();
        if (data.success) setFarmasotikFormlar(data.data || []);
      } catch (err) {
        console.error('Farmasötik form listesi yüklenemedi:', err);
      }
    }
    loadUrunler();
    loadFarmasotikFormlar();
  }, [currentUser]);

  async function fetchYeniSikayetOnerileri(urunObj, haricMetinler = []) {
    if (!urunObj?.atc_kodu_4) return [];
    setSikayetLoading(true);
    try {
      const res = await fetch('/api/cpr/suggest-problems', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          atc_kodu_4: urunObj.atc_kodu_4,
          urun_id: urunObj.id,
          haric_tut: haricMetinler,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.suggestions)) {
        setAiSikayetItems(data.suggestions);
        return data.suggestions;
      }
    } catch (err) {
      console.error('Yeni hasta şikâyeti önerileri alınamadı:', err);
    } finally {
      setSikayetLoading(false);
    }
    return [];
  }

  // ────────────────────────────────────────────────────────────────
  // Ürün seçilince detay + 4. seviye ATC hasta şikâyeti listesini çek
  // ────────────────────────────────────────────────────────────────
  async function handleUrunSelect(urunId) {
    if (!urunId) {
      setSelectedUrun(null);
      setUsageType('');
      setPosologyOptions([]);
      setPosology('');
      setClaims([]);
      setProblems([]);
      setDbSikayetItems([]);
      setAiSikayetItems([]);
      setSelectedSikayetObj(null);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setSelectedRakip('');
      setSelectedRakipEtken('');
      setSelectedRakipForm('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
      return;
    }

    try {
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setSelectedSikayetObj(null);
      setDbSikayetItems([]);
      setAiSikayetItems([]);
      setClaims([]);
      setProblems([]);
      setSelectedRakip('');
      setSelectedRakipEtken('');
      setSelectedRakipForm('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });

      const detayRes  = await fetch(`/api/urun/detail?id=${urunId}`);
      const detayData = await detayRes.json();

      if (detayData.success) {
        const u = detayData.urun;
        setSelectedUrun(u);
        setUsageType(u.kullanim_sekli || '');
        setPosologyOptions(u.pozoloji  || []);
        setPosology(u.pozoloji?.[0]    || '');

        if (u.atc_kodu_4) {
          // 4. Seviye ATC akışı: önce DB'deki onaylı atc_problems kayıtlarına bak (0 token)
          const contentRes  = await fetch(`/api/cpr/get-content?atc4=${encodeURIComponent(u.atc_kodu_4)}`);
          const contentData = await contentRes.json();
          const kayitliItems = contentData.success ? (contentData.items || []) : [];
          setDbSikayetItems(kayitliItems);
          setProblems(contentData.problems || []);
          setClaims(contentData.claims || []);

          // Day 1: DB'de henüz 0 onaylı kayıt varsa otomatik 5 hasta şikâyeti üret
          if (kayitliItems.length === 0) {
            await fetchYeniSikayetOnerileri(u, []);
          }
        } else {
          // Henüz 4. seviye ATC tanımlanmamış eski ürünlerde mevcut 2. seviye yedek akış
          const contentRes  = await fetch(`/api/cpr/get-content?atc=${encodeURIComponent(u.atc_kodu)}`);
          const contentData = await contentRes.json();
          if (contentData.success) {
            setClaims(contentData.claims || []);
            setProblems(contentData.problems || []);
          }
        }
      }
    } catch (err) {
      console.error('Ürün detayı yüklenemedi:', err);
    }
  }

  // ────────────────────────────────────────────────────────────────
  // Kullanıcı "Yeni Şikâyet Üret / Yeniden Üret" tıkladığında yeni 5 öneri al
  // ────────────────────────────────────────────────────────────────
  async function handleYeniSikayetUret() {
    if (!selectedUrun?.atc_kodu_4 || sikayetLoading) return;
    const haricMetinler = [
      ...dbSikayetItems.map(i => i.problem),
      ...aiSikayetItems.map(i => i.problem),
    ];
    // Mevcut seçim bir AI önerisiyse temizle
    if (selectedSikayetObj?.kaynak === 'ai') {
      setSelectedSikayetObj(null);
      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
    }
    await fetchYeniSikayetOnerileri(selectedUrun, haricMetinler);
  }

  // ────────────────────────────────────────────────────────────────
  // Hasta Şikâyeti seçilince — 4. seviye ATC modunda problem + (varsa onaylı claim) eşleştir
  // ────────────────────────────────────────────────────────────────
  function handleClaimChange(secilenDeger) {
    setSelectedClaim(secilenDeger);

    if (selectedUrun?.atc_kodu_4) {
      const birlesikListe = [...aiSikayetItems, ...dbSikayetItems];
      const bulunan = birlesikListe.find(item => item.problem === secilenDeger) || null;
      setSelectedSikayetObj(bulunan);
      setSelectedProblem(bulunan?.problem || secilenDeger || '');
      setSelectedClaimText(bulunan?.claim || bulunan?.problem || secilenDeger || '');
      return;
    }

    setSelectedClaimText(secilenDeger);
    const seciliClaim = claims.find(c => c.claim === secilenDeger);
    if (seciliClaim && seciliClaim.sira !== undefined && seciliClaim.sira !== null) {
      const eslesenProblem = problems.find(p => Number(p.sira) === Number(seciliClaim.sira));
      setSelectedProblem(eslesenProblem?.problem || '');
    } else {
      setSelectedProblem('');
    }
  }

  // ────────────────────────────────────────────────────────────────
  // Rakip
  // ────────────────────────────────────────────────────────────────
  function handleRakipChange(value) {
    setSelectedRakip(value);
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
    farmasotikFormlar,
    selectedUrun,
    handleUrunSelect,

    // Kullanım & Pozoloji
    usageType,
    setUsageType,
    posologyOptions,
    posology,
    setPosology,

    // Claim & 4. Seviye ATC Hasta Şikâyeti Havuzu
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

    // CPR Metinleri
    cprTexts,
    setCprTexts,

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