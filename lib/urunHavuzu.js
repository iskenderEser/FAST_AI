import { supabase } from '@/lib/supabase'
import { kubOku } from '@/lib/kubClient'
import { buildRakipBilgisi, normalizeCombinationEtkenTr } from '@/lib/farmasotikFormlar'
import { getUrunEndikasyonlari, kaydetUrunEndikasyonlari } from '@/lib/urunEndikasyon'

/**
 * Ortak ürün havuzu (urunler tablosu).
 * Her ürün bir kez durur: bir firmanın kendi ürünü, diğer firmanın rakibi olabilir.
 * KÜB'den okunan rakibin firması henüz sistemde yoksa firma_id boş kalır.
 */

const HAVUZ_ALANLARI = 'id, firma_id, urun_adi, etken_madde, kullanim_sekli, ozellikler, kub_adresi, populasyon_uyarilari'

// "Arveles 25 mg film tablet" -> "Arveles"
export function markaAdi(urunAdi) {
  return String(urunAdi || '')
    .replace(/\s*\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%).*$/i, '')
    .replace(/[®™]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// I, İ, ı ve i aynı sayılır; ürün adları çoğu kaynakta Türkçe harfsiz yazılır
export function adNorm(urunAdi) {
  return markaAdi(urunAdi).toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')
}

function etkenNorm(etkenMadde) {
  return normalizeCombinationEtkenTr(etkenMadde).replace(/ı/g, 'i')
}

function aramaKalibi(metin) {
  return metin.replace(/[\\%_]/g, '\\$&').replace(/[Iİıi]/g, '_')
}

function yaziBicimi(ad) {
  return ad
    .split(' ')
    .map(k => k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1).toLocaleLowerCase('tr-TR'))
    .join(' ')
}

// Ürün adı varsa ada, yoksa etken maddeye göre eşleşen kayıtlar
async function eslesenUrunler({ urun_adi, etken_madde, farmasotik_form }) {
  const ad = markaAdi(urun_adi)
  const etken = normalizeCombinationEtkenTr(etken_madde)
  if (!ad && !etken) return []

  let sorgu = supabase
    .from('urunler')
    .select(HAVUZ_ALANLARI)
    .eq('aktif', true)
    .order('created_at', { ascending: true })
  sorgu = ad
    ? sorgu.ilike('urun_adi', `${aramaKalibi(ad)}%`)
    : sorgu.ilike('etken_madde', aramaKalibi(etken).replace(/-/g, '%'))
  if (farmasotik_form) sorgu = sorgu.eq('kullanim_sekli', farmasotik_form)

  const { data, error } = await sorgu
  if (error) throw error

  return (data || []).filter(u =>
    ad ? adNorm(u.urun_adi) === adNorm(ad) : etkenNorm(u.etken_madde) === etkenNorm(etken)
  )
}

/**
 * Ürünü havuzda arar; KÜB'den alınmış kayıt önceliklidir.
 * @param {{ urun_adi?: string, etken_madde?: string, farmasotik_form?: string }} aranan
 * @param {{ yalnizKub?: boolean }} secenekler yalnizKub: özellikleri elle girilmiş kayıtları sayma
 */
export async function havuzdaBul(aranan, { yalnizKub = false } = {}) {
  const adaylar = (await eslesenUrunler(aranan)).filter(u => u.ozellikler?.length > 0)
  const urun = adaylar.find(u => u.kub_adresi) || (yalnizKub ? null : adaylar[0])
  if (!urun) return null

  const satirlar = await getUrunEndikasyonlari(urun.id)
  return {
    ...urun,
    endikasyonlar: satirlar.map(({ endikasyon, pozoloji }) => ({ endikasyon, pozoloji })),
  }
}

/** Rakip olarak kaydedilmiş, henüz firmasına bağlanmamış ürünü bulur. */
export async function sahipsizUrunuBul(aranan) {
  if (!markaAdi(aranan.urun_adi) || !aranan.farmasotik_form) return null
  return (await eslesenUrunler(aranan)).find(u => !u.firma_id) || null
}

