import { supabase } from '@/lib/supabase';
import { requireAuth } from '@/lib/auth';
import { cozumleTegFeedbackUrunAdlari } from '@/lib/tegRaporHelper';

function toTR(dateStr) {
  const d = new Date(dateStr);
  return new Date(d.getTime() + 3 * 60 * 60 * 1000);
}

function getDateRange(filtre) {
  const now   = new Date();
  const nowTR = toTR(now.toISOString());
  const bugun = new Date(Date.UTC(nowTR.getUTCFullYear(), nowTR.getUTCMonth(), nowTR.getUTCDate()));

  let start, end, sub;

  switch (filtre) {
    case 'gunluk': {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      start = new Date(dun); start.setUTCHours(0, 0, 0, 0); start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(dun); end.setUTCHours(23, 59, 59, 999); end = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'dün';
      break;
    }
    case 'haftalik': {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      const gun  = dun.getUTCDay();
      const fark = gun === 0 ? 6 : gun - 1;
      start = new Date(dun);
      start.setUTCDate(dun.getUTCDate() - fark);
      start.setUTCHours(0, 0, 0, 0);
      start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(dun); end.setUTCHours(23, 59, 59, 999); end = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'bu hafta';
      break;
    }
    case 'aylik': {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      start = new Date(Date.UTC(dun.getUTCFullYear(), dun.getUTCMonth(), 1, 0, 0, 0, 0));
      start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(dun); end.setUTCHours(23, 59, 59, 999); end = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'bu ay';
      break;
    }
    case '3aylik': {
      const mevcutDonem = Math.floor(nowTR.getUTCMonth() / 3);
      if (mevcutDonem === 0) {
        start = new Date(Date.UTC(nowTR.getUTCFullYear() - 1, 9, 1, 0, 0, 0, 0));
        end   = new Date(Date.UTC(nowTR.getUTCFullYear() - 1, 11, 31, 23, 59, 59, 999));
      } else {
        start = new Date(Date.UTC(nowTR.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
        end   = new Date(Date.UTC(nowTR.getUTCFullYear(), mevcutDonem * 3, 0, 23, 59, 59, 999));
      }
      start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'son dönemler';
      break;
    }
    case 'yillik': {
      const oncekiAy = nowTR.getUTCMonth() - 1;
      if (oncekiAy < 0) {
        start = new Date(Date.UTC(nowTR.getUTCFullYear() - 1, 0, 1, 0, 0, 0, 0));
        end   = new Date(Date.UTC(nowTR.getUTCFullYear() - 1, 11, 31, 23, 59, 59, 999));
      } else {
        start = new Date(Date.UTC(nowTR.getUTCFullYear(), 0, 1, 0, 0, 0, 0));
        end   = new Date(Date.UTC(nowTR.getUTCFullYear(), oncekiAy + 1, 0, 23, 59, 59, 999));
      }
      start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'bu yıl';
      break;
    }
    default: {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      start = new Date(dun); start.setUTCHours(0, 0, 0, 0); start = new Date(start.getTime() - 3 * 60 * 60 * 1000);
      end   = new Date(dun); end.setUTCHours(23, 59, 59, 999); end = new Date(end.getTime() - 3 * 60 * 60 * 1000);
      sub   = 'dün';
    }
  }

  return { start: start.toISOString(), end: end.toISOString(), sub };
}

function getTrendLabels(filtre) {
  const now   = new Date();
  const nowTR = toTR(now.toISOString());
  const bugun = new Date(Date.UTC(nowTR.getUTCFullYear(), nowTR.getUTCMonth(), nowTR.getUTCDate()));

  switch (filtre) {
    case 'gunluk':
      return ['08:00','10:00','12:00','14:00','16:00','18:00'];
    case 'haftalik': {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      const gunSirasi = dun.getUTCDay() === 0 ? 6 : dun.getUTCDay() - 1;
      return ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'].slice(0, gunSirasi + 1);
    }
    case 'aylik': {
      const dun = new Date(bugun);
      dun.setUTCDate(dun.getUTCDate() - 1);
      const haftaSayisi = Math.ceil(dun.getUTCDate() / 7);
      const labels = [];
      for (let i = 1; i <= haftaSayisi; i++) labels.push(`Hf${i}`);
      return labels;
    }
    case '3aylik': {
      const mevcutDonem = Math.floor(nowTR.getUTCMonth() / 3);
      if (mevcutDonem === 0) return ['4. Dönem'];
      const labels = [];
      for (let i = 0; i < mevcutDonem; i++) labels.push(`${i + 1}. Dönem`);
      return labels;
    }
    case 'yillik': {
      const tumAylar = ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
      const oncekiAy = nowTR.getUTCMonth() - 1;
      if (oncekiAy < 0) return tumAylar;
      return tumAylar.slice(0, oncekiAy + 1);
    }
    default:
      return ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
  }
}

function getTrendKey(filtre, dateStr) {
  const trDate = toTR(dateStr);
  switch (filtre) {
    case 'gunluk': {
      const h    = trDate.getUTCHours();
      const slot = Math.floor(h / 2) * 2;
      return `${String(slot).padStart(2, '0')}:00`;
    }
    case 'haftalik':
      return ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'][trDate.getUTCDay() === 0 ? 6 : trDate.getUTCDay() - 1];
    case 'aylik':
      return `Hf${Math.ceil(trDate.getUTCDate() / 7)}`;
    case '3aylik':
      return `${Math.floor(trDate.getUTCMonth() / 3) + 1}. Dönem`;
    case 'yillik':
      return ['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'][trDate.getUTCMonth()];
    default:
      return ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'][trDate.getUTCDay() === 0 ? 6 : trDate.getUTCDay() - 1];
  }
}

function buildTrend(filtre, feedbacks) {
  const labels = getTrendLabels(filtre);
  const map    = {};
  labels.forEach(l => { map[l] = { u: 0, a: 0 }; });
  feedbacks.forEach(fb => {
    const key = getTrendKey(filtre, fb.created_at);
    if (map[key] !== undefined) {
      map[key].u++;
      if (fb.arsivlendi) map[key].a++;
    }
  });
  return {
    labels,
    u: labels.map(l => map[l].u),
    a: labels.map(l => map[l].a),
  };
}

function buildNedenler(feedbacks) {
  const SYS_KEYS = [
    'cpr_stile_uygun_degil',
    'cpr_klise',
    'cpr_cok_uzun',
    'cpr_cok_kisa',
    'hasta_sesi_yansimaadi',
  ];
  const USR_KEYS = [
    'yanlis_claim',
    'yanlis_stil',
    'yanlis_urun',
    'rakip_hatali',
  ];

  const map = {};
  feedbacks
    .filter(fb => !fb.arsivlendi && fb.nedenler)
    .forEach(fb => { fb.nedenler.forEach(n => { map[n] = (map[n] || 0) + 1; }); });

  const toplamSys = SYS_KEYS.reduce((s, k) => s + (map[k] || 0), 0);
  const toplamUsr = USR_KEYS.reduce((s, k) => s + (map[k] || 0), 0);

  return {
    sys: SYS_KEYS.map(k => toplamSys > 0 ? Math.round((map[k] || 0) / toplamSys * 100) : 0),
    usr: USR_KEYS.map(k => toplamUsr > 0 ? Math.round((map[k] || 0) / toplamUsr * 100) : 0),
  };
}

function buildClaimDetay(feedbacks, urunMap, tegFbMap = {}) {
  const map = {};

  feedbacks.forEach(f => {
    if (!f.claim) return;
    const urunAdi = (f.urun_id ? urunMap[f.urun_id] : tegFbMap[f.id]) || 'Bilinmiyor';
    const stil    = f.stil || 'bilinmiyor';
    const key     = `${urunAdi}__${stil}__${f.claim}`;

    if (!map[key]) {
      map[key] = { urun: urunAdi, stil, claim: f.claim, adet: 0 };
    }
    map[key].adet++;
  });

  return Object.values(map).sort((a, b) => b.adet - a.adet);
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] });
    if (!auth.ok) return auth.response;

    const { searchParams } = new URL(request.url);
    const filtre           = searchParams.get('filtre') || 'gunluk';
    const istekKullaniciId = searchParams.get('kullanici_id');

    if (auth.user.rol === 'kullanici' && istekKullaniciId && istekKullaniciId !== auth.user.kullanici_id) {
      return Response.json({ success: false, error: 'Başka bir kullanıcının raporuna erişemezsiniz' }, { status: 403 });
    }

    if (auth.user.rol === 'yonetici' && istekKullaniciId && istekKullaniciId !== auth.user.kullanici_id) {
      const { data: hedefKul } = await supabase
        .from('kullanicilar')
        .select('id, firma_id')
        .eq('id', istekKullaniciId)
        .single();
      if (!hedefKul || hedefKul.firma_id !== auth.user.firma_id) {
        return Response.json({ success: false, error: 'Başka bir firmanın kullanıcı raporuna erişemezsiniz' }, { status: 403 });
      }
    }

    const kullanici_id = auth.user.rol === 'kullanici'
      ? auth.user.kullanici_id
      : (istekKullaniciId || auth.user.kullanici_id);

    if (!kullanici_id) {
      return Response.json({ success: false, error: 'kullanici_id zorunlu' }, { status: 400 });
    }

    const { start, end, sub } = getDateRange(filtre);

    const { data: feedbacks, error: fbError } = await supabase
      .from('cpr_feedback')
      .select('id, urun_id, stil, claim, arsivlendi, nedenler, created_at')
      .eq('kullanici_id', kullanici_id)
      .gte('created_at', start)
      .lte('created_at', end);
    if (fbError) throw fbError;

    const fb         = feedbacks || [];
    const uretilen   = fb.length;
    const arsivlenen = fb.filter(f => f.arsivlendi).length;

    const { data: urunler, error: urunError } = await supabase
      .from('urunler').select('id, urun_adi');
    if (urunError) throw urunError;

    const urunMap = {};
    (urunler || []).forEach(u => { urunMap[u.id] = u.urun_adi; });
    const tegFbMap = await cozumleTegFeedbackUrunAdlari(fb);

    // Ürün bazlı kullanım
    const urunSayiMap = {};
    fb.forEach(f => {
      const ad = (f.urun_id ? urunMap[f.urun_id] : tegFbMap[f.id]) || 'Bilinmiyor';
      urunSayiMap[ad] = (urunSayiMap[ad] || 0) + 1;
    });
    const toplamUrun  = fb.length;
    const urunSirali  = Object.entries(urunSayiMap).sort((a, b) => b[1] - a[1]);
    const urun        = urunSirali.map(([, adet]) => toplamUrun > 0 ? Math.round(adet / toplamUrun * 100) : 0);
    const urun_adlari = urunSirali.map(([ad]) => ad);
    const urun_adet   = urunSirali.map(([, adet]) => adet);

    // Ürün bazlı stil dağılımı
    const urunStilMap = {};
    fb.forEach(f => {
      const ad = (f.urun_id ? urunMap[f.urun_id] : tegFbMap[f.id]) || 'Bilinmiyor';
      if (!urunStilMap[ad]) urunStilMap[ad] = {};
      urunStilMap[ad][f.stil] = (urunStilMap[ad][f.stil] || 0) + 1;
    });

    const STIL_SIRA = ['pragmatist', 'activist', 'theorist', 'reflector'];
    const urun_stil = urun_adlari.map(ad => {
      const stilMap  = urunStilMap[ad] || {};
      const toplam   = Object.values(stilMap).reduce((s, v) => s + v, 0);
      return STIL_SIRA.map(s => toplam > 0 ? Math.round((stilMap[s] || 0) / toplam * 100) : 0);
    });

    // Genel stil dağılımı
    const stilSayiMap = {};
    fb.forEach(f => { stilSayiMap[f.stil] = (stilSayiMap[f.stil] || 0) + 1; });
    const toplamStil = fb.length;
    const stil = STIL_SIRA
      .filter(s => stilSayiMap[s])
      .map(s => toplamStil > 0 ? Math.round(stilSayiMap[s] / toplamStil * 100) : 0);

    // Claim detay (ürün + stil + claim + adet)
    const claim_detay = buildClaimDetay(fb, urunMap, tegFbMap);

    // Eski claim yapısı (geriye dönük uyumluluk)
    const claimSayiMap = {};
    fb.forEach(f => {
      if (f.claim) claimSayiMap[f.claim] = (claimSayiMap[f.claim] || 0) + 1;
    });
    const toplamClaim  = fb.length;
    const claimSirali  = Object.entries(claimSayiMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const claim        = claimSirali.map(([, adet]) => toplamClaim > 0 ? Math.round(adet / toplamClaim * 100) : 0);
    const claim_adlari = claimSirali.map(([ad]) => ad);

    const trend    = buildTrend(filtre, fb);
    const nedenler = buildNedenler(fb);

    return Response.json({
      success: true,
      sub,
      uretilen,
      arsivlenen,
      urun,
      urun_adlari,
      urun_adet,
      urun_stil,
      stil,
      claim,
      claim_adlari,
      claim_detay,
      trend,
      fb: nedenler,
    });

  } catch (err) {
    console.error('Rapor kullanıcı hatası:', err);
    return Response.json({ success: false, error: err.message }, { status: 500 });
  }
}