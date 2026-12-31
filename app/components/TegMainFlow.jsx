'use client';

import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  Loader2,
  AlertCircle,
  ExternalLink,
  Package,
  FileText,
  Users,
  MessageSquare,
  RefreshCw,
  Plus,
  ArrowLeftRight,
  ChevronDown,
  Lock,
  Mic,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFastCPR } from '../context/FastCPRContext';
import { Accordion } from './ui/Accordion';
import { SearchableSelect } from './ui/SearchableSelect';
import { useToast } from './ui/Toast';
import { StyleCard } from './cards/Kart5StilCPR/StyleCard';
import { FeedbackModal } from './cards/Kart5StilCPR/FeedbackModal';
import { WarningBanner } from './cards/Kart5StilCPR/WarningBanner';
import { STYLES, STYLE_LABELS } from './cards/Kart5StilCPR/constants';
import { buildDocDefinition, sanitizeFilename, downloadPDF } from '../utils/pdfUtils';
import {
  cozumleAktifSikayetBolgesi,
  hesaplaFormYakinlikPuani,
  etiketBolgeAdi,
  okuUrunBolgeKunyesi,
  uretKanitliBolgeEtiketi,
} from '@/lib/tegBolgeTaksonomisi';

const YAS_SECENEKLERI = [
  { id: '4-10 yaş', label: '4–10 yaş' },
  { id: '11+ yaş', label: '11+ yaş' },
  { id: '18+ yaş', label: '18+ yaş' },
];

const CINSIYET_SECENEKLERI = [
  { id: 'genel', label: 'Fark etmez' },
  { id: 'kadin', label: 'Kadın' },
  { id: 'erkek', label: 'Erkek' },
];

const MAX_ALT_LITERATUR = 2;
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const EMPTY_STYLE_TEXTS = {
  activist: '',
  reflector: '',
  theorist: '',
  pragmatist: '',
};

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

