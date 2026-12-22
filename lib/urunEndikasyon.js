import { supabase } from '@/lib/supabase'

function norm(deger) {
  return String(deger || '').trim().toLocaleLowerCase('tr-TR')
}

/** Ürünün endikasyonlarını ve her birinin pozolojisini sıralı döndürür. */
export async function getUrunEndikasyonlari(urunId) {
  const { data, error } = await supabase
    .from('urun_endikasyonlar')
    .select('sira, endikasyon, pozoloji')
    .eq('urun_id', urunId)
    .order('sira', { ascending: true })

  if (error) throw error
  return data || []
}

/** Yönetici ekranından gelen satırları temizler; eksik satır varsa hata metni döndürür. */
export function hazirlaEndikasyonSatirlari(hamSatirlar) {
  const satirlar = (Array.isArray(hamSatirlar) ? hamSatirlar : [])
    .map(s => ({
      endikasyon: String(s?.endikasyon || '').trim(),
      pozoloji: String(s?.pozoloji || '').trim(),
    }))
    .filter(s => s.endikasyon || s.pozoloji)

  if (satirlar.length === 0) {
    return { satirlar, hata: 'En az bir endikasyon ve pozolojisi girilmelidir.' }
  }
  if (satirlar.some(s => !s.endikasyon || !s.pozoloji)) {
    return { satirlar, hata: 'Her endikasyonun pozolojisi girilmelidir.' }
  }
  if (new Set(satirlar.map(s => norm(s.endikasyon))).size !== satirlar.length) {
    return { satirlar, hata: 'Aynı endikasyon birden fazla kez girilmiş.' }
  }
  return { satirlar, hata: '' }
}

/** Ürünün endikasyon satırlarını verilen listeyle değiştirir. */
export async function kaydetUrunEndikasyonlari(urunId, satirlar) {
  const { error: yazmaHatasi } = await supabase
    .from('urun_endikasyonlar')
    .upsert(
      satirlar.map((s, i) => ({ urun_id: urunId, sira: i + 1, ...s })),
      { onConflict: 'urun_id,sira' }
    )
  if (yazmaHatasi) throw yazmaHatasi

  const { error: silmeHatasi } = await supabase
    .from('urun_endikasyonlar')
    .delete()
    .eq('urun_id', urunId)
    .gt('sira', satirlar.length)
  if (silmeHatasi) throw silmeHatasi
}

/** Endikasyon adını ürünün listesinde arar. */
export function bulEndikasyon(satirlar, endikasyon) {
  const aranan = norm(endikasyon)
  if (!aranan) return null
  return satirlar.find(s => norm(s.endikasyon) === aranan) || null
}
