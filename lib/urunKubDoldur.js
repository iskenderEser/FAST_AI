import { supabase } from '@/lib/supabase'
import { kubOku } from '@/lib/kubClient'
import { adNorm } from '@/lib/urunHavuzu'
import { normalizeCombinationEtkenTr } from '@/lib/farmasotikFormlar'
import { getUrunEndikasyonlari, kaydetUrunEndikasyonlari } from '@/lib/urunEndikasyon'

const URUN_DETAY_ALANLARI =
  'id, firma_id, atc_kodu, atc_kodu_4, urun_adi, etken_madde, kullanim_sekli, ozellikler, kub_adresi, populasyon_uyarilari, aktif, kullanim_sekli_editable, pozoloji_editable, ozellikler_editable, avantaj_editable, fayda_editable'

// Aynı ürün için eşzamanlı gelen isteklerde TİTCK KÜB araması yalnızca bir kez çalışır
const suruyorId = new Map()
const suruyorMarkaForm = new Map()

function kubHazirMi(urun, endikasyonlar) {
  return (
    Array.isArray(urun?.ozellikler) &&
    urun.ozellikler.length > 0 &&
    Array.isArray(endikasyonlar) &&
    endikasyonlar.length > 0
  )
}

async function baskaKayittanMirasAl(urun) {
  const arananNorm = adNorm(urun.urun_adi)
  if (!arananNorm || !urun.kullanim_sekli) return null

  const kalip = urun.urun_adi
    .trim()
    .replace(/[\\%_]/g, '\\$&')
    .replace(/[Iİıi]/g, '_')

  const { data: adaylar } = await supabase
    .from('urunler')
    .select('id, urun_adi, etken_madde, atc_kodu, atc_kodu_4, ozellikler, kub_adresi, populasyon_uyarilari')
    .ilike('urun_adi', `${kalip}%`)
    .eq('kullanim_sekli', urun.kullanim_sekli)
    .neq('id', urun.id)

  const kaynak = (adaylar || []).find(
    a => adNorm(a.urun_adi) === arananNorm && a.kub_adresi && Array.isArray(a.ozellikler) && a.ozellikler.length > 0
  )
  if (!kaynak) return null

  const kaynakEndikasyonlar = await getUrunEndikasyonlari(kaynak.id)
  if (kaynakEndikasyonlar.length === 0) return null

  const guncelAlanlar = {
    etken_madde: urun.etken_madde || kaynak.etken_madde || '',
    atc_kodu: urun.atc_kodu || kaynak.atc_kodu || '',
    atc_kodu_4: urun.atc_kodu_4 || kaynak.atc_kodu_4 || '',
    ozellikler: kaynak.ozellikler,
    kub_adresi: kaynak.kub_adresi,
    populasyon_uyarilari: kaynak.populasyon_uyarilari || {},
  }

  const { data: guncellenen, error } = await supabase
    .from('urunler')
    .update(guncelAlanlar)
    .eq('id', urun.id)
    .select(URUN_DETAY_ALANLARI)
    .single()
  if (error) throw error

  const temizSatirlar = kaynakEndikasyonlar.map(({ endikasyon, pozoloji }) => ({
    endikasyon,
    pozoloji: pozoloji || '',
  }))
  await kaydetUrunEndikasyonlari(urun.id, temizSatirlar)
  const endikasyonlar = await getUrunEndikasyonlari(urun.id)

  return {
    bulundu: true,
    kaynak: 'db',
    esdeger_kullanildi: false,
    esdeger_urun_adi: '',
    urun: { ...guncellenen, endikasyonlar, kub_hazir: true },
  }
}

