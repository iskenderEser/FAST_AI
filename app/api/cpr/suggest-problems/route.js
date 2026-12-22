import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'

const YASAK_TESHIS_KALIP = /\b(tendinit|romatoid|osteoartrit|artrit|ankilozan|spondilit|bursit|lomber\s+disk|disk\s+patolojisi|tonsillofarenjit|farenjit|otitis\s+media|pnömoni|pnomoni|kandidiyazis|balanit|onikomikoz|tinea\s+pedis|tinea\s+korporis|tinea\s+kruris|dermatomikoz|odinofaji|lenfadenopati|dismenore|ülserasyon|ulserasyon)\b/i

// Bıçak benzetmesi içeren şikâyetler listeye alınmaz (bıçak, bıçağı, bıçakla vb.)
const YASAK_BENZETME_KALIP = /bıça[kğ]/

function parseSikayetListesi(rawText) {
  if (!rawText) return []
  const cleaned = String(rawText)
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim()

  let adaylar = []
  const firstBracket = cleaned.indexOf('[')
  const lastBracket = cleaned.lastIndexOf(']')
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    try {
      const parsed = JSON.parse(cleaned.slice(firstBracket, lastBracket + 1))
      if (Array.isArray(parsed)) {
        adaylar = parsed.map(item =>
          typeof item === 'string' ? item : (item?.sikayet || item?.problem || '')
        )
      }
    } catch {
      adaylar = []
    }
  }

  if (adaylar.length === 0) {
    adaylar = cleaned
      .split('\n')
      .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
      .filter(Boolean)
  }

  const seen = new Set()
  const sonuc = []
  for (const ham of adaylar) {
    const metin = String(ham || '')
      .trim()
      .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
      .trim()
    if (metin.length < 20) continue
    if (YASAK_TESHIS_KALIP.test(metin)) continue
    const key = metin.toLocaleLowerCase('tr-TR')
    if (YASAK_BENZETME_KALIP.test(key)) continue
    if (seen.has(key)) continue
    seen.add(key)
    sonuc.push(metin)
    if (sonuc.length === 5) break
  }
  return sonuc
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { atc_kodu_4, urun_id, haric_tut } = await request.json()
    const temizAtc4 = String(atc_kodu_4 || '').trim().toUpperCase()

    if (!/^[A-Z]\d{2}[A-Z]{2}$/.test(temizAtc4)) {
      return NextResponse.json({ error: 'Geçerli bir 4. seviye ATC kodu gerekli' }, { status: 400 })
    }

    let atcAciklama = ''
    const { data: atcKaydi } = await supabase
      .from('atc_kodlari')
      .select('kod, aciklama')
      .eq('kod', temizAtc4)
      .maybeSingle()

    if (atcKaydi?.aciklama) {
      atcAciklama = atcKaydi.aciklama
    }

    let endikasyonIpucu = ''
    if (urun_id) {
      const { data: urunKaydi } = await supabase
        .from('urunler')
        .select('id, firma_id, endikasyonlar')
        .eq('id', urun_id)
        .maybeSingle()

      if (urunKaydi && (auth.user.rol === 'admin' || urunKaydi.firma_id === auth.user.firma_id)) {
        if (Array.isArray(urunKaydi.endikasyonlar) && urunKaydi.endikasyonlar.length > 0) {
          endikasyonIpucu = urunKaydi.endikasyonlar.filter(Boolean).join('; ')
        }
      }
    }

    const haricListesi = Array.isArray(haric_tut)
      ? haric_tut.map(s => String(s || '').trim()).filter(Boolean).slice(0, 30)
      : []

    const { data: promptKaydi, error: promptError } = await supabase
      .from('cpr_prompts')
      .select('prompt_text')
      .eq('stil', 'hasta_sikayeti')
      .eq('aktif', true)
      .maybeSingle()

    if (promptError || !promptKaydi) {
      return NextResponse.json({ error: 'Hasta şikâyeti promptu bulunamadı' }, { status: 404 })
    }

    const sablonDegiskenleri = {
      atc_grubu: `${temizAtc4}${atcAciklama ? ` — ${atcAciklama}` : ''}`,
      endikasyonlar: endikasyonIpucu || 'belirtilmedi',
      gosterilen_sikayetler: haricListesi.length > 0
        ? haricListesi.map((h, i) => `${i + 1}. ${h}`).join('\n')
        : 'yok',
    }

    const prompt = promptKaydi.prompt_text.replace(
      /\{(atc_grubu|endikasyonlar|gosterilen_sikayetler)\}/g,
      (_, anahtar) => sablonDegiskenleri[anahtar]
    )

    let adaylar = parseSikayetListesi(
      await generateText(prompt, { temperature: 0.5, maxOutputTokens: 700 })
    )

    // Tıbbi terim filtresine takılan olursa tek seferde eksikleri tamamla
    if (adaylar.length < 5) {
      const yedekYanit = await generateText(prompt, { temperature: 0.6, maxOutputTokens: 700 })
      const ekAdaylar = parseSikayetListesi(yedekYanit)
      const mevcutAnahtarlar = new Set(adaylar.map(a => a.toLocaleLowerCase('tr-TR')))
      for (const ek of ekAdaylar) {
        const k = ek.toLocaleLowerCase('tr-TR')
        if (!mevcutAnahtarlar.has(k)) {
          mevcutAnahtarlar.add(k)
          adaylar.push(ek)
          if (adaylar.length === 5) break
        }
      }
    }

    return NextResponse.json({
      success: true,
      atc_kodu_4: temizAtc4,
      suggestions: adaylar.slice(0, 5).map(problem => ({
        sira: null,
        problem,
        claim: '',
        kaynak: 'ai',
      })),
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
