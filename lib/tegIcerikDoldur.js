import { supabase } from '@/lib/supabase'
import { tegIcerikOku, tegBilesenNorm } from '@/lib/tegIcerikClient'

const TEG_ALANLARI =
  'id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, kategori_kaynagi, firma_kaynagi, veri_kaynagi, barkod_uyarisi, mevzuat_uyarisi, farmasotik_form, icerik_adresi, bilesenler, ozellikler, yas_ve_kullanim, aktif, updated_at'

const suruyorId = new Map()

function tegIcerikHazirMi(urun) {
  return Array.isArray(urun?.bilesenler) && urun.bilesenler.length > 0
}

function birimDonustur(miktar, kaynakBirim, hedefBirim) {
  if (miktar === null || miktar === undefined || !Number.isFinite(Number(miktar))) return null
  const val = Number(miktar)
  const kb = String(kaynakBirim || '').toLowerCase().replace('mcg', 'µg').replace('ug', 'µg').trim()
  const hb = String(hedefBirim || '').toLowerCase().replace('mcg', 'µg').replace('ug', 'µg').trim()

  if (!kb || !hb || kb === hb) return val
  if (kb === 'iu' && hb === 'µg') return Number((val * 0.025).toFixed(3)) // Vitamin D: 1 IU = 0.025 µg
  if (kb === 'mg' && hb === 'µg') return val * 1000
  if (kb === 'µg' && hb === 'mg') return val / 1000
  if (kb === 'g' && hb === 'mg') return val * 1000
  if (kb === 'mg' && hb === 'g') return val / 1000
  return null
}

/**
 * Okunan bileşenleri DB'deki resmi teg_saglik_beyanlari ve teg_kisitli_maddeler ile deterministik eşleştirir.
 */
