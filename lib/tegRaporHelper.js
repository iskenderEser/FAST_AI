import { supabase } from '@/lib/supabase'

/**
 * cpr_feedback tablosunda urun_id sütunu public.urunler(id) FK'sına bağlı olduğu için
 * TEG üretimlerinde urun_id = null olarak kaydedilir.
 * Yalnızca urun_id'si null olan satırlar varsa uretilen_cpr metninin Proposition (2. paragraf)
 * açılışından gerçek TEG ürün adını eşleştirir; ilaç raporlarına 0 sorgu ekler.
 */
export async function cozumleTegFeedbackUrunAdlari(feedbacks = [], firmaId = null) {
  const nullIdler = (feedbacks || [])
    .filter(f => !f.urun_id && f.id)
    .map(f => f.id)

  const fbIdToTegAdi = {}
  if (nullIdler.length === 0) return fbIdToTegAdi

  const fbMetinMap = new Map()
  for (let i = 0; i < nullIdler.length; i += 200) {
    const dilim = nullIdler.slice(i, i + 200)
    const { data: metinRows } = await supabase
      .from('cpr_feedback')
      .select('id, uretilen_cpr')
      .in('id', dilim)
    for (const r of metinRows || []) {
      if (r?.id && r?.uretilen_cpr) fbMetinMap.set(r.id, String(r.uretilen_cpr))
    }
  }

  if (fbMetinMap.size === 0) return fbIdToTegAdi

  const tegAdlari = []
  let baslangic = 0
  const sayfaBoyutu = 1000
  while (true) {
    let q = supabase
      .from('teg_urunler')
      .select('urun_adi')
      .range(baslangic, baslangic + sayfaBoyutu - 1)
    if (firmaId) {
      q = q.eq('firma_id', firmaId)
    }
    const { data, error } = await q
    if (error) break
    const parca = data || []
    for (const row of parca) {
      if (row?.urun_adi) tegAdlari.push(String(row.urun_adi))
    }
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }

  // Firma bazlı filtrede eşleşme çıkmazsa (örn. teg_aktif=true genel katalog testi), tüm TEG adlarını kontrol et
  if (tegAdlari.length === 0 && firmaId) {
    return cozumleTegFeedbackUrunAdlari(feedbacks, null)
  }

  // En uzun ürün adından başlayarak eşleştir (alt-string çakışmasını önler)
  const siraliTeg = tegAdlari
    .map(ad => ({ ad, norm: ad.toLocaleLowerCase('tr-TR') }))
    .sort((a, b) => b.norm.length - a.norm.length)

  for (const [fbId, cprMetni] of fbMetinMap.entries()) {
    const normMetin = cprMetni.toLocaleLowerCase('tr-TR')
    const bulunan = siraliTeg.find(t => normMetin.includes(t.norm))
    fbIdToTegAdi[fbId] = bulunan ? bulunan.ad : 'TEG Ürünü'
  }

  return fbIdToTegAdi
}
