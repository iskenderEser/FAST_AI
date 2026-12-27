import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'

const YASAK_TEG_TESHIS_KALIP =
  /\b(tedavi|iyileştir|önler|şifa|reçete|osteoartrit|romatoid|artrit|ankilozan|anemi|depresyon|hipertansiyon|diyabet|enfeksiyon|tonsillofarenjit|farenjit|pnömoni|kanser|ülser|kireçlenme)\b/i

function parseIhtiyacListesi(rawText) {
  if (!rawText) return []
  const temiz = String(rawText).replace(/```json/gi, '').replace(/```/g, '').trim()
  let adaylar = []

  const ilk = temiz.indexOf('[')
  const son = temiz.lastIndexOf(']')
  if (ilk !== -1 && son > ilk) {
    try {
      const parsed = JSON.parse(temiz.slice(ilk, son + 1))
      if (Array.isArray(parsed)) {
        adaylar = parsed.map(x => (typeof x === 'string' ? x : (x?.cumle || x?.ihtiyac || '')))
      }
    } catch {
      adaylar = []
    }
  }

  if (adaylar.length === 0) {
    adaylar = temiz
      .split('\n')
      .map(line => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
      .filter(Boolean)
  }

  const seen = new Set()
  const sonuc = []
  for (const ham of adaylar) {
    const metin = String(ham || '').trim().replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim()
    if (metin.length < 15) continue
    if (YASAK_TEG_TESHIS_KALIP.test(metin)) continue
    const key = metin.toLocaleLowerCase('tr-TR')
    if (seen.has(key)) continue
    seen.add(key)
    sonuc.push(metin)
    if (sonuc.length === 10) break
  }
  return sonuc
}

function bilesenOzetMetni(bilesenler = []) {
  if (!Array.isArray(bilesenler) || bilesenler.length === 0) return 'belirtilmedi'
  return bilesenler
    .slice(0, 12)
    .map(b => `${b.ad}${b.kimyasal_form ? ` (${b.kimyasal_form})` : ''}`)
    .join(', ')
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { teg_urun_id, beyan_metni, yas_grubu = '11+ yaş', haric_tut = [] } = await request.json()
    const temizBeyan = String(beyan_metni || '').trim()

    if (!teg_urun_id || !temizBeyan) {
      return NextResponse.json({ success: false, error: 'Ürün ve onaylı sağlık beyanı seçilmelidir.' }, { status: 400 })
    }

    const { data: urun, error: uErr } = await supabase
      .from('teg_urunler')
      .select('id, firma_id, aktif, bilesenler, mevzuat_uyarisi, yas_ve_kullanim')
      .eq('id', teg_urun_id)
      .eq('aktif', true)
      .maybeSingle()

    if (uErr || !urun) {
      return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı.' }, { status: 404 })
    }
    if (auth.user.rol !== 'admin' && urun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
    }

    if (String(urun.mevzuat_uyarisi || '').includes('kapsam') || /melatonin/i.test(String(urun.mevzuat_uyarisi || ''))) {
      return NextResponse.json(
        { success: false, error: 'Bu ürün mevzuat gereği TEG kapsamı dışında işaretlenmiştir; tanıtım önerisi üretilemez.' },
        { status: 400 }
      )
    }

    const kontroller = Array.isArray(urun.yas_ve_kullanim?.mevzuat_kontrolleri) ? urun.yas_ve_kullanim.mevzuat_kontrolleri : []
    const onsekizUstuKisit = kontroller.some(k => Number(k?.yas_alt_siniri) >= 18) || /18 yaş altı/i.test(String(urun.mevzuat_uyarisi || ''))
    if (onsekizUstuKisit && yas_grubu === '4-10 yaş') {
      return NextResponse.json(
        { success: false, error: 'Bu ürün 18 yaş altı bireylerde kullanılmaz; 4–10 yaş profili seçilemez.' },
        { status: 400 }
      )
    }

    const { data: promptKaydi, error: pErr } = await supabase
      .from('cpr_prompts')
      .select('prompt_text')
      .eq('stil', 'teg_ihtiyac')
      .eq('aktif', true)
      .maybeSingle()

    if (pErr || !promptKaydi) {
      return NextResponse.json(
        { success: false, error: 'TEG ihtiyaç promptu (sql/039_teg_cpr_prompts.sql) veritabanında bulunamadı.' },
        { status: 404 }
      )
    }

    const haric = Array.isArray(haric_tut)
      ? haric_tut.map(s => String(s || '').trim()).filter(Boolean).slice(0, 30)
      : []

    const prompt = promptKaydi.prompt_text
      .replace(/\{beyan_metni\}/g, temizBeyan)
      .replace(/\{yas_grubu\}/g, String(yas_grubu || '11+ yaş'))
      .replace(/\{bilesenler\}/g, bilesenOzetMetni(urun.bilesenler))
      .replace(/\{gosterilen_ihtiyaclar\}/g, haric.length > 0 ? haric.map((x, i) => `${i + 1}. ${x}`).join('\n') : 'yok')

    const raw = await generateText(prompt, { temperature: 0.5, maxOutputTokens: 800 })
    const oneriler = parseIhtiyacListesi(raw)

    return NextResponse.json({
      success: true,
      oneriler,
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