export function eslestirMevzuatVeBeyanlar({ bilesenler = [], saglikBeyanlari = [], kisitliMaddeler = [], gunlukDoz = '' }) {
  const normSet = new Set()
  const bilesenByNorm = new Map()

  for (const b of bilesenler) {
    const norm = b.bilesen_norm || tegBilesenNorm(b.ad, b.kimyasal_form)
    if (!norm) continue
    normSet.add(norm)
    if (!bilesenByNorm.has(norm)) bilesenByNorm.set(norm, [])
    bilesenByNorm.get(norm).push(b)
  }

  // Eğer hem EPA hem DHA ayrı ayrı gelmişse "epa-dha" kalp beyanını da aç
  if (normSet.has('epa') && normSet.has('dha')) {
    normSet.add('epa-dha')
  }

  // 1) TİTCK resmi sağlık beyanları (her beyan ayrı satır; birleştirilmez)
  const eslesenBeyanlar = []
  const gorulenMetin = new Set()
  for (const sb of saglikBeyanlari) {
    if (!sb.aktif) continue
    if (!normSet.has(sb.bilesen_norm)) continue
    if (gorulenMetin.has(sb.beyan_metni)) continue

    // BRD eşik kontrolü (biliniyorsa ve %15 altındaysa ekleme)
    const ilgiliBilesenler = bilesenByNorm.get(sb.bilesen_norm) || []
    const brdBiliniyor = ilgiliBilesenler.some(b => typeof b.brd_yuzde === 'number' && Number.isFinite(b.brd_yuzde))
    if (sb.min_brd_yuzde && brdBiliniyor) {
      const enYuksekBrd = Math.max(...ilgiliBilesenler.map(b => (typeof b.brd_yuzde === 'number' ? b.brd_yuzde : 0)))
      if (enYuksekBrd < Number(sb.min_brd_yuzde)) continue
    }

    gorulenMetin.add(sb.beyan_metni)
    eslesenBeyanlar.push({
      saglik_beyani_id: sb.id,
      beyan_metni: sb.beyan_metni,
      pozoloji: gunlukDoz || 'Etiket üzerinde belirtilen günlük alım dozu esas alınır.',
    })
  }

  // 2) Tarım Bakanlığı günlük üst limitler ve özel statü uyarıları
  const mevzuatKontrolleri = []
  const bulunanUyarilar = []
  const kmMap = new Map()
  for (const km of kisitliMaddeler) {
    if (km.aktif) kmMap.set(km.bilesen_norm, km)
  }

  for (const norm of normSet) {
    const km = kmMap.get(norm)
    if (!km) continue

    const ilgili = bilesenByNorm.get(norm) || []
    const ilkBilesen = ilgili[0]
    const donusenMiktar =
      ilkBilesen && km.limit_birim
        ? birimDonustur(ilkBilesen.miktar, ilkBilesen.birim, km.limit_birim)
        : null

    let asimNotu = ''
    if (donusenMiktar !== null && km.max_11_ustu !== null && donusenMiktar > Number(km.max_11_ustu)) {
      asimNotu = `Günlük porsiyon (${donusenMiktar} ${km.limit_birim}) 11+ yaş TEG üst limitini (${km.max_11_ustu} ${km.limit_birim}) aşıyor.`
    } else if (donusenMiktar !== null && km.max_4_10_yas !== null && donusenMiktar > Number(km.max_4_10_yas)) {
      asimNotu = `4–10 yaş üst limiti (${km.max_4_10_yas} ${km.limit_birim}) aşıldığı için 11 yaş ve üzeri için değerlendirilir.`
    }

    if (km.durum === 'teg_kapsam_disi' && km.uyari_metni) {
      bulunanUyarilar.push(km.uyari_metni)
    } else if (km.durum === 'kosullu' && km.uyari_metni && km.yas_alt_siniri && km.yas_alt_siniri >= 18) {
      bulunanUyarilar.push(km.uyari_metni)
    }

    if (km.durum !== 'izinli' || asimNotu || km.yas_alt_siniri > 4) {
      mevzuatKontrolleri.push({
        bilesen: km.bilesen_adi,
        durum: km.durum,
        yas_alt_siniri: km.yas_alt_siniri,
        max_4_10_yas: km.max_4_10_yas,
        max_11_ustu: km.max_11_ustu,
        limit_birim: km.limit_birim,
        uyari: asimNotu || km.uyari_metni || '',
      })
    }
  }

  return {
    eslesenBeyanlar,
    mevzuatKontrolleri,
    ekMevzuatUyarisi: Array.from(new Set(bulunanUyarilar)).join(' | '),
  }
}

async function getirTegBeyanlari(tegUrunId) {
  const { data, error } = await supabase
    .from('teg_urun_beyanlari')
    .select('id, sira, saglik_beyani_id, beyan_metni, pozoloji')
    .eq('teg_urun_id', tegUrunId)
    .order('sira', { ascending: true })
  if (error) return []
  return data || []
}

