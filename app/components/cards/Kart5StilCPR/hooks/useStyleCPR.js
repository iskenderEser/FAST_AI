'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { useFastCPR } from '../../../../context/FastCPRContext';
import { useToast } from '../../../ui/Toast';
import { buildDocDefinition, sanitizeFilename, downloadPDF } from '../../../../utils/pdfUtils';
import { STYLES, STYLE_LABELS } from '../constants';

const EMPTY_FEEDBACK_MAP = {
  activist: null,
  reflector: null,
  theorist: null,
  pragmatist: null,
};

const createIdleAudioState = () => ({
  activist: { status: 'idle', voice: null },
  reflector: { status: 'idle', voice: null },
  theorist: { status: 'idle', voice: null },
  pragmatist: { status: 'idle', voice: null },
});

export function useStyleCPR() {
  const { currentUser } = useAuth();
  const { toast } = useToast();
  const {
    learningStyles,
    selectedUrun,
    selectedClaimText,
    selectedProblem,
    usageType,
    posology,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    cprTexts,
    setCprTexts,
    feedbackIds,
    setFeedbackIds,
    markSelectedClaimApproved,
  } = useFastCPR();

  const [loading, setLoading] = useState({ activist: false, reflector: false, theorist: false, pragmatist: false });
  const [btnState, setBtnState] = useState({ activist: 'idle', reflector: 'idle', theorist: 'idle', pragmatist: 'idle' });
  const [audioState, setAudioState] = useState(createIdleAudioState);
  const [savingStyle, setSavingStyle] = useState(null);
  const [modal, setModal] = useState({ open: false, styleId: null, targetIds: [] });
  const [seciliNedenler, setSeciliNedenler] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

  const cprUretildi = useRef(false);
  const manuelDuzenlendi = useRef({});
  const textareaRefs = useRef({});
  const unarchivedRef = useRef({ ...EMPTY_FEEDBACK_MAP });
  const activeAudioRef = useRef({ audio: null, styleId: null, voice: null });
  const audioCacheRef = useRef({});
  const audioReqIdRef = useRef(0);

  const stopActiveAudio = useCallback(() => {
    audioReqIdRef.current += 1;
    const current = activeAudioRef.current;
    if (current.audio) {
      current.audio.onended = null;
      current.audio.onerror = null;
      current.audio.pause();
      current.audio.currentTime = 0;
    }
    setAudioState(createIdleAudioState());
    activeAudioRef.current = { audio: null, styleId: null, voice: null };
  }, []);

  useEffect(() => {
    return () => {
      if (activeAudioRef.current.audio) {
        activeAudioRef.current.audio.onended = null;
        activeAudioRef.current.audio.onerror = null;
        activeAudioRef.current.audio.pause();
      }
      Object.values(audioCacheRef.current).forEach(entry => {
        if (entry?.url) URL.revokeObjectURL(entry.url);
      });
      audioCacheRef.current = {};
    };
  }, []);

  const kartAcik = selectedUrun && selectedClaimText && learningStyles.length > 0;
  const visibleStyles = learningStyles.length > 0
    ? STYLES.filter(s => learningStyles.includes(s.id))
    : [];

  const acFeedbackModali = useCallback((targetIds, styleId = null) => {
    const gecerliIdler = Array.from(new Set((targetIds || []).filter(Boolean)));
    if (gecerliIdler.length === 0) return;
    setSeciliNedenler([]);
    setModal({ open: true, styleId, targetIds: gecerliIdler });
  }, []);

  const tumArsivlenmemisleriTetikle = useCallback(() => {
    const bekleyenler = Object.values(unarchivedRef.current).filter(Boolean);
    if (bekleyenler.length === 0) return;
    unarchivedRef.current = { ...EMPTY_FEEDBACK_MAP };
    setFeedbackIds({ ...EMPTY_FEEDBACK_MAP });
    acFeedbackModali(bekleyenler, null);
  }, [acFeedbackModali, setFeedbackIds]);

  const prevUrun = useRef(selectedUrun?.id);
  useEffect(() => {
    if (prevUrun.current && prevUrun.current !== selectedUrun?.id) {
      stopActiveAudio();
      tumArsivlenmemisleriTetikle();
    }
    prevUrun.current = selectedUrun?.id;
  }, [selectedUrun?.id, stopActiveAudio, tumArsivlenmemisleriTetikle]);

  const prevClaim = useRef(selectedClaimText);
  useEffect(() => {
    if (prevClaim.current && prevClaim.current !== selectedClaimText) {
      stopActiveAudio();
      tumArsivlenmemisleriTetikle();
    }
    prevClaim.current = selectedClaimText;
  }, [selectedClaimText, stopActiveAudio, tumArsivlenmemisleriTetikle]);

  const prevStylesRef = useRef(learningStyles);
  useEffect(() => {
    const onceki = prevStylesRef.current || [];
    const cikarilanStiller = onceki.filter(s => !learningStyles.includes(s));
    if (cikarilanStiller.length > 0) {
      const cikarilanFeedbackIdler = cikarilanStiller
        .map(s => unarchivedRef.current[s])
        .filter(Boolean);
      if (cikarilanFeedbackIdler.length > 0) {
        cikarilanStiller.forEach(s => {
          unarchivedRef.current[s] = null;
        });
        setFeedbackIds(prev => {
          const next = { ...prev };
          cikarilanStiller.forEach(s => { next[s] = null; });
          return next;
        });
        acFeedbackModali(cikarilanFeedbackIdler, null);
      }
    }
    prevStylesRef.current = learningStyles;
  }, [learningStyles, acFeedbackModali, setFeedbackIds]);

  const prevRakip = useRef(selectedRakip);
  useEffect(() => {
    if (prevRakip.current && prevRakip.current !== selectedRakip) {
      tumArsivlenmemisleriTetikle();
    }
    prevRakip.current = selectedRakip;
  }, [selectedRakip, tumArsivlenmemisleriTetikle]);

  const handleConvert = useCallback(async (styleId) => {
    if (!kartAcik) {
      toast.warning('Önce ürün, hasta şikayeti ve öğrenme stili seçmelisiniz.');
      return;
    }

    if (activeAudioRef.current.styleId === styleId) {
      stopActiveAudio();
    }

    // Yalnızca aynı stilde daha önce üretilmiş ve arşivlenmemiş bir CPR üzerine yeniden üretim yapılıyorsa sor
    const oncekiArsivlenmemisId =
      cprTexts[styleId] && cprTexts[styleId].trim() !== ''
        ? (unarchivedRef.current[styleId] || feedbackIds?.[styleId] || null)
        : null;

    if (oncekiArsivlenmemisId) {
      unarchivedRef.current[styleId] = null;
      acFeedbackModali([oncekiArsivlenmemisId], styleId);
    }

    setLoading(prev => ({ ...prev, [styleId]: true }));
    setBtnState(prev => ({ ...prev, [styleId]: 'loading' }));
    try {
      const response = await fetch('/api/cpr/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: currentUser?.kullanici_id,
          firma_id: currentUser?.firma_id,
          urun_id: selectedUrun?.id,
          stil: styleId,
          urun: selectedUrun.urun_adi,
          etken_madde: selectedUrun.etken_madde || '',
          endikasyonlar: selectedUrun.endikasyonlar || [],
          ozellikler: selectedUrun.ozellikler,
          claim: selectedClaimText,
          problem: selectedProblem || selectedClaimText,
          kullanim_sekli: usageType,
          pozoloji: posology,
          rakip: selectedRakip,
          rakip_etken: selectedRakipEtken,
          rakip_form: selectedRakipForm,
        })
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);
      const yeniFeedbackId = data.feedback_id ?? null;
      setCprTexts(prev => ({ ...prev, [styleId]: data.cpr }));
      markSelectedClaimApproved?.(selectedClaimText);
      unarchivedRef.current[styleId] = yeniFeedbackId;
      setFeedbackIds(prev => ({ ...prev, [styleId]: yeniFeedbackId }));
      cprUretildi.current = true;
      manuelDuzenlendi.current[styleId] = false;
      setBtnState(prev => ({ ...prev, [styleId]: 'success' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 2000);
    } catch (err) {
      console.error('Dönüşüm hatası:', err);
      toast.error('CPR üretilirken bir hata oluştu.');
      setBtnState(prev => ({ ...prev, [styleId]: 'error' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 3000);
    } finally {
      setLoading(prev => ({ ...prev, [styleId]: false }));
    }
  }, [
    kartAcik,
    cprTexts,
    feedbackIds,
    currentUser,
    selectedUrun,
    selectedClaimText,
    selectedProblem,
    usageType,
    posology,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    setCprTexts,
    setFeedbackIds,
    markSelectedClaimApproved,
    acFeedbackModali,
    toast,
  ]);

  const handleSaveAndDownload = useCallback(async () => {
    if (!selectedUrun) {
      toast.warning('Önce bir ürün seçiniz.');
      return;
    }
    const aktifStiller = learningStyles.filter(id => cprTexts[id] && cprTexts[id].trim() !== '');
    if (aktifStiller.length === 0) {
      toast.warning('En az bir CPR üretilmelidir.');
      return;
    }

    const stilCprlar = aktifStiller.map(id => ({
      stil: STYLE_LABELS[id] || id,
      cpr: cprTexts[id],
    }));

    const arsivlenecekFeedbackIdler = Array.from(
      new Set(
        aktifStiller
          .map(id => unarchivedRef.current[id] || feedbackIds?.[id])
          .filter(Boolean)
      )
    );

    const pdfData = {
      tarih: new Date().toLocaleString('tr-TR'),
      urun: selectedUrun?.urun_adi || '',
      tedavi_alani: selectedUrun?.atc_kodu || '',
      kullanim_sekli: usageType || '',
      pozoloji: posology || '',
      claim: selectedClaimText || '',
      ogrenme_stili: aktifStiller.map(id => STYLE_LABELS[id] || id).join(', '),
      stil_cprlar: stilCprlar,
    };

    const docDef = buildDocDefinition(pdfData);
    const fileName = sanitizeFilename(`FAST_CPR_${pdfData.urun || 'Rapor'}.pdf`);
    await downloadPDF(docDef, fileName);

    if (!currentUser?.kullanici_id) return;
    setSavingStyle(true);
    try {
      const res = await fetch('/api/pdf/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: currentUser.kullanici_id,
          feedback_ids: arsivlenecekFeedbackIdler,
          feedback_id: arsivlenecekFeedbackIdler[0] ?? null,
          ...pdfData,
        })
      });
      const result = await res.json();
      if (result.success) {
        aktifStiller.forEach(id => {
          unarchivedRef.current[id] = null;
        });
        setFeedbackIds(prev => {
          const next = { ...prev };
          aktifStiller.forEach(id => { next[id] = null; });
          return next;
        });
        toast.success('PDF indirildi ve arşive eklendi.');
        cprUretildi.current = false;
        manuelDuzenlendi.current = {};
      }
    } catch (err) {
      console.error('PDF kaydedilemedi:', err);
      toast.error('PDF arşive kaydedilemedi.');
    } finally {
      setSavingStyle(null);
    }
  }, [selectedUrun, learningStyles, cprTexts, usageType, posology, selectedClaimText, currentUser, feedbackIds, setFeedbackIds, toast]);

  const toggleNeden = useCallback((key) => {
    setSeciliNedenler(prev => {
      if (prev.includes(key)) return prev.filter(k => k !== key);
      if (prev.length >= 3) return prev;
      return [...prev, key];
    });
  }, []);

  const handleModalGonder = useCallback(async () => {
    const hedefIdler = modal.targetIds || [];
    if (seciliNedenler.length === 0 || hedefIdler.length === 0) return;
    setModalLoading(true);
    try {
      await fetch('/api/cpr/feedback-update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          feedback_ids: hedefIdler,
          feedback_id: hedefIdler[0],
          nedenler: seciliNedenler,
        })
      });
    } catch (err) {
      console.error('Feedback güncelleme hatası:', err);
    } finally {
      setModalLoading(false);
      setModal({ open: false, styleId: null, targetIds: [] });
      setSeciliNedenler([]);
    }
  }, [seciliNedenler, modal.targetIds]);

  const handleToggleAudio = useCallback(async (styleId, voiceKey = 'efe') => {
    const voice = voiceKey === 'ela' ? 'ela' : 'efe';
    const text = (cprTexts[styleId] || '').trim();
    if (!text) return;

    if (
      activeAudioRef.current.styleId === styleId &&
      activeAudioRef.current.voice === voice &&
      audioState[styleId]?.status === 'playing'
    ) {
      stopActiveAudio();
      return;
    }

    stopActiveAudio();
    const reqId = audioReqIdRef.current;
    const cacheKey = `${styleId}:${voice}`;

    const playFromUrl = async (objectUrl) => {
      const audio = new Audio(objectUrl);
      activeAudioRef.current = { audio, styleId, voice };
      audio.onended = () => {
        if (activeAudioRef.current.audio === audio) {
          activeAudioRef.current = { audio: null, styleId: null, voice: null };
          setAudioState(prev => ({ ...prev, [styleId]: { status: 'idle', voice: null } }));
        }
      };
      audio.onerror = () => {
        if (activeAudioRef.current.audio === audio) {
          activeAudioRef.current = { audio: null, styleId: null, voice: null };
          setAudioState(prev => ({ ...prev, [styleId]: { status: 'idle', voice: null } }));
          toast.error('Ses oynatılamadı.');
        }
      };
      setAudioState(prev => ({ ...prev, [styleId]: { status: 'playing', voice } }));
      await audio.play();
    };

    const cached = audioCacheRef.current[cacheKey];
    if (cached && cached.text === text && cached.url) {
      try {
        await playFromUrl(cached.url);
        return;
      } catch {
        URL.revokeObjectURL(cached.url);
        delete audioCacheRef.current[cacheKey];
      }
    }

    setAudioState(prev => ({ ...prev, [styleId]: { status: 'loading', voice } }));
    try {
      const res = await fetch('/api/cpr/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, voice }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || 'Ses üretilemedi.');
      }

      const blob = await res.blob();
      if (reqId !== audioReqIdRef.current) return;

      const prevCached = audioCacheRef.current[cacheKey];
      if (prevCached?.url) {
        URL.revokeObjectURL(prevCached.url);
      }
      const objectUrl = URL.createObjectURL(blob);
      audioCacheRef.current[cacheKey] = { text, url: objectUrl };

      await playFromUrl(objectUrl);
    } catch (err) {
      console.error('CPR seslendirme hatası:', err);
      if (reqId === audioReqIdRef.current) {
        setAudioState(prev => ({ ...prev, [styleId]: { status: 'idle', voice: null } }));
      }
      toast.error(err?.message || 'CPR seslendirilirken bir hata oluştu.');
    }
  }, [cprTexts, audioState, stopActiveAudio, toast]);

  const closeModal = useCallback(() => {
    setModal({ open: false, styleId: null, targetIds: [] });
    setSeciliNedenler([]);
  }, []);

  return {
    loading,
    btnState,
    audioState,
    savingStyle,
    modal,
    seciliNedenler,
    modalLoading,
    cprTexts,
    kartAcik,
    visibleStyles,
    textareaRefs,
    cprUretildi,
    manuelDuzenlendi,
    setCprTexts,
    handleConvert,
    handleToggleAudio,
    handleSaveAndDownload,
    toggleNeden,
    handleModalGonder,
    closeModal,
  };
}
