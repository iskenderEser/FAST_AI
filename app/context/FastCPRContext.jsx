'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from '../components/ui/Toast';

const FastCPRContext = createContext(null);

export function FastCPRProvider({ children }) {
  const { currentUser } = useAuth();
  const { toast } = useToast();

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

  // ─── Claim & Problem Havuzu ─────────────────────────────────────
  const [claims, setClaims] = useState([]);
  const [problems, setProblems] = useState([]);
  const [claimPoolMeta, setClaimPoolMeta] = useState({
    approvedCount: 0,
    maxClaims: 15,
    canSuggestMore: false,
  });
  const [suggestingClaims, setSuggestingClaims] = useState(false);

  // ─── Seçili Claim & Problem ─────────────────────────────────────
  const [selectedClaim, setSelectedClaim]         = useState('');
  const [selectedClaimText, setSelectedClaimText] = useState('');
  const [selectedProblem, setSelectedProblem]     = useState('');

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

  async function handleUrunSelect(urunId) {
    if (!urunId) {
      setSelectedUrun(null);
      setUsageType('');
      setPosologyOptions([]);
      setPosology('');
      setClaims([]);
      setProblems([]);
      setClaimPoolMeta({ approvedCount: 0, maxClaims: 15, canSuggestMore: false });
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
      const detayRes  = await fetch(`/api/urun/detail?id=${urunId}`);
      const detayData = await detayRes.json();

      if (detayData.success) {
        const u = detayData.urun;
        setSelectedUrun(u);
        setUsageType(u.kullanim_sekli || '');
        setPosologyOptions(u.pozoloji  || []);
        setPosology(u.pozoloji?.[0]    || '');

        const contentRes  = await fetch(`/api/cpr/get-content?atc=${encodeURIComponent(u.atc_kodu || '')}&urun_id=${encodeURIComponent(u.id)}`);
        const contentData = await contentRes.json();
        if (contentData.success) {
          setClaims(contentData.claims   || []);
          setProblems(contentData.problems || []);
          setClaimPoolMeta({
            approvedCount: contentData.approvedCount ?? 0,
            maxClaims: contentData.maxClaims ?? 15,
            canSuggestMore: Boolean(contentData.canSuggestMore),
          });
        }
      }

      setSelectedClaim('');
      setSelectedClaimText('');
      setSelectedProblem('');
      setSelectedRakip('');
      setSelectedRakipEtken('');
      setSelectedRakipForm('');
      setCprTexts({ activist: '', reflector: '', theorist: '', pragmatist: '' });
      setFeedbackIds({ activist: null, reflector: null, theorist: null, pragmatist: null });
    } catch (err) {
      console.error('Ürün detayı yüklenemedi:', err);
    }
  }

  function handleClaimChange(claimText) {
    setSelectedClaim(claimText);
    setSelectedClaimText(claimText);

    const seciliClaim = claims.find(c => c.claim === claimText);
    if (seciliClaim?.problem) {
      setSelectedProblem(seciliClaim.problem);
    } else if (seciliClaim && seciliClaim.sira !== undefined && seciliClaim.sira !== null) {
      const eslesenProblem = problems.find(p => Number(p.sira) === Number(seciliClaim.sira));
      setSelectedProblem(eslesenProblem?.problem || '');
    } else {
      setSelectedProblem('');
    }
  }

  const handleSuggestMoreClaims = useCallback(async () => {
    if (!selectedUrun?.id || suggestingClaims) return;
    setSuggestingClaims(true);
    try {
      const res = await fetch('/api/cpr/suggest-claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urun_id: selectedUrun.id,
          existing_claims: claims.map(c => c.claim),
          rakip: selectedRakip,
          rakip_etken: selectedRakipEtken,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || 'Yeni şikâyet önerilemedi.');
      }

      setClaimPoolMeta({
        approvedCount: data.approvedCount ?? claimPoolMeta.approvedCount,
        maxClaims: data.maxClaims ?? 15,
        canSuggestMore: Boolean(data.canSuggestMore),
      });

      if (data.saturated) {
        toast.info(data.message || 'Bu ürün için şikâyet havuzu doygunluğa ulaştı.');
        return;
      }

      const newItems = Array.isArray(data.candidates) ? data.candidates : [];
      if (newItems.length === 0) {
        toast.warning('Farklı bir şikâyet önerisi üretilemedi.');
        return;
      }

      setClaims(prev => {
        const existingSet = new Set(prev.map(p => String(p.claim || '').toLocaleLowerCase('tr-TR').trim()));
        const filtered = newItems
          .filter(item => !existingSet.has(String(item.claim || '').toLocaleLowerCase('tr-TR').trim()))
          .map((item, idx) => ({
            sira: prev.length + idx + 1,
            claim: item.claim,
            problem: item.problem,
            endikasyon: item.endikasyon || '',
            isCandidate: true,
          }));
        return [...filtered, ...prev];
      });

      // İlk üretilen yeni öneriyi seçili hale getir ki kullanıcı tek adımda görsün
      const firstNew = newItems[0];
      if (firstNew?.claim) {
        setSelectedClaim(firstNew.claim);
        setSelectedClaimText(firstNew.claim);
        setSelectedProblem(firstNew.problem || '');
      }
      toast.success(`${newItems.length} yeni hasta şikâyeti önerisi listeye eklendi.`);
    } catch (err) {
      console.error('Yeni şikâyet önerme hatası:', err);
      toast.error(err?.message || 'Yeni hasta şikâyeti üretilemedi.');
    } finally {
      setSuggestingClaims(false);
    }
  }, [selectedUrun?.id, suggestingClaims, claims, selectedRakip, selectedRakipEtken, claimPoolMeta.approvedCount, toast]);

  // CPR üretildiğinde seçili aday şikâyeti onaylı duruma geçir ve sayacı güncelle
  const markSelectedClaimApproved = useCallback((claimText) => {
    if (!claimText) return;
    setClaims(prev => {
      let promoted = false;
      const updated = prev.map(item => {
        if (item.claim === claimText && item.isCandidate) {
          promoted = true;
          return { ...item, isCandidate: false };
        }
        return item;
      });
      if (promoted) {
        setClaimPoolMeta(meta => {
          const nextCount = Math.min(meta.maxClaims || 15, (meta.approvedCount || 0) + 1);
          return {
            ...meta,
            approvedCount: nextCount,
            canSuggestMore: nextCount < (meta.maxClaims || 15),
          };
        });
      }
      return updated;
    });
  }, []);

  function handleRakipChange(value) {
    setSelectedRakip(value);
  }

  function handleLearningStyleToggle(styleId) {
    setLearningStyles(prev =>
      prev.includes(styleId)
        ? prev.filter(s => s !== styleId)
        : [...prev, styleId]
    );
  }

  function handleToggleAll(allStyles) {
    if (learningStyles.length === allStyles.length) {
      setLearningStyles([]);
    } else {
      setLearningStyles(allStyles.map(s => s.id));
    }
  }

  function handleLSAStyleCalculated(stilAdi, styleToId) {
    const styleId = styleToId[stilAdi];
    if (!styleId) return;
    setLearningStyles([styleId]);
  }

  const value = {
    urunler,
    farmasotikFormlar,
    selectedUrun,
    handleUrunSelect,

    usageType,
    setUsageType,
    posologyOptions,
    posology,
    setPosology,

    claims,
    selectedClaim,
    selectedClaimText,
    handleClaimChange,
    claimPoolMeta,
    suggestingClaims,
    handleSuggestMoreClaims,
    markSelectedClaimApproved,

    problems,
    selectedProblem,

    selectedRakip,
    handleRakipChange,
    selectedRakipEtken,
    setSelectedRakipEtken,
    selectedRakipForm,
    setSelectedRakipForm,

    learningStyles,
    handleLearningStyleToggle,
    handleToggleAll,
    handleLSAStyleCalculated,

    cprTexts,
    setCprTexts,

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
