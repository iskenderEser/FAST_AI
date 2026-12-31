'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuth } from '../../../../context/AuthContext';
import { useFastCPR } from '../../../../context/FastCPRContext';
import { useToast } from '../../../ui/Toast';
import { buildDocDefinition, sanitizeFilename, downloadPDF, openPDF } from '../../../../utils/pdfUtils';
import { STYLES, STYLE_LABELS } from '../constants';
import { olusturPopulasyonNorm, olusturBaglamAnahtari, bulEngelleyiciProfilUyarisi } from '@/lib/hastaProfili';

const MAX_ALT_LITERATUR = 2;
// iOS Safari asenkron fetch sonrası ses çalmayı engellemesin diye dokunuş anında HTMLAudioElement kilidini açan 1-örneklik sessiz WAV
const SILENT_WAV_DATA_URI = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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
    selectedEndikasyon,
    selectedSikayetObj,
    setSelectedSikayetObj,
    setDbSikayetItems,
    setAiSikayetItems,
    selectedClaimText,
    selectedProblem,
    usageType,
    posology,
    setPosology,
    hastaProfili,
    hastaProfiliEtiketi,
    profilGecisiRef,
    profilBellekRef,
    aktifProfilAnahtarRef,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    cprTexts,
    setCprTexts,
    cprMetaByStyle,
    setCprMetaByStyle,
    altLitByStyle,
    setAltLitByStyle,
    feedbackIds,
    setFeedbackIds,
  } = useFastCPR();

  const [loading, setLoading] = useState({ activist: false, reflector: false, theorist: false, pragmatist: false });
  const [btnState, setBtnState] = useState({ activist: 'idle', reflector: 'idle', theorist: 'idle', pragmatist: 'idle' });
  const [audioState, setAudioState] = useState(createIdleAudioState);
  const [savingStyle, setSavingStyle] = useState(null);
  const [modal, setModal] = useState({ open: false, styleId: null, targetIds: [] });
  const [hazirPdfModal, setHazirPdfModal] = useState({ open: false, styleId: null, pdfRecord: null });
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

  const tanitimEngelli = Boolean(
    selectedUrun && bulEngelleyiciProfilUyarisi(selectedUrun.populasyon_uyarilari, hastaProfili)
  );
  const kartAcik = !tanitimEngelli && selectedUrun && selectedClaimText && learningStyles.length > 0;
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
    if (prevClaim.current !== selectedClaimText) {
      if (profilGecisiRef?.current) {
        profilGecisiRef.current = false;
        stopActiveAudio();
        unarchivedRef.current = {
          activist: feedbackIds?.activist || null,
          reflector: feedbackIds?.reflector || null,
          theorist: feedbackIds?.theorist || null,
          pragmatist: feedbackIds?.pragmatist || null,
        };
      } else if (prevClaim.current) {
        stopActiveAudio();
        tumArsivlenmemisleriTetikle();
      }
    }
    prevClaim.current = selectedClaimText;
  }, [selectedClaimText, feedbackIds, profilGecisiRef, stopActiveAudio, tumArsivlenmemisleriTetikle]);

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
  const aktifRakipRef = useRef('');
  useEffect(() => {
    aktifRakipRef.current = [selectedRakip, selectedRakipEtken, selectedRakipForm]
      .map(s => String(s || '').trim())
      .join('|');
  }, [selectedRakip, selectedRakipEtken, selectedRakipForm]);

  useEffect(() => {
    if (prevRakip.current && prevRakip.current !== selectedRakip) {
      tumArsivlenmemisleriTetikle();
    }
    prevRakip.current = selectedRakip;
  }, [selectedRakip, tumArsivlenmemisleriTetikle]);

  const runConvertGeneration = useCallback(async (styleId, secenekler = {}) => {
    if (activeAudioRef.current.styleId === styleId) {
      stopActiveAudio();
    }

    const seciliKanitGirdisi = secenekler?.seciliKanit || null;
    const calismaYenidenYazim = Boolean(seciliKanitGirdisi && Array.isArray(seciliKanitGirdisi.kanitlar) && seciliKanitGirdisi.kanitlar.length > 0);
    const hedefYazilanIndex = typeof secenekler?.targetIndex === 'number' ? secenekler.targetIndex : 0;

    const istekProfilAnahtari = selectedUrun?.id
      ? olusturBaglamAnahtari(selectedUrun.id, hastaProfili, selectedEndikasyon)
      : '';
    const istekRakipAnahtari = [selectedRakip, selectedRakipEtken, selectedRakipForm]
      .map(s => String(s || '').trim())
      .join('|');

    // Yalnızca normal yeniden üretimde geri bildirim modalı sor
    const oncekiArsivlenmemisId =
      !calismaYenidenYazim && cprTexts[styleId] && cprTexts[styleId].trim() !== ''
        ? (unarchivedRef.current[styleId] || feedbackIds?.[styleId] || null)
        : null;

    if (oncekiArsivlenmemisId) {
      unarchivedRef.current[styleId] = null;
      acFeedbackModali([oncekiArsivlenmemisId], styleId);
    }

    setLoading(prev => ({ ...prev, [styleId]: true }));
    setBtnState(prev => ({ ...prev, [styleId]: 'loading' }));
    try {
      const isAtc4 = Boolean(selectedUrun?.atc_kodu_4);
      const hastaSikayeti = isAtc4
        ? (selectedSikayetObj?.problem || selectedProblem || selectedClaimText)
        : selectedClaimText;
      const mevcutAtcClaim = isAtc4 ? (selectedSikayetObj?.claim || '') : '';

      const response = await fetch('/fast/api/cpr/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: currentUser?.kullanici_id,
          firma_id: currentUser?.firma_id || selectedUrun?.firma_id,
          urun_id: selectedUrun?.id,
          stil: styleId,
          urun: selectedUrun.urun_adi,
          ozellikler: selectedUrun.ozellikler,
          claim: selectedClaimText,
          problem: selectedProblem || selectedClaimText,
          hasta_sikayeti: hastaSikayeti,
          atc_claim: mevcutAtcClaim,
          kullanim_sekli: usageType,
          endikasyon: selectedSikayetObj?.endikasyon || selectedEndikasyon || '',
          rakip: selectedRakip,
          rakip_etken: selectedRakipEtken,
          rakip_form: selectedRakipForm,
          hasta_profili: hastaProfili,
          ...(calismaYenidenYazim
            ? {
                secili_kanit: {
                  kanit_duzeyi: seciliKanitGirdisi.kanitDuzeyi,
                  kanitlar: seciliKanitGirdisi.kanitlar,
                },
              }
            : {}),
        })
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error);
      const yeniFeedbackId = data.feedback_id ?? null;

      const gelenKanitlar = Array.isArray(data.pubmed_kanitlari) ? data.pubmed_kanitlari : [];
      const gelenDuzey = data.pubmed_kanit_duzeyi || 'yok';
      const yeniMeta = {
        hasta_sikayeti: data.hasta_sikayeti || hastaSikayeti,
        endikasyon: data.endikasyon || '',
        atc_claim: data.atc_claim || mevcutAtcClaim,
        parts: data.parts || null,
        pubmed_kanit_duzeyi: gelenDuzey,
        pubmed_kanitlari: gelenKanitlar,
        hasta_profili: data.hasta_profili_etiket || hastaProfiliEtiketi || '',
        populasyon_norm: olusturPopulasyonNorm(hastaProfili),
        rakip_urun: selectedRakip || '',
        rakip_etken: selectedRakipEtken || '',
        rakip_form: selectedRakipForm || '',
      };
      const yeniAltLit = calismaYenidenYazim
        ? {
            ...(altLitByStyle[styleId] || {
              loading: false,
              history: [{ kanitDuzeyi: gelenDuzey, kanitlar: gelenKanitlar }],
              activeIndex: hedefYazilanIndex,
              requestsUsed: 0,
              exhausted: false,
              message: '',
            }),
            loading: false,
            writtenIndex: hedefYazilanIndex,
          }
        : {
            loading: false,
            history: gelenKanitlar.length > 0
              ? [{ kanitDuzeyi: gelenDuzey, kanitlar: gelenKanitlar }]
              : [],
            activeIndex: 0,
            writtenIndex: 0,
            requestsUsed: 0,
            exhausted: false,
            message: '',
          };

      const profilAyni =
        !istekProfilAnahtari ||
        !aktifProfilAnahtarRef?.current ||
        aktifProfilAnahtarRef.current === istekProfilAnahtari;
      const rakipAyni = aktifRakipRef.current === istekRakipAnahtari;

      // İstek sürerken profil değiştiyse yanıtı yalnızca istendiği profilin belleğine yaz
      if (!profilAyni) {
        if (rakipAyni && profilBellekRef?.current && istekProfilAnahtari) {
          const kayit = profilBellekRef.current.get(istekProfilAnahtari);
          if (kayit) {
            profilBellekRef.current.set(istekProfilAnahtari, {
              ...kayit,
              posology: data.pozoloji || kayit.posology,
              cprTexts: { ...(kayit.cprTexts || {}), [styleId]: data.cpr },
              cprMetaByStyle: { ...(kayit.cprMetaByStyle || {}), [styleId]: yeniMeta },
              altLitByStyle: { ...(kayit.altLitByStyle || {}), [styleId]: yeniAltLit },
              feedbackIds: { ...(kayit.feedbackIds || {}), [styleId]: yeniFeedbackId },
            });
          }
        }
        return;
      }

      // Rakip değiştiyse eski rakibin yanıtını ekrana yazma
      if (!rakipAyni) return;

      // Aynı hasta şikâyeti için başka bir stil daha üretilirse aynı atc_claim bellekten yeniden kullanılsın (DB'ye henüz yazılmaz)
      if (isAtc4 && data.atc_claim) {
        setSelectedSikayetObj(prev =>
          prev && prev.problem === hastaSikayeti
            ? { ...prev, claim: data.atc_claim, endikasyon: data.endikasyon || prev.endikasyon || '' }
            : prev
        );
      }

      if (data.pozoloji) setPosology(data.pozoloji);
      setCprTexts(prev => ({ ...prev, [styleId]: data.cpr }));
      setCprMetaByStyle(prev => ({ ...prev, [styleId]: yeniMeta }));
      setAltLitByStyle(prev => ({ ...prev, [styleId]: yeniAltLit }));
      unarchivedRef.current[styleId] = yeniFeedbackId;
      setFeedbackIds(prev => ({ ...prev, [styleId]: yeniFeedbackId }));
      cprUretildi.current = true;
      manuelDuzenlendi.current[styleId] = false;
      setBtnState(prev => ({ ...prev, [styleId]: 'success' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 2000);
    } catch (err) {
      console.error('Dönüşüm hatası:', err);
      toast.error(err?.message || 'CPR üretilirken bir hata oluştu.');
      setBtnState(prev => ({ ...prev, [styleId]: 'error' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 3000);
    } finally {
      setLoading(prev => ({ ...prev, [styleId]: false }));
    }
  }, [
    cprTexts,
    feedbackIds,
    currentUser,
    selectedUrun,
    selectedEndikasyon,
    selectedSikayetObj,
    setSelectedSikayetObj,
    selectedClaimText,
    selectedProblem,
    usageType,
    setPosology,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    hastaProfili,
    hastaProfiliEtiketi,
    profilBellekRef,
    aktifProfilAnahtarRef,
    altLitByStyle,
    setCprTexts,
    setCprMetaByStyle,
    setAltLitByStyle,
    setFeedbackIds,
    acFeedbackModali,
    stopActiveAudio,
    toast,
  ]);

  const handleConvert = useCallback(async (styleId) => {
    if (!kartAcik) {
      toast.warning('Önce ürün, hasta şikayeti ve öğrenme stili seçmelisiniz.');
      return;
    }

    const aktifSikayet = selectedProblem || selectedClaimText;
    if (selectedUrun?.id && aktifSikayet) {
      try {
        const checkRes = await fetch('/fast/api/pdf/check-match', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            urun_id: selectedUrun.id,
            hasta_sikayeti: aktifSikayet,
            stil_kodu: styleId,
            rakip_urun: selectedRakip,
            rakip_etken: selectedRakipEtken,
            hasta_profili: hastaProfiliEtiketi,
          }),
        });
        const checkData = await checkRes.json();
        if (checkData?.success && checkData?.found && checkData?.pdfRecord) {
          setHazirPdfModal({
            open: true,
            styleId,
            pdfRecord: checkData.pdfRecord,
          });
          return;
        }
      } catch (err) {
        console.error('Hazır PDF kontrolü yapılamadı:', err);
      }
    }

    await runConvertGeneration(styleId);
  }, [
    kartAcik,
    selectedUrun,
    selectedProblem,
    selectedClaimText,
    selectedRakip,
    selectedRakipEtken,
    hastaProfiliEtiketi,
    runConvertGeneration,
    toast,
  ]);

  const handleHazirPdfEvet = useCallback(async () => {
    const { styleId, pdfRecord } = hazirPdfModal;
    setHazirPdfModal({ open: false, styleId: null, pdfRecord: null });
    if (!pdfRecord) return;

    const stilEtiket = (STYLE_LABELS[styleId] || styleId || '').toLocaleLowerCase('tr-TR');
    const eslesenCprItem = Array.isArray(pdfRecord.stil_cprlar)
      ? pdfRecord.stil_cprlar.find(item => {
          const s = String(item?.stil_kodu || item?.stil || '').toLocaleLowerCase('tr-TR');
          return s === String(styleId || '').toLocaleLowerCase('tr-TR') || s === stilEtiket;
        }) || pdfRecord.stil_cprlar[0]
      : null;

    if (styleId && eslesenCprItem?.cpr) {
      const kayitKanitlar = Array.isArray(pdfRecord.pubmed_kanitlari) ? pdfRecord.pubmed_kanitlari : [];
      const kayitDuzey = pdfRecord.pubmed_kanit_duzeyi || (kayitKanitlar.length > 0 ? 'urun_klinik' : 'yok');
      const kayitEndikasyon =
        pdfRecord.endikasyon ||
        selectedSikayetObj?.endikasyon ||
        selectedEndikasyon ||
        (selectedUrun?.endikasyonlar?.length === 1 ? selectedUrun.endikasyonlar[0].endikasyon : '');
      setCprTexts(prev => ({ ...prev, [styleId]: eslesenCprItem.cpr }));
      setCprMetaByStyle(prev => ({
        ...prev,
        [styleId]: {
          hasta_sikayeti: pdfRecord.hasta_sikayeti || pdfRecord.claim || '',
          endikasyon: kayitEndikasyon,
          atc_claim: pdfRecord.atc_claim || '',
          parts: pdfRecord.parts || null,
          pubmed_kanit_duzeyi: kayitDuzey,
          pubmed_kanitlari: kayitKanitlar,
          hasta_profili: pdfRecord.hasta_profili || '',
          populasyon_norm: olusturPopulasyonNorm(hastaProfili),
          rakip_urun: pdfRecord.rakip_urun || '',
          rakip_etken: pdfRecord.rakip_etken || '',
          rakip_form: pdfRecord.rakip_form || '',
        },
      }));
      setAltLitByStyle(prev => ({
        ...prev,
        [styleId]: {
          loading: false,
          history: kayitKanitlar.length > 0
            ? [{ kanitDuzeyi: kayitDuzey, kanitlar: kayitKanitlar }]
            : [],
          activeIndex: 0,
          writtenIndex: 0,
          requestsUsed: 0,
          exhausted: false,
          message: '',
        },
      }));
      unarchivedRef.current[styleId] = null;
      setFeedbackIds(prev => ({ ...prev, [styleId]: null }));
    }

    const docDef = buildDocDefinition({
      ...pdfRecord,
      tarih: pdfRecord.created_at
        ? new Date(pdfRecord.created_at).toLocaleString('tr-TR')
        : new Date().toLocaleString('tr-TR'),
    });
    const fileName = sanitizeFilename(`FAST_CPR_${pdfRecord.urun || 'Rapor'}.pdf`);
    await openPDF(docDef, fileName);
  }, [
    hazirPdfModal,
    selectedEndikasyon,
    selectedSikayetObj,
    selectedUrun,
    hastaProfili,
    setCprTexts,
    setCprMetaByStyle,
    setAltLitByStyle,
    setFeedbackIds,
  ]);

  const handleHazirPdfHayir = useCallback(async () => {
    const { styleId } = hazirPdfModal;
    setHazirPdfModal({ open: false, styleId: null, pdfRecord: null });
    if (styleId) {
      await runConvertGeneration(styleId);
    }
  }, [hazirPdfModal, runConvertGeneration]);

  const handleSaveAndDownload = useCallback(async (targetStyleId) => {
    if (!selectedUrun) {
      toast.warning('Önce bir ürün seçiniz.');
      return;
    }

    const aktifStiller = targetStyleId && cprTexts[targetStyleId]?.trim()
      ? [targetStyleId]
      : learningStyles.filter(id => cprTexts[id] && cprTexts[id].trim() !== '');

    if (aktifStiller.length === 0) {
      toast.warning('En az bir CPR üretilmelidir.');
      return;
    }

    const birincilStil = aktifStiller[0];
    const stilMeta = cprMetaByStyle[birincilStil] || null;
    const hastaSikayeti =
      stilMeta?.hasta_sikayeti ||
      selectedSikayetObj?.problem ||
      selectedProblem ||
      selectedClaimText ||
      '';
    const atcClaimMetni =
      stilMeta?.atc_claim ||
      selectedSikayetObj?.claim ||
      '';

    const stilCprlar = aktifStiller.map(id => ({
      stil_kodu: id,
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
      tedavi_alani: selectedUrun?.atc_kodu_4 || selectedUrun?.atc_kodu || '',
      atc_kodu_4: selectedUrun?.atc_kodu_4 || '',
      kullanim_sekli: usageType || '',
      pozoloji: posology || '',
      claim: hastaSikayeti,
      hasta_sikayeti: hastaSikayeti,
      rakip_urun: stilMeta?.rakip_urun ?? selectedRakip ?? '',
      rakip_etken: stilMeta?.rakip_etken ?? selectedRakipEtken ?? '',
      rakip_form: stilMeta?.rakip_form ?? selectedRakipForm ?? '',
      ogrenme_stili: aktifStiller.map(id => STYLE_LABELS[id] || id).join(', '),
      stil_cprlar: stilCprlar,
      pubmed_kanitlari: Array.isArray(stilMeta?.pubmed_kanitlari) ? stilMeta.pubmed_kanitlari : [],
      hasta_profili: stilMeta?.hasta_profili || hastaProfiliEtiketi || '',
    };

    if (!currentUser?.kullanici_id) return;
    setSavingStyle(birincilStil);
    try {
      const res = await fetch('/fast/api/pdf/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: currentUser.kullanici_id,
          firma_id: currentUser.firma_id || selectedUrun?.firma_id,
          urun_id: selectedUrun.id,
          atc_kodu_4: selectedUrun.atc_kodu_4 || '',
          hasta_sikayeti: hastaSikayeti,
          endikasyon: stilMeta?.endikasyon || selectedSikayetObj?.endikasyon || selectedEndikasyon || '',
          atc_claim: atcClaimMetni,
          stil_kodu: birincilStil,
          rakip_urun: selectedRakip || '',
          rakip_etken: selectedRakipEtken || '',
          rakip_form: selectedRakipForm || '',
          parts: stilMeta?.parts || null,
          populasyon_norm: stilMeta?.populasyon_norm || olusturPopulasyonNorm(hastaProfili),
          feedback_ids: arsivlenecekFeedbackIdler,
          feedback_id: arsivlenecekFeedbackIdler[0] ?? null,
          ...pdfData,
        })
      });
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error || 'PDF kaydedilemedi');
      }

      // Onaylanan hasta şikâyetini yerel havuz durumuna da anında yansıt (yenilemeye gerek kalmadan DB listesinde görünsün)
      if (result.havuz_kaydi) {
        const hk = result.havuz_kaydi;
        const normKey = String(hk.problem || '').trim().toLocaleLowerCase('tr-TR');
        setDbSikayetItems(prev => {
          const varMi = prev.some(
            item => String(item.problem || '').trim().toLocaleLowerCase('tr-TR') === normKey
          );
          if (varMi) {
            return prev.map(item =>
              String(item.problem || '').trim().toLocaleLowerCase('tr-TR') === normKey
                ? { ...item, sira: hk.sira, endikasyon: hk.endikasyon, claim: hk.claim, secim_sayisi: hk.secim_sayisi, kaynak: 'db' }
                : item
            );
          }
          return [...prev, {
            sira: hk.sira,
            problem: hk.problem,
            endikasyon: hk.endikasyon,
            claim: hk.claim,
            secim_sayisi: hk.secim_sayisi || 1,
            kaynak: 'db',
          }];
        });
        setAiSikayetItems(prev =>
          prev.filter(item => String(item.problem || '').trim().toLocaleLowerCase('tr-TR') !== normKey)
        );
        setSelectedSikayetObj(prev =>
          prev && String(prev.problem || '').trim().toLocaleLowerCase('tr-TR') === normKey
            ? { ...prev, sira: hk.sira, endikasyon: hk.endikasyon, claim: hk.claim, kaynak: 'db' }
            : prev
        );
      }

      aktifStiller.forEach(id => {
        unarchivedRef.current[id] = null;
      });
      setFeedbackIds(prev => {
        const next = { ...prev };
        aktifStiller.forEach(id => { next[id] = null; });
        return next;
      });

      const docDef = buildDocDefinition(pdfData);
      const fileName = sanitizeFilename(`FAST_CPR_${pdfData.urun || 'Rapor'}_${birincilStil}.pdf`);
      await downloadPDF(docDef, fileName);

      toast.success('Onaylı CPR kaydedildi ve PDF indirildi.');
      cprUretildi.current = false;
      manuelDuzenlendi.current = {};
    } catch (err) {
      console.error('PDF kaydedilemedi:', err);
      toast.error(err?.message || 'PDF kaydedilemedi.');
    } finally {
      setSavingStyle(null);
    }
  }, [
    selectedUrun,
    selectedEndikasyon,
    learningStyles,
    cprTexts,
    cprMetaByStyle,
    selectedSikayetObj,
    setDbSikayetItems,
    setAiSikayetItems,
    setSelectedSikayetObj,
    selectedProblem,
    selectedClaimText,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    usageType,
    posology,
    hastaProfili,
    hastaProfiliEtiketi,
    currentUser,
    feedbackIds,
    setFeedbackIds,
    toast,
  ]);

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
      await fetch('/fast/api/cpr/feedback-update', {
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
    const audio = new Audio();
    audio.preload = 'auto';

    const playFromUrl = async (objectUrl) => {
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
      audio.src = objectUrl;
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

    // iOS Safari / mobil tarayıcılar için kullanıcı dokunuşu devam ederken ses nesnesinin kilidini senkron aç
    try {
      audio.src = SILENT_WAV_DATA_URI;
      const unlockPromise = audio.play();
      if (unlockPromise && typeof unlockPromise.then === 'function') {
        unlockPromise
          .then(() => {
            if (activeAudioRef.current.audio !== audio) {
              audio.pause();
              audio.currentTime = 0;
            }
          })
          .catch(() => {});
      }
    } catch {
      // Sessiz ön açılış desteklenmiyorsa normal akışla devam et
    }

    setAudioState(prev => ({ ...prev, [styleId]: { status: 'loading', voice } }));
    try {
      const res = await fetch('/fast/api/cpr/tts', {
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

  const handleAlternatifLiteratur = useCallback(async (styleId) => {
    const meta = cprMetaByStyle[styleId];
    const mevcut = altLitByStyle[styleId] || {
      loading: false,
      history: [],
      activeIndex: 0,
      requestsUsed: 0,
      exhausted: false,
      message: '',
    };

    const hedefEndikasyon =
      meta?.endikasyon ||
      selectedSikayetObj?.endikasyon ||
      selectedEndikasyon ||
      (selectedUrun?.endikasyonlar?.length === 1 ? selectedUrun.endikasyonlar[0].endikasyon : '');

    if (!selectedUrun?.id || !hedefEndikasyon || mevcut.loading || mevcut.exhausted) return;
    if (mevcut.requestsUsed >= MAX_ALT_LITERATUR) return;

    const istekProfilAnahtari = olusturBaglamAnahtari(selectedUrun.id, hastaProfili, selectedEndikasyon || hedefEndikasyon);
    const istekRakipAnahtari = [selectedRakip, selectedRakipEtken, selectedRakipForm]
      .map(s => String(s || '').trim())
      .join('|');

    const haricPmidler = Array.from(
      new Set(
        mevcut.history
          .flatMap(entry => entry.kanitlar || [])
          .map(k => String(k?.pmid || '').trim())
          .filter(Boolean)
      )
    );

    setAltLitByStyle(prev => ({
      ...prev,
      [styleId]: { ...mevcut, loading: true, message: '' },
    }));

    try {
      const res = await fetch('/fast/api/cpr/pubmed-alternative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          urun_id: selectedUrun.id,
          endikasyon: hedefEndikasyon,
          kullanim_sekli: usageType,
          rakip: selectedRakip,
          rakip_etken: selectedRakipEtken,
          rakip_form: selectedRakipForm,
          hasta_profili: hastaProfili,
          haric_pmidler: haricPmidler,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Alternatif çalışma aranamadı.');

      const profilAyni =
        !aktifProfilAnahtarRef?.current ||
        aktifProfilAnahtarRef.current === istekProfilAnahtari;
      const rakipAyni = aktifRakipRef.current === istekRakipAnahtari;

      if (!rakipAyni) return;

      let guncelAltLit;
      let guncelMetaYama = null;
      if (!data.found || !data.kanit) {
        guncelAltLit = {
          ...mevcut,
          loading: false,
          exhausted: true,
          requestsUsed: mevcut.requestsUsed + 1,
          message: data.message || 'Kriterlere uyan başka klinik çalışma bulunamadı.',
        };
      } else {
        const yeniKayit = { kanitDuzeyi: data.kanit_duzeyi, kanitlar: [data.kanit] };
        const yeniHistory = [...mevcut.history, yeniKayit];
        guncelAltLit = {
          loading: false,
          history: yeniHistory,
          activeIndex: yeniHistory.length - 1,
          writtenIndex: typeof mevcut.writtenIndex === 'number' ? mevcut.writtenIndex : 0,
          requestsUsed: mevcut.requestsUsed + 1,
          exhausted: mevcut.requestsUsed + 1 >= MAX_ALT_LITERATUR,
          message: '',
        };
        guncelMetaYama = {
          pubmed_kanit_duzeyi: yeniKayit.kanitDuzeyi,
          pubmed_kanitlari: yeniKayit.kanitlar,
        };
      }

      if (!profilAyni) {
        if (profilBellekRef?.current) {
          const kayit = profilBellekRef.current.get(istekProfilAnahtari);
          if (kayit) {
            profilBellekRef.current.set(istekProfilAnahtari, {
              ...kayit,
              altLitByStyle: { ...(kayit.altLitByStyle || {}), [styleId]: guncelAltLit },
              ...(guncelMetaYama
                ? {
                    cprMetaByStyle: {
                      ...(kayit.cprMetaByStyle || {}),
                      [styleId]: {
                        ...((kayit.cprMetaByStyle || {})[styleId] || {}),
                        ...guncelMetaYama,
                      },
                    },
                  }
                : {}),
            });
          }
        }
        return;
      }

      setAltLitByStyle(prev => ({
        ...prev,
        [styleId]: guncelAltLit,
      }));
      if (guncelMetaYama) {
        setCprMetaByStyle(prev => ({
          ...prev,
          [styleId]: {
            ...(prev[styleId] || {}),
            ...guncelMetaYama,
          },
        }));
      }
    } catch (err) {
      console.error('Alternatif literatür hatası:', err);
      toast.error('Alternatif çalışma aranırken hata oluştu.');
      if (
        (!aktifProfilAnahtarRef?.current || aktifProfilAnahtarRef.current === istekProfilAnahtari) &&
        aktifRakipRef.current === istekRakipAnahtari
      ) {
        setAltLitByStyle(prev => ({
          ...prev,
          [styleId]: { ...mevcut, loading: false },
        }));
      }
    }
  }, [
    cprMetaByStyle,
    altLitByStyle,
    selectedUrun,
    selectedEndikasyon,
    selectedSikayetObj,
    usageType,
    selectedRakip,
    selectedRakipEtken,
    selectedRakipForm,
    hastaProfili,
    profilBellekRef,
    aktifProfilAnahtarRef,
    setAltLitByStyle,
    setCprMetaByStyle,
    toast,
  ]);

  const handleLiteraturSec = useCallback((styleId, nextIndex) => {
    const mevcut = altLitByStyle[styleId];
    if (!mevcut || !Array.isArray(mevcut.history)) return;
    if (nextIndex < 0 || nextIndex >= mevcut.history.length) return;

    const secilen = mevcut.history[nextIndex];
    setAltLitByStyle(prev => ({
      ...prev,
      [styleId]: { ...mevcut, activeIndex: nextIndex },
    }));
    setCprMetaByStyle(prev => ({
      ...prev,
      [styleId]: {
        ...(prev[styleId] || {}),
        pubmed_kanit_duzeyi: secilen.kanitDuzeyi,
        pubmed_kanitlari: secilen.kanitlar,
      },
    }));
  }, [altLitByStyle, setAltLitByStyle, setCprMetaByStyle]);

  const handleCprBuCalismaylaYenile = useCallback(async (styleId) => {
    const mevcut = altLitByStyle[styleId];
    if (!mevcut || !Array.isArray(mevcut.history)) return;
    const secilen = mevcut.history[mevcut.activeIndex ?? 0];
    if (!secilen || !Array.isArray(secilen.kanitlar) || secilen.kanitlar.length === 0) return;

    await runConvertGeneration(styleId, {
      seciliKanit: secilen,
      targetIndex: mevcut.activeIndex ?? 0,
    });
  }, [altLitByStyle, runConvertGeneration]);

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
    hazirPdfModal,
    seciliNedenler,
    modalLoading,
    cprTexts,
    cprMetaByStyle,
    altLitByStyle,
    kartAcik,
    visibleStyles,
    textareaRefs,
    cprUretildi,
    manuelDuzenlendi,
    setCprTexts,
    handleConvert,
    handleHazirPdfEvet,
    handleHazirPdfHayir,
    handleToggleAudio,
    handleSaveAndDownload,
    handleAlternatifLiteratur,
    handleLiteraturSec,
    handleCprBuCalismaylaYenile,
    toggleNeden,
    handleModalGonder,
    closeModal,
  };
}
