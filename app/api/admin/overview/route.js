import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { okuAdminAudit } from '@/lib/adminAudit'
import { cozumleTegFeedbackUrunAdlari } from '@/lib/tegRaporHelper'

const SYS_NEDENLER = [
  { key: 'cpr_stile_uygun_degil', label: 'Stile uyumsuzluk' },
  { key: 'cpr_klise', label: 'Klişe anlatım' },
  { key: 'cpr_cok_uzun', label: 'Çok uzun metin' },
  { key: 'cpr_cok_kisa', label: 'Çok kısa metin' },
  { key: 'hasta_sesi_yansimaadi', label: 'Hasta sesinin yansımaması' },
]

const USR_NEDENLER = [
  { key: 'yanlis_urun', label: 'Yanlış ürün seçimi' },
  { key: 'yanlis_claim', label: 'Yanlış yakınma / claim seçimi' },
  { key: 'yanlis_stil', label: 'Yanlış öğrenme stili seçimi' },
  { key: 'rakip_hatali', label: 'Hatalı rakip bilgisi' },
]

const STIL_ETIKETLER = [
  { key: 'reflector', label: 'Reflector' },
  { key: 'pragmatist', label: 'Pragmatist' },
  { key: 'theorist', label: 'Theorist' },
  { key: 'activist', label: 'Activist' },
]

function toTR(dateInput) {
  const d = new Date(dateInput)
  return new Date(d.getTime() + 3 * 60 * 60 * 1000)
}

function hesaplaDonemAraligi(filtre) {
  const simdi = new Date()
  const simdiTR = toTR(simdi.toISOString())
  const yil = simdiTR.getUTCFullYear()
  const ay = simdiTR.getUTCMonth()
  const gun = simdiTR.getUTCDate()

  let basTR
  let donemEtiketi = 'Bu ay'

  switch (filtre) {
    case 'gunluk': {
      basTR = new Date(Date.UTC(yil, ay, gun, 0, 0, 0, 0))
      donemEtiketi = 'Bugün'
      break
    }
    case 'haftalik': {
      const haftaninGunu = simdiTR.getUTCDay()
      const pztFarki = haftaninGunu === 0 ? 6 : haftaninGunu - 1
      basTR = new Date(Date.UTC(yil, ay, gun - pztFarki, 0, 0, 0, 0))
      donemEtiketi = 'Bu hafta'
      break
    }
    case '3aylik': {
      basTR = new Date(Date.UTC(yil, ay - 2, 1, 0, 0, 0, 0))
      donemEtiketi = 'Son 3 ay'
      break
    }
    case 'yillik': {
      basTR = new Date(Date.UTC(yil, 0, 1, 0, 0, 0, 0))
      donemEtiketi = `${yil} yılı`
      break
    }
    case 'aylik':
    default: {
      basTR = new Date(Date.UTC(yil, ay, 1, 0, 0, 0, 0))
      const aylar = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
      donemEtiketi = `${aylar[ay]} ${yil}`
      break
    }
  }

  const startUtc = new Date(basTR.getTime() - 3 * 60 * 60 * 1000)
  return {
    start: startUtc.toISOString(),
    end: simdi.toISOString(),
    donemEtiketi,
    simdiTR,
  }
}