export default function TegMainFlow({ overrideFirmaId = null }) {
  const { currentUser } = useAuth();
  const { learningStyles } = useFastCPR();
  const { toast } = useToast();

  const [urunler, setUrunler] = useState([]);
  const [rakipKatalog, setRakipKatalog] = useState([]);
  const [listeYukleniyor, setListeYukleniyor] = useState(true);

  const [seciliUrunId, setSeciliUrunId] = useState('');
  const [seciliUrunDetay, setSeciliUrunDetay] = useState(null);
  const [icerikLoading, setIcerikLoading] = useState(false);

  const [yasGrubu, setYasGrubu] = useState('11+ yaş');
  const [cinsiyet, setCinsiyet] = useState('genel');
  const [seciliBeyan, setSeciliBeyan] = useState('');

  const [ihtiyacOnerileri, setIhtiyacOnerileri] = useState([]);
  const [seciliIhtiyac, setSeciliIhtiyac] = useState('');
  const [ihtiyacLoading, setIhtiyacLoading] = useState(false);

  const [seciliRakipId, setSeciliRakipId] = useState('');
  const [compareManualOpen, setCompareManualOpen] = useState(false);

  const [cprTexts, setCprTexts] = useState(EMPTY_STYLE_TEXTS);
  const [cprMetaByStyle, setCprMetaByStyle] = useState({});
  const [altLitByStyle, setAltLitByStyle] = useState({});
  const [loading, setLoading] = useState({ activist: false, reflector: false, theorist: false, pragmatist: false });
  const [btnState, setBtnState] = useState({ activist: 'idle', reflector: 'idle', theorist: 'idle', pragmatist: 'idle' });
  const [audioState, setAudioState] = useState(createIdleAudioState);
  const [savingStyle, setSavingStyle] = useState(null);

  const [modal, setModal] = useState({ open: false, styleId: null, targetIds: [] });
  const [seciliNedenler, setSeciliNedenler] = useState([]);
  const [modalLoading, setModalLoading] = useState(false);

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
    acFeedbackModali(bekleyenler, null);
  }, [acFeedbackModali]);

  useEffect(() => {
    let iptal = false;
    const ownUrl = overrideFirmaId
      ? `/fast/api/teg/rep-catalog?mode=own&firma_id=${encodeURIComponent(overrideFirmaId)}`
      : '/fast/api/teg/rep-catalog?mode=own';
    Promise.all([
      fetch(ownUrl).then(r => r.json()),
      fetch('/fast/api/teg/rep-catalog?mode=competitors').then(r => r.json()),
    ])
      .then(([ownData, compData]) => {
        if (iptal) return;
        if (ownData?.success) setUrunler(ownData.urunler || []);
        if (compData?.success) setRakipKatalog(compData.katalog || []);
      })
      .catch(() => {
        if (!iptal) toast.error('TEG ürün kataloğu yüklenemedi.');
      })
      .finally(() => {
        if (!iptal) setListeYukleniyor(false);
      });
    return () => { iptal = true; };
  }, [toast, overrideFirmaId]);

  const visibleStyles = useMemo(
    () => (Array.isArray(learningStyles) && learningStyles.length > 0
      ? STYLES.filter(s => learningStyles.includes(s.id))
      : []),
    [learningStyles]
  );

  const seciliUrunSinifi = useMemo(() => {
    if (!seciliUrunDetay) return 'teg';
    if (seciliUrunDetay.urun_sinifi === 'tibbi_cihaz') return 'tibbi_cihaz';
    if (seciliUrunDetay.yas_ve_kullanim?.urun_sinifi === 'tibbi_cihaz') return 'tibbi_cihaz';
    if (/^Tıbbi Cihaz\b|^Tibbi Cihaz\b/i.test(String(seciliUrunDetay.alt_kategori || ''))) return 'tibbi_cihaz';
    return 'teg';
  }, [seciliUrunDetay]);

  const isTibbiCihaz = seciliUrunSinifi === 'tibbi_cihaz';

  const urunOptions = useMemo(
    () =>
      urunler.map(u => {
        const tcMi =
          u.urun_sinifi === 'tibbi_cihaz' ||
          u.yas_ve_kullanim?.urun_sinifi === 'tibbi_cihaz' ||
          /^Tıbbi Cihaz\b/i.test(String(u.alt_kategori || ''));
        const sinifEtiket = tcMi ? 'Tıbbi Cihaz' : 'Takviye Edici Gıda TEG';
        const firmaBaslik = u.ana_firma || 'Portföy Ürünleri';
        return {
          value: String(u.id),
          label: u.urun_adi,
          group: `${firmaBaslik} · ${tcMi ? 'Tıbbi Cihazlar' : 'Takviye Edici Gıdalar'}`,
          searchText: `${u.urun_adi} ${sinifEtiket} ${u.marka || ''} ${u.barkod || ''} ${u.alt_kategori || ''} ${u.ana_firma || ''}`,
        };
      }),
    [urunler]
  );

  const aktifSikayetBolgesi = useMemo(() => {
    if (!seciliUrunDetay) return '';
    return cozumleAktifSikayetBolgesi({
      urun: seciliUrunDetay,
      beyanMetni: seciliBeyan,
      ihtiyacCumlesi: seciliIhtiyac,
    });
  }, [seciliUrunDetay, seciliBeyan, seciliIhtiyac]);

  const rakipOptions = useMemo(() => {
    if (!seciliUrunDetay || !aktifSikayetBolgesi) return [];
    const bolgeEtiket = etiketBolgeAdi(aktifSikayetBolgesi);
    const seciliFirmaNorm = String(seciliUrunDetay.ana_firma || '').trim().toLocaleLowerCase('tr-TR');

    return rakipKatalog
      .filter(r => {
        if (String(r.id) === seciliUrunId) return false;
        if (seciliUrunDetay.firma_id && r.firma_id && seciliUrunDetay.firma_id === r.firma_id) {
          return false;
        }
        if (seciliFirmaNorm && r.ana_firma && r.ana_firma.trim().toLocaleLowerCase('tr-TR') === seciliFirmaNorm) {
          return false;
        }

        const rBolgeler = Array.isArray(r.bolge_etiketleri)
          ? r.bolge_etiketleri
          : (okuUrunBolgeKunyesi(r).bolge_etiketleri.length > 0
              ? okuUrunBolgeKunyesi(r).bolge_etiketleri
              : uretKanitliBolgeEtiketi(r).bolge_etiketleri);
        const rDurum = r.etiket_kanit_durumu || 'dogrulandi';

        if (rDurum === 'inceleme_bekliyor' || rBolgeler.length === 0) return false;
        return rBolgeler.includes(aktifSikayetBolgesi);
      })
      .map(r => {
        const formPuani = hesaplaFormYakinlikPuani(
          seciliUrunDetay.farmasotik_form,
          r.farmasotik_form,
          aktifSikayetBolgesi
        );
        return { r, formPuani };
      })
      .sort((a, b) => {
        if (b.formPuani !== a.formPuani) return b.formPuani - a.formPuani;
        return String(a.r.urun_adi || '').localeCompare(String(b.r.urun_adi || ''), 'tr-TR');
      })
      .map(({ r, formPuani }) => ({
        value: String(r.id),
        label: `${r.urun_adi}${r.farmasotik_form ? ` — ${r.farmasotik_form}` : ''}`,
        group:
          formPuani >= 85
            ? `${bolgeEtiket} · Aynı / Yakın Uygulama Formu`
            : `${bolgeEtiket} · Aynı Bölgedeki Diğer Formlar`,
        searchText: `${r.urun_adi} ${r.marka || ''} ${r.ana_firma || ''} ${r.barkod || ''} ${r.alt_kategori || ''} ${r.farmasotik_form || ''}`,
      }));
  }, [rakipKatalog, seciliUrunId, seciliUrunDetay, aktifSikayetBolgesi]);

  useEffect(() => {
    if (!seciliRakipId) return;
    const halaGecerli = rakipOptions.some(opt => opt.value === String(seciliRakipId));
    if (!halaGecerli) {
      setSeciliRakipId('');
    }
  }, [rakipOptions, seciliRakipId]);

  const beyanlar = useMemo(
    () => (Array.isArray(seciliUrunDetay?.beyanlar) ? seciliUrunDetay.beyanlar : []),
    [seciliUrunDetay]
  );

  const aktifBeyanObj = useMemo(
    () => beyanlar.find(b => b.beyan_metni === seciliBeyan) || null,
    [beyanlar, seciliBeyan]
  );

  const aktifBeyanModu = useMemo(() => {
    if (isTibbiCihaz) return 'ifu_kullanim_amaci';
    if (aktifBeyanObj?.beyan_modu) return aktifBeyanObj.beyan_modu;
    if (beyanlar.length > 0 && beyanlar.every(b => b.beyan_modu === 'formulasyon_odagi')) {
      return 'formulasyon_odagi';
    }
    return 'resmi_beyan';
  }, [isTibbiCihaz, aktifBeyanObj, beyanlar]);

  const beyanOptions = useMemo(
    () =>
      beyanlar.map(b => ({
        value: b.beyan_metni,
        label: b.beyan_metni,
        searchText: b.beyan_metni,
      })),
    [beyanlar]
  );

  const ihtiyacOptions = useMemo(
    () => ihtiyacOnerileri.map(metin => ({ value: metin, label: metin, searchText: metin })),
    [ihtiyacOnerileri]
  );

  const profilEtiketi = useMemo(() => {
    const yasLabel = YAS_SECENEKLERI.find(x => x.id === yasGrubu)?.label || yasGrubu;
    const cinsObj = CINSIYET_SECENEKLERI.find(x => x.id === cinsiyet);
    if (cinsiyet !== 'genel' && cinsObj) return `${yasLabel} · ${cinsObj.label}`;
    return yasLabel;
  }, [yasGrubu, cinsiyet]);

  const melatoninEngelli = Boolean(
    seciliUrunDetay && /melatonin/i.test(String(seciliUrunDetay.mevzuat_uyarisi || ''))
  );
  const onsekizUstuKisit = Boolean(
    seciliUrunDetay && (
      (seciliUrunDetay.yas_ve_kullanim?.mevzuat_kontrolleri || []).some(k => Number(k?.yas_alt_siniri) >= 18) ||
      /18 yaş altı/i.test(String(seciliUrunDetay.mevzuat_uyarisi || ''))
    )
  );

  const sifirlaCprDurumu = useCallback(() => {
    stopActiveAudio();
    tumArsivlenmemisleriTetikle();
    setCprTexts(EMPTY_STYLE_TEXTS);
    setCprMetaByStyle({});
    setAltLitByStyle({});
  }, [stopActiveAudio, tumArsivlenmemisleriTetikle]);

  async function handleUrunSec(yeniId) {
    sifirlaCprDurumu();
    setSeciliUrunId(yeniId || '');
    setSeciliBeyan('');
    setIhtiyacOnerileri([]);
    setSeciliIhtiyac('');
    setSeciliRakipId('');

    if (!yeniId) {
      setSeciliUrunDetay(null);
      return;
    }

    const ozet = urunler.find(u => String(u.id) === String(yeniId)) || null;
    setSeciliUrunDetay(ozet);
    setIcerikLoading(true);

    try {
      const res = await fetch('/fast/api/teg/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teg_urun_id: yeniId }),
      });
      const data = await res.json();
      if (data.success && data.urun) {
        setSeciliUrunDetay(data.urun);
        const k18 =
          (data.urun.yas_ve_kullanim?.mevzuat_kontrolleri || []).some(k => Number(k?.yas_alt_siniri) >= 18) ||
          /18 yaş altı/i.test(String(data.urun.mevzuat_uyarisi || ''));
        if (k18) setYasGrubu('18+ yaş');
        const gelenBeyanlar = data.urun.beyanlar || [];
        if (gelenBeyanlar.length === 1) {
          setSeciliBeyan(gelenBeyanlar[0].beyan_metni);
        }
        if (!data.bulundu) {
          toast.error(`${data.urun.urun_adi} için güvenilir etiket içerik tablosu bulunamadı.`);
        }
      } else {
        toast.error(data.error || 'TEG içerik kartı yüklenemedi.');
      }
    } catch {
      toast.error('TEG içerik kartı alınırken hata oluştu.');
    }
    setIcerikLoading(false);
  }

  function handleBeyanDegis(yeniBeyan) {
    sifirlaCprDurumu();
    setSeciliBeyan(yeniBeyan || '');
    setIhtiyacOnerileri([]);
    setSeciliIhtiyac('');
  }

  function handleProfilDegis(yeniYas, yeniCinsiyet) {
    if (yeniYas === yasGrubu && yeniCinsiyet === cinsiyet) return;
    sifirlaCprDurumu();
    setYasGrubu(yeniYas);
    setCinsiyet(yeniCinsiyet);
    setIhtiyacOnerileri([]);
    setSeciliIhtiyac('');
  }

  function handleIhtiyacDegis(yeniIhtiyac) {
    if (yeniIhtiyac === seciliIhtiyac) return;
    sifirlaCprDurumu();
    setSeciliIhtiyac(yeniIhtiyac || '');
  }

  function handleRakipDegis(yeniRakipId) {
    if (yeniRakipId === seciliRakipId) return;
    sifirlaCprDurumu();
    setSeciliRakipId(yeniRakipId || '');
  }

  async function handleIhtiyacUret() {
    if (!seciliUrunId || !seciliBeyan) {
      toast.error('Önce ürün ve tanıtım beyanı seçin.');
      return;
    }
    setIhtiyacLoading(true);
    try {
      const res = await fetch('/fast/api/teg/suggest-needs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teg_urun_id: seciliUrunId,
          beyan_metni: seciliBeyan,
          beyan_modu: aktifBeyanModu,
          yas_grubu: yasGrubu,
          cinsiyet,
          haric_tut: ihtiyacOnerileri,
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.oneriler)) {
        setIhtiyacOnerileri(data.oneriler);
        if (data.oneriler.length === 0) {
          toast.error('Uygun günlük ihtiyaç cümlesi üretilemedi, tekrar deneyin.');
        }
      } else {
        toast.error(data.error || 'İhtiyaç cümleleri üretilemedi.');
      }
    } catch {
      toast.error('İhtiyaç cümleleri alınırken hata oluştu.');
    }
    setIhtiyacLoading(false);
  }

  const runConvertGeneration = useCallback(async (styleId, secenekler = {}) => {
    if (!seciliUrunId || !seciliBeyan || !seciliIhtiyac || melatoninEngelli) {
      toast.warning('Önce TEG ürünü, tanıtım beyanı, günlük ihtiyaç cümlesi ve öğrenme stili seçin.');
      return;
    }

    if (activeAudioRef.current.styleId === styleId) {
      stopActiveAudio();
    }

    const seciliKanitGirdisi = secenekler?.seciliKanit || null;
    const calismaYenidenYazim = Boolean(
      seciliKanitGirdisi && Array.isArray(seciliKanitGirdisi.kanitlar) && seciliKanitGirdisi.kanitlar.length > 0
    );
    const hedefYazilanIndex = typeof secenekler?.targetIndex === 'number' ? secenekler.targetIndex : 0;

    const oncekiArsivlenmemisId =
      !calismaYenidenYazim && cprTexts[styleId] && cprTexts[styleId].trim() !== ''
        ? unarchivedRef.current[styleId]
        : null;

    if (oncekiArsivlenmemisId) {
      unarchivedRef.current[styleId] = null;
      acFeedbackModali([oncekiArsivlenmemisId], styleId);
    }

    setLoading(prev => ({ ...prev, [styleId]: true }));
    setBtnState(prev => ({ ...prev, [styleId]: 'loading' }));

    try {
      const res = await fetch('/fast/api/teg/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teg_urun_id: seciliUrunId,
          rakip_teg_id: seciliRakipId || null,
          beyan_metni: seciliBeyan,
          beyan_modu: aktifBeyanModu,
          ihtiyac_cumlesi: seciliIhtiyac,
          stil: styleId,
          yas_grubu: yasGrubu,
          cinsiyet,
          ...(calismaYenidenYazim
            ? {
                secili_kanit: {
                  kanit_duzeyi: seciliKanitGirdisi.kanitDuzeyi,
                  kanitlar: seciliKanitGirdisi.kanitlar,
                },
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!data.success || !data.cpr) {
        throw new Error(data.error || 'TEG CPR üretilemedi.');
      }

      const gelenKanitlar = Array.isArray(data.pubmed_kanitlari) ? data.pubmed_kanitlari : [];
      const gelenDuzey = data.pubmed_kanit_duzeyi || 'yok';
      const yeniFeedbackId = data.feedback_id ?? null;

      setCprTexts(prev => ({ ...prev, [styleId]: data.cpr }));
      setCprMetaByStyle(prev => ({
        ...prev,
        [styleId]: {
          hasta_sikayeti: seciliIhtiyac,
          endikasyon: data.resmi_beyan || seciliBeyan,
          beyan_modu: data.beyan_modu || aktifBeyanModu,
          parts: data.parts || null,
          gunluk_doz: data.gunluk_doz || seciliUrunDetay?.yas_ve_kullanim?.gunluk_doz || '',
          pubmed_kanit_duzeyi: gelenDuzey,
          pubmed_kanitlari: gelenKanitlar,
          hasta_profili: data.hasta_profili_etiket || profilEtiketi,
          populasyon_norm: data.populasyon_norm || 'eriskin',
          uyumluluk_uyarisi: data.uyumluluk_uyarisi || '',
          kaynak_urun: data.kaynak_urun || null,
          rakip_urun: data.rakip_urun?.urun_adi || '',
          rakip_etken: data.rakip_urun?.etken || '',
          rakip_form: data.rakip_urun?.farmasotik_form || '',
        },
      }));
      setAltLitByStyle(prev => ({
        ...prev,
        [styleId]: calismaYenidenYazim
          ? {
              ...(prev[styleId] || {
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
              history: gelenKanitlar.length > 0 ? [{ kanitDuzeyi: gelenDuzey, kanitlar: gelenKanitlar }] : [],
              activeIndex: 0,
              writtenIndex: 0,
              requestsUsed: 0,
              exhausted: false,
              message: '',
            },
      }));

      unarchivedRef.current[styleId] = yeniFeedbackId;
      if (data.uyumluluk_uyarisi) {
        toast.warning(data.uyumluluk_uyarisi);
      }
      setBtnState(prev => ({ ...prev, [styleId]: 'success' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 2000);
    } catch (err) {
      toast.error(err?.message || 'TEG CPR üretilirken bağlantı hatası oluştu.');
      setBtnState(prev => ({ ...prev, [styleId]: 'error' }));
      setTimeout(() => setBtnState(prev => ({ ...prev, [styleId]: 'idle' })), 3000);
    } finally {
      setLoading(prev => ({ ...prev, [styleId]: false }));
    }
  }, [
    seciliUrunId,
    seciliBeyan,
    seciliIhtiyac,
    melatoninEngelli,
    cprTexts,
    seciliRakipId,
    aktifBeyanModu,
    yasGrubu,
    cinsiyet,
    seciliUrunDetay,
    profilEtiketi,
    acFeedbackModali,
    stopActiveAudio,
    toast,
  ]);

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
      if (reqId === audioReqIdRef.current) {
        setAudioState(prev => ({ ...prev, [styleId]: { status: 'idle', voice: null } }));
      }
      toast.error(err?.message || 'CPR seslendirilirken bir hata oluştu.');
    }
  }, [cprTexts, audioState, stopActiveAudio, toast]);

  const handleAlternatifLiteratur = useCallback(async (styleId) => {
    const mevcut = altLitByStyle[styleId] || {
      loading: false,
      history: [],
      activeIndex: 0,
      requestsUsed: 0,
      exhausted: false,
      message: '',
    };

    if (!seciliUrunId || !seciliBeyan || mevcut.loading || mevcut.exhausted) return;
    if (mevcut.requestsUsed >= MAX_ALT_LITERATUR) return;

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
      const res = await fetch('/fast/api/teg/pubmed-alternative', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teg_urun_id: seciliUrunId,
          rakip_teg_id: seciliRakipId || null,
          beyan_metni: seciliBeyan,
          beyan_modu: aktifBeyanModu,
          ihtiyac_cumlesi: seciliIhtiyac,
          yas_grubu: yasGrubu,
          cinsiyet,
          haric_pmidler: haricPmidler,
        }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Alternatif çalışma aranamadı.');

      if (!data.found || !data.kanit) {
        setAltLitByStyle(prev => ({
          ...prev,
          [styleId]: {
            ...mevcut,
            loading: false,
            exhausted: true,
            requestsUsed: mevcut.requestsUsed + 1,
            message: data.message || 'Kriterlere uyan başka bilimsel çalışma bulunamadı.',
          },
        }));
      } else {
        const yeniKayit = { kanitDuzeyi: data.kanit_duzeyi, kanitlar: [data.kanit] };
        const yeniHistory = [...mevcut.history, yeniKayit];
        setAltLitByStyle(prev => ({
          ...prev,
          [styleId]: {
            loading: false,
            history: yeniHistory,
            activeIndex: yeniHistory.length - 1,
            writtenIndex: typeof mevcut.writtenIndex === 'number' ? mevcut.writtenIndex : 0,
            requestsUsed: mevcut.requestsUsed + 1,
            exhausted: mevcut.requestsUsed + 1 >= MAX_ALT_LITERATUR,
            message: '',
          },
        }));
        setCprMetaByStyle(prev => ({
          ...prev,
          [styleId]: {
            ...(prev[styleId] || {}),
            pubmed_kanit_duzeyi: yeniKayit.kanitDuzeyi,
            pubmed_kanitlari: yeniKayit.kanitlar,
          },
        }));
      }
    } catch {
      toast.error('Alternatif çalışma aranırken hata oluştu.');
      setAltLitByStyle(prev => ({
        ...prev,
        [styleId]: { ...mevcut, loading: false },
      }));
    }
  }, [altLitByStyle, seciliUrunId, seciliRakipId, seciliBeyan, aktifBeyanModu, seciliIhtiyac, yasGrubu, cinsiyet, toast]);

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
  }, [altLitByStyle]);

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

  const handleSaveAndDownload = useCallback(async (targetStyleId) => {
    if (!seciliUrunDetay) {
      toast.warning('Önce bir TEG ürünü seçiniz.');
      return;
    }

    const aktifStiller = targetStyleId && cprTexts[targetStyleId]?.trim()
      ? [targetStyleId]
      : (learningStyles || []).filter(id => cprTexts[id] && cprTexts[id].trim() !== '');

    if (aktifStiller.length === 0) {
      toast.warning('En az bir CPR üretilmelidir.');
      return;
    }

    const birincilStil = aktifStiller[0];
    const stilMeta = cprMetaByStyle[birincilStil] || null;
    const seciliRakip = rakipKatalog.find(r => String(r.id) === seciliRakipId) || null;
    const hastaSikayeti = stilMeta?.hasta_sikayeti || seciliIhtiyac || '';

    const stilCprlar = aktifStiller.map(id => ({
      stil_kodu: id,
      stil: STYLE_LABELS[id] || id,
      cpr: cprTexts[id],
    }));

    const arsivlenecekFeedbackIdler = Array.from(
      new Set(aktifStiller.map(id => unarchivedRef.current[id]).filter(Boolean))
    );

    const pdfData = {
      tarih: new Date().toLocaleString('tr-TR'),
      urun: seciliUrunDetay.urun_adi || '',
      tedavi_alani: isTibbiCihaz
        ? (seciliUrunDetay.alt_kategori || 'Tıbbi Cihaz')
        : (seciliUrunDetay.alt_kategori ? `TEG · ${seciliUrunDetay.alt_kategori}` : 'Takviye Edici Gıda'),
      atc_kodu_4: '',
      kullanim_sekli: seciliUrunDetay.farmasotik_form || 'Oral takviye',
      pozoloji: stilMeta?.gunluk_doz || seciliUrunDetay.yas_ve_kullanim?.gunluk_doz || '',
      claim: hastaSikayeti,
      hasta_sikayeti: hastaSikayeti,
      rakip_urun: stilMeta?.rakip_urun || seciliRakip?.urun_adi || '',
      rakip_etken: stilMeta?.rakip_etken || '',
      rakip_form: stilMeta?.rakip_form || seciliRakip?.farmasotik_form || '',
      ogrenme_stili: aktifStiller.map(id => STYLE_LABELS[id] || id).join(', '),
      stil_cprlar: stilCprlar,
      pubmed_kanitlari: Array.isArray(stilMeta?.pubmed_kanitlari) ? stilMeta.pubmed_kanitlari : [],
      hasta_profili: stilMeta?.hasta_profili || profilEtiketi,
    };

    if (!currentUser?.kullanici_id) return;
    setSavingStyle(birincilStil);
    try {
      const res = await fetch('/fast/api/pdf/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kullanici_id: currentUser.kullanici_id,
          firma_id: currentUser.firma_id || overrideFirmaId || seciliUrunDetay?.firma_id || null,
          urun_id: null,
          atc_kodu_4: '',
          hasta_sikayeti: hastaSikayeti,
          endikasyon: stilMeta?.endikasyon || seciliBeyan || '',
          atc_claim: '',
          stil_kodu: birincilStil,
          parts: stilMeta?.parts || null,
          populasyon_norm: stilMeta?.populasyon_norm || 'eriskin',
          feedback_ids: arsivlenecekFeedbackIdler,
          feedback_id: arsivlenecekFeedbackIdler[0] ?? null,
          ...pdfData,
        }),
      });
      const result = await res.json();
      if (!result.success) {
        throw new Error(result.error || 'PDF kaydedilemedi.');
      }

      aktifStiller.forEach(id => {
        unarchivedRef.current[id] = null;
      });

      const docDef = buildDocDefinition(pdfData);
      const pdfOnek = isTibbiCihaz ? 'FAST_TC_CPR' : 'FAST_TEG_CPR';
      const fileName = sanitizeFilename(`${pdfOnek}_${pdfData.urun || 'Rapor'}_${birincilStil}.pdf`);
      await downloadPDF(docDef, fileName);

      toast.success(`Onaylı ${isTibbiCihaz ? 'Tıbbi Cihaz' : 'TEG'} CPR kaydedildi ve PDF indirildi.`);
    } catch (err) {
      toast.error(err?.message || 'PDF kaydedilemedi.');
    } finally {
      setSavingStyle(null);
    }
  }, [
    seciliUrunDetay,
    isTibbiCihaz,
    cprTexts,
    learningStyles,
    cprMetaByStyle,
    rakipKatalog,
    seciliRakipId,
    seciliIhtiyac,
    seciliBeyan,
    profilEtiketi,
    currentUser,
    overrideFirmaId,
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
        }),
      });
    } catch {
      // Sessizce kapat
    } finally {
      setModalLoading(false);
      setModal({ open: false, styleId: null, targetIds: [] });
      setSeciliNedenler([]);
    }
  }, [seciliNedenler, modal.targetIds]);

  const closeModal = useCallback(() => {
    setModal({ open: false, styleId: null, targetIds: [] });
    setSeciliNedenler([]);
  }, []);

  const bilesenler = Array.isArray(seciliUrunDetay?.bilesenler) ? seciliUrunDetay.bilesenler : [];
  const seciliRakipObj = rakipKatalog.find(r => String(r.id) === seciliRakipId) || null;
  const kartAcik = Boolean(
    !melatoninEngelli &&
    seciliUrunId &&
    seciliBeyan &&
    seciliIhtiyac &&
    visibleStyles.length > 0
  );

  const beyanSelectEtiketi = isTibbiCihaz
    ? 'Kullanım Amacı / Etki Alanı'
    : (aktifBeyanModu === 'formulasyon_odagi'
        ? 'Formülasyon Tanıtım Odağı (Resmi Sağlık Beyansız Saf Ürün)'
        : 'Onaylı Sağlık Beyanı');

  const etkiMekanizmasiMetni =
    seciliUrunDetay?.etki_mekanizmasi || seciliUrunDetay?.yas_ve_kullanim?.etki_mekanizmasi || '';

  const isCompareOpen = compareManualOpen || Boolean(seciliRakipId);

  return (
    <>
      <Accordion
        variant="step"
        stepLabel="Adım 03"
        icon={Package}
        title="Tanıtım İçeriği"
        subtitle="Tanıtım yapmak istediğiniz ürünü, hasta şikâyetini ya da ihtiyacını ve rakip ürünü seçin"
        defaultOpen={true}
        counterBadge={seciliUrunDetay ? (isTibbiCihaz ? 'Tıbbi Cihaz · Hazır' : 'TEG · Hazır') : null}
      >
        {/* BÖLÜM 3A: ÜRÜN VE İÇERİK KÜNYESİ */}
        <section className="fast-card-section" aria-label="Ürün bilgileri">
          <div className="fast-section-heading">
            <FileText size={18} aria-hidden="true" />
            <h3>Ürün ve İçerik Künyesi</h3>
          </div>

          <SearchableSelect
            label="Ürün Seçiniz"
            multilineTrigger
            triggerClassName="fast-select--product"
            value={seciliUrunId}
            onChange={(val) => {
              setCompareManualOpen(false);
              handleUrunSec(val);
            }}
            options={urunOptions}
            placeholder={listeYukleniyor ? 'Ürün listesi yükleniyor...' : 'Ürün seçiniz...'}
            searchPlaceholder="Ürün, marka, barkod veya firma ara..."
            preserveLegacyValue={false}
          />

          {seciliUrunDetay && (
            <div className="fast-sheet">
              <dl className="fast-facts">
                <div>
                  <dt>Sınıf / Kategori</dt>
                  <dd>{seciliUrunDetay.alt_kategori || (isTibbiCihaz ? 'Tıbbi Cihaz' : 'Takviye Edici Gıda')}</dd>
                </div>
                <div>
                  <dt>Form</dt>
                  <dd>{seciliUrunDetay.farmasotik_form || '—'}</dd>
                </div>
              </dl>

              <p className="fast-fact-line">
                <b>Günlük Doz</b>
                {seciliUrunDetay.yas_ve_kullanim?.gunluk_doz ||
                  (icerikLoading ? 'Ürün içerik kartı okunuyor...' : 'Belirtilmedi')}
              </p>

              {isTibbiCihaz && (
                <p className="fast-fact-line">
                  <b>Fiziksel / Mekanik Etki</b>
                  {etkiMekanizmasiMetni ||
                    'İlaç veya takviye edici gıda değildir; sistemik ya da kimyasal yolla değil, uygulandığı yüzeyde fiziksel (mekanik) etki göstererek çalışır.'}
                </p>
              )}

              {icerikLoading && (
                <div className="fast-sheet-loading">
                  <Loader2 size={15} className="ui-spin" aria-hidden="true" />
                  <span>
                    {isTibbiCihaz
                      ? 'Ürün içerik kartı ve fiziksel kullanım alanı okunuyor...'
                      : 'Etiket içerik kartı okunuyor ve sağlık beyanları eşleştiriliyor...'}
                  </span>
                </div>
              )}

              {!icerikLoading && bilesenler.length > 0 && (
                <details className="fast-sheet-disclosure">
                  <summary>
                    <span>{isTibbiCihaz ? 'Ürün Bileşimi' : 'Etiket İçeriği'}</span>
                    <span className="fast-meta-count">{bilesenler.length} bileşen</span>
                    <ChevronDown size={17} className="fast-push-end fast-chev" aria-hidden="true" />
                  </summary>
                  <ul className="fast-ingredients-list">
                    {bilesenler.map((b, idx) => (
                      <li key={idx}>
                        <span>
                          {b.ad}
                          {b.kimyasal_form ? ` (${b.kimyasal_form})` : ''}
                        </span>
                        <strong>
                          {b.miktar !== null && b.miktar !== undefined && String(b.miktar).trim() !== ''
                            ? `${b.miktar}${b.birim ? ` ${b.birim}` : ''}`
                            : '—'}
                        </strong>
                      </li>
                    ))}
                  </ul>
                  <div className="fast-source-row">
                    <span>
                      {isTibbiCihaz
                        ? 'Kaynak: Resmi Kullanma Talimatı (IFU)'
                        : 'Kaynak: Resmi Üretici Ürün Künyesi'}
                    </span>
                    {seciliUrunDetay.icerik_adresi && (
                      <a
                        href={seciliUrunDetay.icerik_adresi}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="fast-ext-link"
                      >
                        <span>Resmi Kaynak</span>
                        <ExternalLink size={13} aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </details>
              )}
            </div>
          )}
        </section>

        {/* BÖLÜM 3B: KİŞİYE ÖZEL TANITIM KRİTERLERİ */}
        {seciliUrunDetay && (
          <section className="fast-card-section">
            <div className="fast-section-heading">
              <Users size={18} aria-hidden="true" />
              <h3>Kişiye Özel Tanıtım Kriterleri</h3>
            </div>

            <div className="fast-criteria-grid">
              <fieldset className="fast-criteria-group">
                <legend className="fast-field-label">Yaş Grubu</legend>
                <div className="fast-choices">
                  {YAS_SECENEKLERI.map((opt) => {
                    const kapali = onsekizUstuKisit && opt.id === '4-10 yaş';
                    const isSelected = yasGrubu === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={kapali}
                        title={kapali ? '18 yaş altı bireylerde kullanılmaz' : undefined}
                        className={`fast-choice-btn${isSelected ? ' is-selected' : ''}`}
                        onClick={() => handleProfilDegis(opt.id, cinsiyet)}
                      >
                        {kapali && <Lock size={12} className="fast-lock-ico" aria-hidden="true" />}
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
                    const isSelected = cinsiyet === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`fast-choice-btn${isSelected ? ' is-selected' : ''}`}
                        onClick={() => handleProfilDegis(yasGrubu, opt.id)}
                      >
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            </div>

            {seciliUrunDetay.mevzuat_uyarisi && (
              <div className="fast-kub-alert" role="note" aria-label="Mevzuat Uyarısı">
                <AlertCircle size={15} aria-hidden="true" />
                <div>
                  <strong>Mevzuat Uyarısı: </strong>
                  <span>{seciliUrunDetay.mevzuat_uyarisi}</span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* BÖLÜM 3C: TANITIM ÇERÇEVESİ */}
        {seciliUrunDetay && !melatoninEngelli && !icerikLoading && (
          <>
            <section className="fast-card-section">
              <div className="fast-section-heading">
                <MessageSquare size={18} aria-hidden="true" />
                <h3>Tanıtım Çerçevesi</h3>
              </div>

              <div className="fast-field-block">
                <SearchableSelect
                  label={beyanSelectEtiketi}
                  multilineTrigger
                  value={seciliBeyan}
                  onChange={handleBeyanDegis}
                  options={beyanOptions}
                  placeholder={
                    beyanlar.length > 0
                      ? 'Tanıtım beyanı seçiniz...'
                      : 'Etiket içerik tablosu okunamadığı için beyan listelenemedi'
                  }
                  searchPlaceholder="Beyan ara..."
                  preserveLegacyValue={false}
                />
              </div>

              {seciliBeyan && (
                <div className="fast-field-block">
                  {ihtiyacOptions.length > 0 ? (
                    <SearchableSelect
                      label="Günlük İhtiyaç / Danışan Cümlesi"
                      multilineTrigger
                      triggerClassName="fast-select--speech"
                      value={seciliIhtiyac}
                      onChange={handleIhtiyacDegis}
                      options={ihtiyacOptions}
                      placeholder="Günlük ihtiyaç cümlesi seçiniz..."
                      searchPlaceholder="İhtiyaç ara..."
                      preserveLegacyValue={false}
                    />
                  ) : (
                    <div>
                      <span className="fast-field-label">Günlük İhtiyaç / Danışan Cümlesi</span>
                      <div className="fast-speech-empty">
                        Seçili profil ve çerçeveye uygun 10 danışan cümlesi oluşturmak için aşağıdaki düğmeye basın.
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className="fast-text-action"
                    onClick={handleIhtiyacUret}
                    disabled={ihtiyacLoading}
                  >
                    {ihtiyacLoading ? (
                      <>
                        <Loader2 size={15} className="ui-spin" aria-hidden="true" />
                        <span>Üretiliyor...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw size={15} aria-hidden="true" />
                        <span>{ihtiyacOnerileri.length > 0 ? 'Yeniden Üret' : '10 Cümle Üret'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </section>

            {/* BÖLÜM 3D: KARŞILAŞTIRILACAK ÜRÜN (İSTEĞE BAĞLI) */}
            <section className="fast-card-section fast-card-section--compact" aria-label="Karşılaştırılacak Ürün">
              {!isCompareOpen ? (
                <button
                  type="button"
                  className="fast-compare-trigger"
                  onClick={() => setCompareManualOpen(true)}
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
                      onClick={() => {
                        handleRakipDegis('');
                        setCompareManualOpen(false);
                      }}
                    >
                      {seciliRakipObj ? 'Seçimi Kaldır' : 'Vazgeç'}
                    </button>
                  </div>

                  <SearchableSelect
                    sheetTitle="Karşılaştırılacak Ürün"
                    multilineTrigger
                    value={seciliRakipId}
                    onChange={handleRakipDegis}
                    options={rakipOptions}
                    placeholder={
                      aktifSikayetBolgesi
                        ? `${etiketBolgeAdi(aktifSikayetBolgesi)} alanından ürün seçebilirsiniz...`
                        : 'Karşılaştırmak için ürün seçiniz...'
                    }
                    searchPlaceholder="Ürün adı, marka, form veya barkod ara..."
                    preserveLegacyValue={false}
                  />

                  {aktifSikayetBolgesi && !seciliRakipObj && (
                    <p className="fast-compare-caption">
                      Aktif kullanım alanı: <strong>{etiketBolgeAdi(aktifSikayetBolgesi)}</strong> ({rakipOptions.length} eşleşen ürün)
                    </p>
                  )}
                  {seciliRakipObj && (
                    <p className="fast-compare-caption">
                      {seciliRakipObj.urun_sinifi === 'tibbi_cihaz' ? 'Tıbbi Cihaz' : 'Takviye Edici Gıda'}
                      {seciliRakipObj.farmasotik_form ? ` · ${seciliRakipObj.farmasotik_form}` : ''}
                      {seciliRakipObj.ana_firma ? ` — ${seciliRakipObj.ana_firma}` : ''}
                    </p>
                  )}
                </div>
              )}
            </section>
          </>
        )}
      </Accordion>

      <Accordion
        variant="step"
        stepLabel="Adım 04"
        icon={Mic}
        badgeTone="blue"
        title="Stil Bazlı CPR"
        subtitle="Farklı öğrenme stillerine göre CPR'larınızı oluşturabilirsiniz."
        defaultOpen={true}
        counterBadge={`${visibleStyles.length} stil`}
      >
        <section className="fast-card-section">
          {!kartAcik && (
            <WarningBanner message="Önce ürün, kullanım amacı, danışan cümlesi ve öğrenme stili seçiniz." />
          )}

          <div className="fast-cpr-stack">
            {visibleStyles.map(style => (
              <StyleCard
                key={style.id}
                style={style}
                isActive={kartAcik}
                cprText={cprTexts[style.id] || ''}
                pubmedKanitlari={cprMetaByStyle?.[style.id]?.pubmed_kanitlari || []}
                pubmedKanitDuzeyi={cprMetaByStyle?.[style.id]?.pubmed_kanit_duzeyi || ''}
                kanitEtiketModu="teg"
                altLitState={altLitByStyle?.[style.id] || null}
                onAlternatifLiteratur={() => handleAlternatifLiteratur(style.id)}
                onLiteraturSec={idx => handleLiteraturSec(style.id, idx)}
                onCprBuCalismaylaYenile={() => handleCprBuCalismaylaYenile(style.id)}
                isLoading={loading[style.id]}
                btnState={btnState[style.id]}
                onConvert={() => runConvertGeneration(style.id)}
                onSave={() => handleSaveAndDownload(style.id)}
                isSaving={savingStyle === style.id}
                audioState={audioState[style.id]}
                onToggleAudio={voiceKey => handleToggleAudio(style.id, voiceKey)}
              />
            ))}
          </div>
        </section>

        <FeedbackModal
          isOpen={modal.open}
          styleId={modal.styleId}
          onClose={closeModal}
          onSend={handleModalGonder}
          selectedReasons={seciliNedenler}
          onToggleReason={toggleNeden}
          isLoading={modalLoading}
        />
      </Accordion>
    </>
  );
}