async function havuzaEkle(kub, { urun_adi, etken_madde, farmasotik_form }) {
  const girilenAd = markaAdi(urun_adi)
  const kubAdi = markaAdi(kub.urun_adi)
  const ad = kubAdi && adNorm(kubAdi) !== adNorm(girilenAd) ? yaziBicimi(kubAdi) : yaziBicimi(girilenAd)
  const urun = {
    urun_adi: ad,
    etken_madde: normalizeCombinationEtkenTr(kub.etken_madde || etken_madde),
    kullanim_sekli: farmasotik_form,
    ozellikler: kub.ozellikler,
    kub_adresi: kub.kaynak,
    populasyon_uyarilari: kub.populasyon_uyarilari || {},
  }
  // Ad ya da form belli değilse ürün sonradan bulunamaz; bilgi kullanılır ama kaydedilmez
  if (!urun.urun_adi || !urun.kullanim_sekli) return { ...urun, endikasyonlar: kub.endikasyonlar }

  const mevcutDolu = await havuzdaBul({ urun_adi: urun.urun_adi, farmasotik_form })
  if (mevcutDolu) return mevcutDolu

  const satirlar = kub.endikasyonlar.filter((e, i, liste) =>
    e.endikasyon && liste.findIndex(d => adNorm(d.endikasyon) === adNorm(e.endikasyon)) === i
  ).map(e => ({
    endikasyon: e.endikasyon,
    pozoloji: e.pozoloji || 'Hekim değerlendirmesine göre uygulanır.',
  }))

  // TİTCK merkezi kataloğunda henüz KÜB'ü okunmamış mevcut ürün satırı varsa mükerrer satır açmadan onu doldur
  const katalogAdaylari = await eslesenUrunler({ urun_adi: urun.urun_adi, farmasotik_form })
  if (katalogAdaylari.length > 0) {
    const hedefId = katalogAdaylari[0].id
    const yeniAtc4 = kub.atc_kodu_4 || ''
    const { error: guncelleHatasi } = await supabase
      .from('urunler')
      .update({
        etken_madde: urun.etken_madde,
        ozellikler: urun.ozellikler,
        kub_adresi: urun.kub_adresi,
        populasyon_uyarilari: urun.populasyon_uyarilari,
        ...(yeniAtc4 ? { atc_kodu: yeniAtc4.slice(0, 3), atc_kodu_4: yeniAtc4 } : {}),
      })
      .eq('id', hedefId)
    if (guncelleHatasi) throw guncelleHatasi

    if (satirlar.length > 0) {
      await kaydetUrunEndikasyonlari(hedefId, satirlar)
    }
    return { ...urun, id: hedefId, endikasyonlar: satirlar }
  }

  const { data, error } = await supabase
    .from('urunler')
    .insert({
      ...urun,
      firma_id: null,
      atc_kodu: kub.atc_kodu_4.slice(0, 3),
      atc_kodu_4: kub.atc_kodu_4,
      aktif: true,
      kullanim_sekli_editable: false,
      pozoloji_editable: false,
      ozellikler_editable: false,
      avantaj_editable: false,
      fayda_editable: false,
    })
    .select('id')
    .single()
  if (error) throw error

  if (satirlar.length > 0) {
    try {
      await kaydetUrunEndikasyonlari(data.id, satirlar)
    } catch (err) {
      // Yarım ürün kalmasın
      await supabase.from('urunler').delete().eq('id', data.id)
      throw err
    }
  }
  return { ...urun, id: data.id, endikasyonlar: satirlar }
}

async function rakibiGetir(aranan) {
  const kayitli = await havuzdaBul(aranan)
  if (kayitli) return kayitli

  const kub = await kubOku({ ...aranan, esdegerKabul: true })
  if (!kub) return null
  try {
    return await havuzaEkle(kub, aranan)
  } catch (err) {
    // Kayıt başarısız olsa da okunan bilgi bu CPR için kullanılır
    console.error(`Rakip ürün havuza yazılamadı (${aranan.urun_adi || aranan.etken_madde}):`, err.message)
    return { ...aranan, ozellikler: kub.ozellikler, endikasyonlar: kub.endikasyonlar, kub_adresi: kub.kaynak }
  }
}

// Aynı rakip için aynı anda gelen istekler (birden çok stil) tek arama ve tek kayıt yapar
const suruyor = new Map()

/**
 * Rakibi önce havuzdan, yoksa KÜB'ünden alır ve havuza yazar.
 * Bilgi alınamazsa hata fırlatmaz; Proposition karşılaştırmasız yazılır.
 * @returns {Promise<{ rakipBilgisi: string, etkenMadde: string, kaynak: string }>}
 */
export async function getRakipBilgisi({ rakip, rakip_etken, rakip_form } = {}) {
  const temelBilgi = buildRakipBilgisi({ rakip, rakip_etken, rakip_form })
  const aranan = {
    urun_adi: String(rakip || '').trim(),
    etken_madde: String(rakip_etken || '').trim(),
    farmasotik_form: String(rakip_form || '').trim(),
  }
  if (!aranan.urun_adi && !aranan.etken_madde) {
    return { rakipBilgisi: temelBilgi, etkenMadde: '', kaynak: '' }
  }

  const anahtar = [adNorm(aranan.urun_adi), etkenNorm(aranan.etken_madde), aranan.farmasotik_form].join('|')
  if (!suruyor.has(anahtar)) {
    suruyor.set(anahtar, rakibiGetir(aranan).finally(() => suruyor.delete(anahtar)))
  }

  let urun = null
  try {
    urun = await suruyor.get(anahtar)
  } catch (err) {
    console.error(`Rakip bilgisi alınamadı (${temelBilgi}):`, err.message)
  }
  if (!urun) {
    return {
      rakipBilgisi: `${temelBilgi}\nRakibin KÜB'üne ulaşılamadı.`,
      etkenMadde: aranan.etken_madde,
      kaynak: '',
    }
  }

  const etkenMadde = urun.etken_madde || aranan.etken_madde
  const satirlar = [
    buildRakipBilgisi({
      rakip: aranan.urun_adi || urun.urun_adi,
      rakip_etken: etkenMadde,
      rakip_form: aranan.farmasotik_form || urun.kullanim_sekli,
    }),
    'Özellikler:',
    ...urun.ozellikler.map(o => `- ${o}`),
    ...(urun.endikasyonlar.length > 0 ? ['Pozoloji:'] : []),
    ...urun.endikasyonlar.map(e => `- ${e.endikasyon}: ${e.pozoloji || 'belirtilmedi'}`),
  ]
  return { rakipBilgisi: satirlar.join('\n'), etkenMadde, kaynak: urun.kub_adresi || '' }
}