async function calistirTegOkuma(urun, { yenidenOku = false } = {}) {
  const okunan = await tegIcerikOku({
    barkod: urun.barkod,
    urun_adi: urun.urun_adi,
    marka: urun.marka,
    ana_firma: urun.ana_firma,
    farmasotik_form: urun.farmasotik_form,
    yenidenOku,
  })

  if (!okunan) {
    const mevcutBeyanlar = await getirTegBeyanlari(urun.id)
    return {
      bulundu: false,
      kaynak: 'bulunamadi',
      urun: {
        ...urun,
        beyanlar: mevcutBeyanlar,
        icerik_hazir: tegIcerikHazirMi(urun),
        icerik_bulunamadi: true,
      },
    }
  }

  const [{ data: saglikBeyanlari }, { data: kisitliMaddeler }] = await Promise.all([
    supabase.from('teg_saglik_beyanlari').select('*').eq('aktif', true),
    supabase.from('teg_kisitli_maddeler').select('*').eq('aktif', true),
  ])

  const { eslesenBeyanlar, mevzuatKontrolleri, ekMevzuatUyarisi } = eslestirMevzuatVeBeyanlar({
    bilesenler: okunan.bilesenler,
    saglikBeyanlari: saglikBeyanlari || [],
    kisitliMaddeler: kisitliMaddeler || [],
    gunlukDoz: okunan.yas_ve_kullanim?.gunluk_doz || '',
  })

  const birlesikUyarilar = [urun.mevzuat_uyarisi, ekMevzuatUyarisi]
    .filter(Boolean)
    .flatMap(s => String(s).split('|').map(x => x.trim()).filter(Boolean))
  const tekilUyarilar = Array.from(new Set(birlesikUyarilar)).join(' | ')

  const guncelAlanlar = {
    farmasotik_form: urun.farmasotik_form || okunan.form || '',
    icerik_adresi: okunan.kaynak,
    bilesenler: okunan.bilesenler,
    ozellikler: okunan.ozellikler,
    yas_ve_kullanim: {
      ...okunan.yas_ve_kullanim,
      mevzuat_kontrolleri: mevzuatKontrolleri,
    },
    mevzuat_uyarisi: tekilUyarilar,
    updated_at: new Date().toISOString(),
  }

  const { data: guncellenen, error } = await supabase
    .from('teg_urunler')
    .update(guncelAlanlar)
    .eq('id', urun.id)
    .select(TEG_ALANLARI)
    .single()
  if (error) throw error

  // Resmi beyan eşleşmelerini yenile
  await supabase.from('teg_urun_beyanlari').delete().eq('teg_urun_id', urun.id)
  if (eslesenBeyanlar.length > 0) {
    const satirlar = eslesenBeyanlar.map((b, idx) => ({
      teg_urun_id: urun.id,
      sira: idx + 1,
      saglik_beyani_id: b.saglik_beyani_id,
      beyan_metni: b.beyan_metni,
      pozoloji: b.pozoloji,
    }))
    const { error: insErr } = await supabase.from('teg_urun_beyanlari').insert(satirlar)
    if (insErr) throw insErr
  }

  const beyanlar = await getirTegBeyanlari(urun.id)
  return {
    bulundu: true,
    kaynak: 'web',
    urun: {
      ...guncellenen,
      beyanlar,
      icerik_hazir: true,
      bilesen_sayisi: Array.isArray(guncellenen.bilesenler) ? guncellenen.bilesenler.length : 0,
      ozellik_sayisi: Array.isArray(guncellenen.ozellikler) ? guncellenen.ozellikler.length : 0,
    },
  }
}

/**
 * ID'ye göre TEG ürününün içerik kartını getirir; DB'de boşsa bir kez açık kaynaktan okuyup kalıcı kaydeder.
 */
export async function tegUrunIcerikDoldur(tegUrunId, { yenidenOku = false, yalnizOku = false } = {}) {
  if (!tegUrunId) return null

  const { data: urun, error } = await supabase
    .from('teg_urunler')
    .select(TEG_ALANLARI)
    .eq('id', tegUrunId)
    .single()

  if (error || !urun) return null

  const mevcutBeyanlar = await getirTegBeyanlari(urun.id)
  const hazir = tegIcerikHazirMi(urun)

  if (yalnizOku || (hazir && !yenidenOku)) {
    return {
      bulundu: hazir,
      kaynak: 'db',
      urun: {
        ...urun,
        beyanlar: mevcutBeyanlar,
        icerik_hazir: hazir,
      },
    }
  }

  const kilitAnahtari = String(urun.id)
  if (suruyorId.has(kilitAnahtari)) return suruyorId.get(kilitAnahtari)

  const islem = calistirTegOkuma(urun, { yenidenOku }).finally(() => {
    suruyorId.delete(kilitAnahtari)
  })
  suruyorId.set(kilitAnahtari, islem)
  return islem
}
