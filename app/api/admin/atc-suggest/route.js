import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { NextResponse } from 'next/server'
import { formatEtkenMaddeKubTr } from '@/lib/etkenMaddeUtils'

function extractJsonObject(rawText) {
  const text = String(rawText || '').trim()
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : text
  const firstBrace = candidate.indexOf('{')
  const lastBrace = candidate.lastIndexOf('}')
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) return null
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1))
  } catch {
    return null
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { urun_adi, etken_madde, endikasyonlar, ozellikler } = await request.json()

    if (!urun_adi && !etken_madde) {
      return NextResponse.json({ error: 'Ürün adı veya etken madde zorunlu' }, { status: 400 })
    }

    const { data: kodlar, error } = await supabase
      .from('atc_kodlari')
      .select('kod, aciklama')
      .eq('seviye', 2)
      .order('kod', { ascending: true })

    if (error) throw error

    const kodListesi = (kodlar || []).map((k) => `${k.kod}: ${k.aciklama}`).join('\n')
    const ozelliklerStr = Array.isArray(ozellikler) ? ozellikler.join(', ') : (ozellikler || '')
    const endikasyonStr = Array.isArray(endikasyonlar) ? endikasyonlar.join(', ') : (endikasyonlar || '')

    const prompt = `Sen Türkiye İlaç ve Tıbbi Cihaz Kurumu (TİTCK) Kısa Ürün Bilgisi (KÜB) verilerine hâkim uzman bir klinik farmakologsun.

VERİLEN ÜRÜN BİLGİLERİ:
Ürün Adı: ${urun_adi || 'Belirtilmedi'}
Girilen Etken Madde: ${etken_madde || 'Belirtilmedi'}
Girilen Endikasyonlar: ${endikasyonStr || 'Belirtilmedi'}
Girilen Özellikler: ${ozelliklerStr || 'Belirtilmedi'}

ATC 2. SEVİYE KOD LİSTESİ:
${kodListesi}

GÖREV:
1. Ürün biliniyorsa (veya etken madde/özelliklerden net anlaşılıyorsa) Türkçe etken maddesini belirle. Sabit kombine ürünlerde bileşenleri "ve" ile DEĞİL tire (-) ile birleştir (örn. "amoksisilin-klavulanik asit", "ampisilin-sulbaktam", tekilse "flurbiprofen"). Bilinemeyen kurgusal bir isimse ve ipucu yoksa boş string ("") bırak, uydurma.
2. KÜB onaylı temel terapötik endikasyonlarını 3 ila 5 kısa, net klinik madde halinde yaz.
3. KÜB farmakodinamik/farmakokinetik öne çıkan özelliklerini 4 ila 5 kısa, net madde halinde yaz.
4. Yukarıdaki listeden en uygun ATC 2. seviye kodunu seç ve 1 cümleyle nedenini açıkla.

YANITINI SADECE GEÇERLİ JSON OLARAK VER (ek açıklama yazma):
{
  "atc_kodu": "J01",
  "aciklama": "Sistemik kullanılan makrolid grubu antibakteriyel üründür.",
  "etken_madde": "azitromisin",
  "endikasyonlar": ["Akut bakteriyel tonsillofarenjit", "Akut bakteriyel sinüzit"],
  "ozellikler": ["50S ribozomal alt birimine bağlanarak protein sentezini inhibe eder"]
}`

    const yanit = await generateText(prompt, { temperature: 0.2, maxOutputTokens: 700 })
    const parsed = extractJsonObject(yanit)

    const gecerliKodSet = new Set((kodlar || []).map((k) => String(k.kod).toUpperCase()))
    let atcKodu = parsed?.atc_kodu ? String(parsed.atc_kodu).trim().toUpperCase() : null
    if (atcKodu && !gecerliKodSet.has(atcKodu)) {
      const m = atcKodu.match(/[A-Z]\d{2}/)
      atcKodu = m && gecerliKodSet.has(m[0]) ? m[0] : null
    }
    if (!atcKodu) {
      const fallbackMatch = String(yanit || '').match(/\b([A-Z]\d{2})\b/)
      if (fallbackMatch && gecerliKodSet.has(fallbackMatch[1])) {
        atcKodu = fallbackMatch[1]
      }
    }

    const aciklama = String(parsed?.aciklama || '').trim()
    const onerilenEtken = formatEtkenMaddeKubTr(parsed?.etken_madde || etken_madde || '')
    const onerilenEndikasyonlar = Array.isArray(parsed?.endikasyonlar)
      ? parsed.endikasyonlar.map((s) => String(s || '').trim()).filter(Boolean)
      : []
    const onerilenOzellikler = Array.isArray(parsed?.ozellikler)
      ? parsed.ozellikler.map((s) => String(s || '').trim()).filter(Boolean)
      : []

    return NextResponse.json({
      success: true,
      atc_kodu: atcKodu,
      oneri: atcKodu ? `${atcKodu}${aciklama ? ` — ${aciklama}` : ''}` : aciklama,
      etken_madde: onerilenEtken,
      endikasyonlar: onerilenEndikasyonlar,
      ozellikler: onerilenOzellikler,
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