function olusturTrendSerisi(filtre, feedbacks, simdiTR) {
  const aylarKisa = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
  let labels = []

  if (filtre === 'gunluk') {
    labels = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00']
  } else if (filtre === 'haftalik') {
    labels = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
  } else if (filtre === '3aylik') {
    const buAy = simdiTR.getUTCMonth()
    labels = [
      aylarKisa[(buAy + 10) % 12],
      aylarKisa[(buAy + 11) % 12],
      aylarKisa[buAy],
    ]
  } else if (filtre === 'yillik') {
    labels = aylarKisa.slice(0, simdiTR.getUTCMonth() + 1)
  } else {
    labels = ['1–5', '6–10', '11–15', '16–20', '21–25', '26–31']
  }

  const kova = {}
  for (const l of labels) kova[l] = { u: 0, a: 0 }

  for (const fb of feedbacks) {
    const tr = toTR(fb.created_at)
    let key = ''
    if (filtre === 'gunluk') {
      const h = tr.getUTCHours()
      const slot = Math.min(20, Math.max(8, Math.floor(h / 2) * 2))
      key = `${String(slot).padStart(2, '0')}:00`
    } else if (filtre === 'haftalik') {
      const d = tr.getUTCDay()
      key = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'][d === 0 ? 6 : d - 1]
    } else if (filtre === '3aylik' || filtre === 'yillik') {
      key = aylarKisa[tr.getUTCMonth()]
    } else {
      const g = tr.getUTCDate()
      if (g <= 5) key = '1–5'
      else if (g <= 10) key = '6–10'
      else if (g <= 15) key = '11–15'
      else if (g <= 20) key = '16–20'
      else if (g <= 25) key = '21–25'
      else key = '26–31'
    }

    if (kova[key]) {
      kova[key].u += 1
      if (fb.arsivlendi) kova[key].a += 1
    }
  }

  return {
    labels,
    uretilen: labels.map(l => kova[l].u),
    arsivlenen: labels.map(l => kova[l].a),
  }
}

function goreceliZaman(tarihStr) {
  if (!tarihStr) return 'Henüz işlem yok'
  const t = new Date(tarihStr)
  if (Number.isNaN(t.getTime())) return '—'
  const simdi = new Date()
  const farkMs = simdi - t
  const farkSaat = Math.floor(farkMs / (1000 * 60 * 60))
  const saatStr = t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })

  if (farkSaat < 24 && toTR(simdi).getUTCDate() === toTR(t).getUTCDate()) {
    return `Bugün, ${saatStr}`
  }
  const farkGun = Math.floor(farkMs / (1000 * 60 * 60 * 24))
  if (farkGun <= 1) return `Dün, ${saatStr}`
  if (farkGun < 7) return `${farkGun} gün önce`
  return t.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
}