async function calistirKubOkuma(urun, { yenidenOku = false } = {}) {
  if (!yenidenOku) {
    const miras = await baskaKayittanMirasAl(urun)
    if (miras) return miras
  }

  const aranan = {
    urun_adi: urun.urun_adi,
    etken_madde: urun.etken_madde || '',
    farmasotik_form: urun.kullanim_sekli || '',
  }

  let kub = await kubOku({ ...aranan, esdegerKabul: false, yenidenOku })
  let esdegerKullanildi = false
  if (!kub) {
    kub = await kubOku({ ...aranan, esdegerKabul: true, yenidenOku })
    if (kub && kub.urun_adi && adNorm(kub.urun_adi) !== adNorm(urun.urun_adi)) {
      esdegerKullanildi = true
    }
  }

  if (!kub) {
    const mevcutEnd = await getUrunEndikasyonlari(urun.id)
    return {
      bulundu: false,
      kaynak: 'bulunamadi',
      esdeger_kullanildi: false,
      esdeger_urun_adi: '',
      urun: {
        ...urun,
        endikasyonlar: mevcutEnd,
        kub_hazir: kubHazirMi(urun, mevcutEnd),
        kub_bulunamadi: true,
      },
    }
  }

  const yeniAtc4 = urun.atc_kodu_4 || kub.atc_kodu_4 || ''
  const yeniAtc2 = urun.atc_kodu || (yeniAtc4 ? yeniAtc4.slice(0, 3) : '')

  if (yeniAtc4 && !urun.atc_kodu_4) {
    await supabase
      .from('atc_kodlari')
      .upsert(
        {
          kod: yeniAtc4,
          aciklama: `${yeniAtc4} Alt Grubu`,
          seviye: 4,
          ust_kod: yeniAtc2,
        },
        { onConflict: 'kod', ignoreDuplicates: true }
      )
  }

  const temizEtken = normalizeCombinationEtkenTr(kub.etken_madde || urun.etken_madde) || urun.etken_madde || ''
  const guncelAlanlar = {
    etken_madde: temizEtken,
    ...(yeniAtc2 ? { atc_kodu: yeniAtc2 } : {}),
    ...(yeniAtc4 ? { atc_kodu_4: yeniAtc4 } : {}),
    ozellikler: kub.ozellikler,
    kub_adresi: kub.kaynak,
    populasyon_uyarilari: kub.populasyon_uyarilari || {},
  }

  const { data: guncellenen, error } = await supabase
    .from('urunler')
    .update(guncelAlanlar)
    .eq('id', urun.id)
    .select(URUN_DETAY_ALANLARI)
    .single()
  if (error) throw error

  const tekilEndikasyonlar = (kub.endikasyonlar || [])
    .filter((e, idx, arr) => e.endikasyon && arr.findIndex(d => adNorm(d.endikasyon) === adNorm(e.endikasyon)) === idx)
    .map(e => ({
      endikasyon: e.endikasyon,
      pozoloji: e.pozoloji || 'Hekim değerlendirmesine göre uygulanır.',
    }))

  if (tekilEndikasyonlar.length > 0) {
    await kaydetUrunEndikasyonlari(urun.id, tekilEndikasyonlar)
  }

  const endikasyonlar = await getUrunEndikasyonlari(urun.id)

  return {
    bulundu: true,
    kaynak: 'titck',
    esdeger_kullanildi: esdegerKullanildi,
    esdeger_urun_adi: esdegerKullanildi ? kub.urun_adi : '',
    urun: {
      ...guncellenen,
      endikasyonlar,
      kub_hazir: kubHazirMi(guncellenen, endikasyonlar),
    },
  }
}

export async function urunKubDoldur(urunId, { yenidenOku = false, yalnizOku = false } = {}) {
  const anahtar = String(urunId)

  const [{ data: urun, error }, endikasyonlar] = await Promise.all([
    supabase
      .from('urunler')
      .select(URUN_DETAY_ALANLARI)
      .eq('id', urunId)
      .maybeSingle(),
    getUrunEndikasyonlari(urunId),
  ])

  if (error) throw error
  if (!urun) return null

  const hazir = kubHazirMi(urun, endikasyonlar)
  if (yalnizOku || (!yenidenOku && hazir)) {
    return {
      bulundu: hazir,
      kaynak: 'db',
      esdeger_kullanildi: false,
      esdeger_urun_adi: '',
      urun: { ...urun, endikasyonlar, kub_hazir: hazir },
    }
  }

  if (suruyorId.has(anahtar)) {
    return suruyorId.get(anahtar)
  }

  const markaFormAnahtari = `${adNorm(urun.urun_adi)}||${urun.kullanim_sekli || ''}`
  const islemPromise = (async () => {
    if (!yenidenOku && suruyorMarkaForm.has(markaFormAnahtari)) {
      await suruyorMarkaForm.get(markaFormAnahtari).catch(() => null)
      const [yenilenenUrunRes, yenilenenEnd] = await Promise.all([
        supabase.from('urunler').select(URUN_DETAY_ALANLARI).eq('id', urunId).single(),
        getUrunEndikasyonlari(urunId),
      ])
      if (kubHazirMi(yenilenenUrunRes.data, yenilenenEnd)) {
        return {
          bulundu: true,
          kaynak: 'db',
          esdeger_kullanildi: false,
          esdeger_urun_adi: '',
          urun: { ...yenilenenUrunRes.data, endikasyonlar: yenilenenEnd, kub_hazir: true },
        }
      }
    }

    const p = calistirKubOkuma(urun, { yenidenOku })
    suruyorMarkaForm.set(markaFormAnahtari, p)
    try {
      return await p
    } finally {
      if (suruyorMarkaForm.get(markaFormAnahtari) === p) {
        suruyorMarkaForm.delete(markaFormAnahtari)
      }
    }
  })().finally(() => {
    suruyorId.delete(anahtar)
  })

  suruyorId.set(anahtar, islemPromise)
  return islemPromise
}
