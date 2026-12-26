import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { getUrunEndikasyonlari, bulEndikasyon } from '@/lib/urunEndikasyon'
import { olusturSikayetProfilTalimati, bulProfilUyarilari, bulEngelleyiciProfilUyarisi } from '@/lib/hastaProfili'

const YASAK_TESHIS_KALIP = /\b(tendinit|romatoid|osteoartrit|artrit|ankilozan|spondilit|bursit|lomber\s+disk|disk\s+patolojisi|tonsillofarenjit|farenjit|otitis\s+media|pnömoni|pnomoni|kandidiyazis|balanit|onikomikoz|tinea\s+pedis|tinea\s+korporis|tinea\s+kruris|dermatomikoz|odinofaji|lenfadenopati|dismenore|ülserasyon|ulserasyon)\b/i

// Bıçak benzetmesi içeren şikâyetler listeye alınmaz (bıçak, bıçağı, bıçakla vb.)
const YASAK_BENZETME_KALIP = /bıça[kğ]/

// Yanıt: [{ sikayet, endikasyon_no }]. endikasyon_no, prompta verilen numaralı listedeki sıradır.
function parseSikayetListesi(rawText, endikasyonSatirlari = []) {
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
          typeof item === 'string'
            ? { metin: item, no: null }
            : { metin: item?.sikayet || item?.problem || '', no: Number(item?.endikasyon_no) }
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
      .map(metin => ({ metin, no: null }))
  }

  const seen = new Set()
  const sonuc = []
  for (const ham of adaylar) {
    const metin = String(ham.metin || '')
      .trim()
      .replace(/^["'“”«»]+|["'“”«»]+$/g, '')
      .trim()
    if (metin.length < 20) continue
    if (YASAK_TESHIS_KALIP.test(metin)) continue
    const key = metin.toLocaleLowerCase('tr-TR')
    if (YASAK_BENZETME_KALIP.test(key)) continue
    if (seen.has(key)) continue
    seen.add(key)
    sonuc.push({
      problem: metin,
      endikasyon:
        endikasyonSatirlari[ham.no - 1]?.endikasyon ||
        (endikasyonSatirlari.length === 1 ? endikasyonSatirlari[0].endikasyon : ''),
    })
    if (sonuc.length === 10) break
  }
  return sonuc
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { atc_kodu_4, urun_id, endikasyon, haric_tut, hasta_profili } = await request.json()
    const temizAtc4 = String(atc_kodu_4 || '').trim().toUpperCase()

    if (!/^[A-Z]\d{2}[A-Z]{1,2}$/.test(temizAtc4)) {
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

    let endikasyonSatirlari = []
    let urunOzellikleri = []
    let profilUyarilari = []
    if (urun_id) {
      const { data: urunKaydi } = await supabase
        .from('urunler')
        .select('id, firma_id, ozellikler, populasyon_uyarilari')
        .eq('id', urun_id)
        .maybeSingle()

      if (urunKaydi && (auth.user.rol === 'admin' || urunKaydi.firma_id === auth.user.firma_id)) {
        const engelUyari = bulEngelleyiciProfilUyarisi(urunKaydi.populasyon_uyarilari, hasta_profili)
        if (engelUyari) {
          return NextResponse.json(
            {
              error: `Bu profil (${engelUyari.kriterEtiketi}) için KÜB kısıtı nedeniyle şikâyet üretimi kapalıdır: ${engelUyari.mesaj}`,
            },
            { status: 400 }
          )
        }
        profilUyarilari = bulProfilUyarilari(urunKaydi.populasyon_uyarilari, hasta_profili)
        endikasyonSatirlari = await getUrunEndikasyonlari(urunKaydi.id)
        urunOzellikleri = Array.isArray(urunKaydi.ozellikler) ? urunKaydi.ozellikler.filter(Boolean) : []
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

    const istekEndikasyon = String(endikasyon || '').trim()
    const eslesenEndikasyon = istekEndikasyon
      ? bulEndikasyon(endikasyonSatirlari, istekEndikasyon)
      : null
    const hedefEndikasyonSatirlari = eslesenEndikasyon
      ? [eslesenEndikasyon]
      : istekEndikasyon
        ? [{ endikasyon: istekEndikasyon }]
        : endikasyonSatirlari

    const sablonDegiskenleri = {
      atc_grubu: `${temizAtc4}${atcAciklama ? ` — ${atcAciklama}` : ''}`,
      endikasyonlar: hedefEndikasyonSatirlari.length > 0
        ? hedefEndikasyonSatirlari.map((e, i) => `\n${i + 1}. ${e.endikasyon}`).join('')
        : 'belirtilmedi',
      ozellikler: urunOzellikleri.length > 0
        ? urunOzellikleri.map(o => `- ${o}`).join('\n')
        : 'belirtilmedi',
      gosterilen_sikayetler: haricListesi.length > 0
        ? haricListesi.map((h, i) => `${i + 1}. ${h}`).join('\n')
        : 'yok',
    }

    const basePrompt = promptKaydi.prompt_text.replace(
      /\{(atc_grubu|endikasyonlar|ozellikler|gosterilen_sikayetler)\}/g,
      (_, anahtar) => sablonDegiskenleri[anahtar]
    )
    const profilTalimati = olusturSikayetProfilTalimati(hasta_profili)
    const uyariMetni = profilUyarilari.map(u => `${u.kriterEtiketi}: ${u.mesaj}`).join(' ')
    const tekEndikasyonNotu = hedefEndikasyonSatirlari.length === 1
      ? `SEÇİLİ ONAYLI ENDİKASYON (üreteceğin 10 hasta şikâyetinin tamamı yalnızca bu onaylı endikasyona ait olmalıdır; başka hastalık veya tabloya kayma ve endikasyon_no değerini 1 yaz):\n${hedefEndikasyonSatirlari[0].endikasyon}`
      : ''
    const profilEk = [
      tekEndikasyonNotu,
      profilTalimati
        ? `HEDEF HASTA PROFİLİ (üreteceğin şikâyetlerin tamamını bu profile uygun seç):\n${profilTalimati}`
        : '',
      uyariMetni
        ? `KÜB POPÜLASYON SINIRLARI (bu sınırın dışında kalan hasta veya yaş/kilo grubu için şikâyet üretme):\n${uyariMetni}`
        : '',
    ].filter(Boolean).join('\n\n')
    const prompt = profilEk ? `${basePrompt}\n\n${profilEk}` : basePrompt

    let adaylar = parseSikayetListesi(
      await generateText(prompt, { temperature: 0.5, maxOutputTokens: 1500 }),
      hedefEndikasyonSatirlari
    )

    // Tıbbi terim filtresine takılan olursa tek seferde eksikleri tamamla
    if (adaylar.length < 10) {
      const yedekYanit = await generateText(prompt, { temperature: 0.6, maxOutputTokens: 1500 })
      const ekAdaylar = parseSikayetListesi(yedekYanit, hedefEndikasyonSatirlari)
      const mevcutAnahtarlar = new Set(adaylar.map(a => a.problem.toLocaleLowerCase('tr-TR')))
      for (const ek of ekAdaylar) {
        const k = ek.problem.toLocaleLowerCase('tr-TR')
        if (!mevcutAnahtarlar.has(k)) {
          mevcutAnahtarlar.add(k)
          adaylar.push(ek)
          if (adaylar.length === 10) break
        }
      }
    }

    return NextResponse.json({
      success: true,
      atc_kodu_4: temizAtc4,
      suggestions: adaylar.slice(0, 10).map(({ problem, endikasyon }) => ({
        sira: null,
        problem,
        endikasyon,
        claim: '',
        kaynak: 'ai',
      })),
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