async function tumTabloyuSayfaliOku(tablo, kolonlar, ekFiltre = null) {
  const tumu = []
  const boyut = 1000
  let bas = 0
  while (true) {
    let q = supabase.from(tablo).select(kolonlar).range(bas, bas + boyut - 1)
    if (ekFiltre) q = ekFiltre(q)
    const { data, error } = await q
    if (error) throw error
    const parca = data || []
    tumu.push(...parca)
    if (parca.length < boyut) break
    bas += boyut
  }
  return tumu
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const isAdmin = auth.user.rol === 'admin'
    const kisitliFirmaId = isAdmin ? null : auth.user.firma_id

    const { searchParams } = new URL(request.url)
    const yapi = searchParams.get('yapi') === 'teg' ? 'teg' : 'med'
    const filtre = searchParams.get('filtre') || 'aylik'
    const { start, end, donemEtiketi, simdiTR } = hesaplaDonemAraligi(filtre)

    const [
      firmalar,
      kullanicilar,
      ilacOzetSatirlari,
      tegOzetSatirlari,
      donemFeedbacks,
      sonTegGuncel,
    ] = await Promise.all([
      tumTabloyuSayfaliOku(
        'firmalar',
        'id, firma_kodu, firma_adi, aktif, beseri_aktif, teg_aktif',
        kisitliFirmaId ? q => q.eq('id', kisitliFirmaId) : null
      ),
      tumTabloyuSayfaliOku(
        'kullanicilar',
        'id, ad_soyad, rol, firma_id, aktif, created_at',
        kisitliFirmaId ? q => q.eq('firma_id', kisitliFirmaId) : null
      ),
      tumTabloyuSayfaliOku(
        'urunler',
        'id, urun_adi, firma_id, aktif, kub_adresi, ozellikler, atc_kodu_4',
        kisitliFirmaId ? q => q.eq('firma_id', kisitliFirmaId) : null
      ),
      tumTabloyuSayfaliOku(
        'teg_urunler',
        'id, urun_adi, firma_id, aktif, bilesenler, mevzuat_uyarisi',
        kisitliFirmaId ? q => q.eq('firma_id', kisitliFirmaId) : null
      ),
      tumTabloyuSayfaliOku(
        'cpr_feedback',
        'id, firma_id, kullanici_id, urun_id, stil, claim, arsivlendi, nedenler, created_at',
        q => {
          let sorgu = q.gte('created_at', start).lte('created_at', end)
          if (kisitliFirmaId) sorgu = sorgu.eq('firma_id', kisitliFirmaId)
          return yapi === 'med' ? sorgu.not('urun_id', 'is', null) : sorgu.is('urun_id', null)
        }
      ),
      supabase
        .from('teg_urunler')
        .select('updated_at')
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    const firmaMap = new Map()
    for (const f of firmalar) firmaMap.set(f.id, f)

    const ilacAdMap = new Map()
    let medTanitimda = 0
    let medHazirKart = 0
    let medIncelemeKart = 0
    for (const u of ilacOzetSatirlari) {
      ilacAdMap.set(u.id, u.urun_adi)
      const f = firmaMap.get(u.firma_id)
      const promotable = Boolean(f?.aktif && f?.beseri_aktif !== false)
      if (promotable && u.aktif) medTanitimda += 1
      const ozellikVar = Array.isArray(u.ozellikler) && u.ozellikler.length > 0
      if (ozellikVar && u.atc_kodu_4) medHazirKart += 1
      else if (ozellikVar && !u.atc_kodu_4) medIncelemeKart += 1
    }

    let tegTanitimda = 0
    let tegHazirKart = 0
    let tegUyariliKart = 0
    for (const t of tegOzetSatirlari) {
      const f = firmaMap.get(t.firma_id)
      const promotable = Boolean(f?.aktif && f?.teg_aktif)
      if (promotable && t.aktif) tegTanitimda += 1
      const bilesenVar = Array.isArray(t.bilesenler) && t.bilesenler.length > 0
      const uyariVar = Boolean(String(t.mevzuat_uyarisi || '').trim())
      if (uyariVar) tegUyariliKart += 1
      else if (bilesenVar) tegHazirKart += 1
    }

    const medFirmalar = firmalar.filter(f => f.beseri_aktif !== false)
    const tegFirmalar = firmalar.filter(f => Boolean(f.teg_aktif))

    const sonTegTarih = sonTegGuncel?.data?.updated_at
      ? new Date(sonTegGuncel.data.updated_at).toLocaleString('tr-TR', {
          dateStyle: 'short',
          timeStyle: 'short',
          timeZone: 'Europe/Istanbul',
        })
      : '27.12.2026'

    const yapilar = {
      med: {
        anlasmali_firma: medFirmalar.filter(f => f.aktif).length,
        toplam_firma: medFirmalar.length,
        katalog_urunu: ilacOzetSatirlari.length,
        tanitimda_urun: medTanitimda,
        hazir_kart: medHazirKart,
        inceleme_kart: medIncelemeKart,
        islem_bekleyen_kart: Math.max(0, ilacOzetSatirlari.length - medHazirKart),
        son_guncelleme: 'TİTCK Ruhsatlı İlaç Listesi',
      },
      teg: {
        anlasmali_firma: tegFirmalar.filter(f => f.aktif).length,
        toplam_firma: tegFirmalar.length,
        katalog_urunu: tegOzetSatirlari.length,
        tanitimda_urun: tegTanitimda,
        hazir_kart: tegHazirKart,
        inceleme_kart: tegUyariliKart,
        islem_bekleyen_kart: Math.max(0, tegOzetSatirlari.length - tegHazirKart),
        son_guncelleme: sonTegTarih,
      },
    }

    // Seçili yapıya ait anlaşmalı firmalar ve kullanıcılar
    const yapiFirmalar = yapi === 'med' ? medFirmalar : tegFirmalar
    const anlasmaliYapiFirmalari = yapiFirmalar.filter(f => f.aktif)
    const anlasmaliFirmaIdSet = new Set(anlasmaliYapiFirmalari.map(f => f.id))

    const mumessillerByFirma = new Map()
    for (const k of kullanicilar) {
      if (k.rol === 'kullanici' && k.firma_id) {
        mumessillerByFirma.set(k.firma_id, (mumessillerByFirma.get(k.firma_id) || 0) + (k.aktif ? 1 : 0))
      }
    }

    const sahaEkibiSayisi = anlasmaliYapiFirmalari.reduce(
      (toplam, f) => toplam + (mumessillerByFirma.get(f.id) || 0),
      0
    )

    const uretilen = donemFeedbacks.length
    const arsivlenen = donemFeedbacks.filter(f => f.arsivlendi).length
    const kabulOrani = uretilen > 0 ? Math.round((arsivlenen / uretilen) * 100) : 0

    // Trend serisi
    const trend = olusturTrendSerisi(filtre, donemFeedbacks, simdiTR)

    // Kalite denetimi nedenleri (yalnızca arşivlenmeyenler)
    const arsivlenmeyenSayisi = Math.max(0, uretilen - arsivlenen)
    const nedenSayac = {}
    for (const fb of donemFeedbacks) {
      if (!fb.arsivlendi && Array.isArray(fb.nedenler)) {
        for (const n of fb.nedenler) {
          nedenSayac[n] = (nedenSayac[n] || 0) + 1
        }
      }
    }

    const toplamSysBildirim = SYS_NEDENLER.reduce((s, n) => s + (nedenSayac[n.key] || 0), 0)
    const toplamUsrBildirim = USR_NEDENLER.reduce((s, n) => s + (nedenSayac[n.key] || 0), 0)
    const toplamBildirim = toplamSysBildirim + toplamUsrBildirim
    const sysOran = toplamBildirim > 0 ? Math.round((toplamSysBildirim / toplamBildirim) * 100) : 0
    const usrOran = toplamBildirim > 0 ? 100 - sysOran : 0

    const sysDetay = SYS_NEDENLER.map(n => {
      const adet = nedenSayac[n.key] || 0
      return {
        key: n.key,
        label: n.label,
        adet,
        yuzde: toplamSysBildirim > 0 ? Math.round((adet / toplamSysBildirim) * 100) : 0,
      }
    })
    const usrDetay = USR_NEDENLER.map(n => {
      const adet = nedenSayac[n.key] || 0
      return {
        key: n.key,
        label: n.label,
        adet,
        yuzde: toplamUsrBildirim > 0 ? Math.round((adet / toplamUsrBildirim) * 100) : 0,
      }
    })

    // Firma bazlı performans (YALNIZCA seçili yapıdaki anlaşmalı/aktif firmalar)
    const firmaFbMap = new Map()
    for (const fb of donemFeedbacks) {
      if (!fb.firma_id) continue
      if (!firmaFbMap.has(fb.firma_id)) firmaFbMap.set(fb.firma_id, { u: 0, a: 0 })
      const k = firmaFbMap.get(fb.firma_id)
      k.u += 1
      if (fb.arsivlendi) k.a += 1
    }

    const firmaPerformansi = anlasmaliYapiFirmalari
      .map(f => {
        const st = firmaFbMap.get(f.id) || { u: 0, a: 0 }
        const yapilarEtiket = []
        if (f.beseri_aktif !== false) yapilarEtiket.push('med')
        if (f.teg_aktif) yapilarEtiket.push('teg')
        return {
          id: f.id,
          firma_adi: f.firma_adi,
          firma_kodu: f.firma_kodu || '—',
          yapilar: yapilarEtiket,
          saha_ekibi: mumessillerByFirma.get(f.id) || 0,
          uretilen: st.u,
          arsivlenen: st.a,
          kabul_orani: st.u > 0 ? Math.round((st.a / st.u) * 100) : 0,
        }
      })
      .sort((a, b) => b.uretilen - a.uretilen || a.firma_adi.localeCompare(b.firma_adi, 'tr-TR'))

    // Öğrenme stili sıralaması
    const stilSayac = {}
    for (const fb of donemFeedbacks) {
      if (fb.stil) stilSayac[fb.stil] = (stilSayac[fb.stil] || 0) + 1
    }
    const stilDagilimi = STIL_ETIKETLER
      .map(s => ({ stil: s.key, label: s.label, adet: stilSayac[s.key] || 0 }))
      .sort((a, b) => b.adet - a.adet)

    // Hasta şikâyeti / günlük ihtiyaç sıralaması
    const yakinmaSayac = {}
    for (const fb of donemFeedbacks) {
      const m = String(fb.claim || '').trim()
      if (m) yakinmaSayac[m] = (yakinmaSayac[m] || 0) + 1
    }
    const yakinmaDagilimi = Object.entries(yakinmaSayac)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([metin, adet]) => ({ metin, adet }))

    // En çok CPR üretilen ürünler
    const tegAdHaritasi = yapi === 'teg'
      ? await cozumleTegFeedbackUrunAdlari(donemFeedbacks, kisitliFirmaId)
      : {}
    const urunSayac = {}
    for (const fb of donemFeedbacks) {
      const ad = yapi === 'med'
        ? (ilacAdMap.get(fb.urun_id) || 'Diğer İlaç')
        : (tegAdHaritasi[fb.id] || 'TEG Ürünü')
      urunSayac[ad] = (urunSayac[ad] || 0) + 1
    }
    const urunDagilimi = Object.entries(urunSayac)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([urun_adi, adet]) => ({ urun_adi, adet }))

    // Mümessil aktivitesi (seçili yapıya yetkili firmaların mümessilleri)
    const kulFbMap = new Map()
    for (const fb of donemFeedbacks) {
      if (!fb.kullanici_id) continue
      if (!kulFbMap.has(fb.kullanici_id)) kulFbMap.set(fb.kullanici_id, { u: 0, a: 0, son: null })
      const k = kulFbMap.get(fb.kullanici_id)
      k.u += 1
      if (fb.arsivlendi) k.a += 1
      if (!k.son || new Date(fb.created_at) > new Date(k.son)) k.son = fb.created_at
    }

    const yapiFirmaIdSet = new Set(yapiFirmalar.map(f => f.id))
    const mumessilAktivitesi = kullanicilar
      .filter(k => k.rol === 'kullanici' && yapiFirmaIdSet.has(k.firma_id))
      .map(k => {
        const f = firmaMap.get(k.firma_id)
        const st = kulFbMap.get(k.id) || { u: 0, a: 0, son: null }
        const erisimAcik = Boolean(k.aktif && anlasmaliFirmaIdSet.has(k.firma_id))
        return {
          id: k.id,
          ad_soyad: k.ad_soyad,
          firma_adi: f?.firma_adi || '—',
          aktif: Boolean(k.aktif),
          erisim_acik: erisimAcik,
          uretilen: st.u,
          arsivlenen: st.a,
          kabul_orani: st.u > 0 ? Math.round((st.a / st.u) * 100) : 0,
          son_aktivite: goreceliZaman(st.son),
        }
      })
      .sort((a, b) => b.uretilen - a.uretilen || a.ad_soyad.localeCompare(b.ad_soyad, 'tr-TR'))

    // İşlem geçmişi (Denetim izi)
    const denetimIzi = await okuAdminAudit({ yapi, firmaId: kisitliFirmaId, limit: 80 })

    return NextResponse.json({
      success: true,
      yapi,
      filtre,
      yapilar,
      performans: {
        donem_etiketi: donemEtiketi,
        uretilen,
        arsivlenen,
        kabul_orani: kabulOrani,
        saha_ekibi: sahaEkibiSayisi,
        anlasmali_firma: anlasmaliYapiFirmalari.length,
        trend,
        kalite: {
          arsivlenmeyen: arsivlenmeyenSayisi,
          toplam_bildirim: toplamBildirim,
          sys_oran: sysOran,
          usr_oran: usrOran,
          sys_detay: sysDetay,
          usr_detay: usrDetay,
        },
        firma_performansi: firmaPerformansi,
        stil_dagilimi: stilDagilimi,
        yakinma_dagilimi: yakinmaDagilimi,
        urun_dagilimi: urunDagilimi,
        mumessil_aktivitesi: mumessilAktivitesi,
      },
      denetim_izi: denetimIzi.map(d => ({
        ...d,
        zaman_etiketi: goreceliZaman(d.created_at),
      })),
    })
  } catch (err) {
    console.error('Admin overview hatası:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
