import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { cozumleTegProfil } from '@/lib/tegPubmedHelper'
import { cozumleUrunSinifi, TIBBI_CIHAZ_IHTIYAC_PROMPT } from '@/lib/tibbiCihazHelper'

const YASAK_TEG_TESHIS_VE_BICAK_KALIP =
  /\b(tedavi|iyileştir|önler|şifa|reçete|osteoartrit|romatoid|artrit|ankilozan|anemi|depresyon|anksiyete|hipertansiyon|diyabet|enfeksiyon|enflamasyon|ödem|nöropati|insomni|osteoporoz|tonsillofarenjit|farenjit|pnömoni|kanser|ülser|kireçlenme|bıçak)\b/i

const YASAK_TC_KALIP =
  /\b(şifa\s+verir|kesin\s+çözüm|kanser|antibiyotik|reçete\s+edilir|bıçak)\b/i

function parseIhtiyacListesi(rawText, sinif = 'teg') {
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

  const yasakRe = sinif === 'tibbi_cihaz' ? YASAK_TC_KALIP : YASAK_TEG_TESHIS_VE_BICAK_KALIP
  const seen = new Set()
  const sonuc = []
  for (const ham of adaylar) {
    const metin = String(ham || '').trim().replace(/^["'“”«»]+|["'“”«»]+$/g, '').trim()
    if (metin.length < 15) continue
    if (yasakRe.test(metin)) continue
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

    const {
      teg_urun_id,
      beyan_metni,
      beyan_modu = 'resmi_beyan',
      yas_grubu = '11+ yaş',
      cinsiyet = 'genel',
      haric_tut = [],
    } = await request.json()
    const temizBeyan = String(beyan_metni || '').trim()

    if (!teg_urun_id || !temizBeyan) {
      return NextResponse.json({ success: false, error: 'Ürün ve tanıtım beyanı seçilmelidir.' }, { status: 400 })
    }

    const { data: urun, error: uErr } = await supabase
      .from('teg_urunler')
      .select('id, firma_id, aktif, alt_kategori, farmasotik_form, bilesenler, mevzuat_uyarisi, yas_ve_kullanim')
      .eq('id', teg_urun_id)
      .eq('aktif', true)
      .maybeSingle()

    if (uErr || !urun) {
      return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı.' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && urun.firma_id && urun.firma_id !== auth.user.firma_id) {
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('teg_aktif')
        .eq('id', auth.user.firma_id)
        .maybeSingle()
      if (!fRow?.teg_aktif) {
        return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
      }
    }

    if (String(urun.mevzuat_uyarisi || '').includes('kapsam') || /melatonin/i.test(String(urun.mevzuat_uyarisi || ''))) {
      return NextResponse.json(
        { success: false, error: 'Bu ürün mevzuat gereği TEG kapsamı dışında işaretlenmiştir; tanıtım önerisi üretilemez.' },
        { status: 400 }
      )
    }

    const profil = cozumleTegProfil(yas_grubu, cinsiyet)
    const kontroller = Array.isArray(urun.yas_ve_kullanim?.mevzuat_kontrolleri) ? urun.yas_ve_kullanim.mevzuat_kontrolleri : []
    const onsekizUstuKisit = kontroller.some(k => Number(k?.yas_alt_siniri) >= 18) || /18 yaş altı/i.test(String(urun.mevzuat_uyarisi || ''))
    if (onsekizUstuKisit && profil.yasGrubu === '4-10 yaş') {
      return NextResponse.json(
        { success: false, error: 'Bu ürün 18 yaş altı bireylerde kullanılmaz; 4–10 yaş profili seçilemez.' },
        { status: 400 }
      )
    }

    const sinif = cozumleUrunSinifi(urun)
    const haric = Array.isArray(haric_tut)
      ? haric_tut.map(s => String(s || '').trim()).filter(Boolean).slice(0, 30)
      : []

    let sablonMetin = ''
    if (sinif === 'tibbi_cihaz') {
      const { data: tcPrompt } = await supabase
        .from('cpr_prompts')
        .select('prompt_text')
        .eq('stil', 'tc_ihtiyac')
        .eq('aktif', true)
        .maybeSingle()
      sablonMetin = tcPrompt?.prompt_text || TIBBI_CIHAZ_IHTIYAC_PROMPT
    } else {
      const { data: promptKaydi, error: pErr } = await supabase
        .from('cpr_prompts')
        .select('prompt_text')
        .eq('stil', 'teg_ihtiyac')
        .eq('aktif', true)
        .maybeSingle()

      if (pErr || !promptKaydi) {
        return NextResponse.json(
          { success: false, error: 'TEG ihtiyaç promptu veritabanında bulunamadı.' },
          { status: 404 }
        )
      }
      sablonMetin = promptKaydi.prompt_text
    }

    const beyanModuAciklama =
      sinif === 'tibbi_cihaz'
        ? 'Tıbbi Cihaz resmi Kullanım Kılavuzu (IFU) fiziksel/mekanik koruma ve semptom yatıştırma çerçevesinde günlük yakınmalar üret.'
        : (beyan_modu === 'formulasyon_odagi'
            ? 'Resmi sağlık beyansız saf formülasyon ürünü — yalnızca günlük yaşam rutini ve beslenme desteği bağlamında yakınmalar üret.'
            : 'Onaylı fizyolojik sağlık beyanı çerçevesinde günlük ihtiyaç yakınmaları üret.')

    const prompt = sablonMetin
      .replace(/\{beyan_modu_aciklama\}/g, beyanModuAciklama)
      .replace(/\{beyan_metni\}/g, temizBeyan)
      .replace(/\{form\}/g, urun.farmasotik_form || 'Tıbbi Cihaz')
      .replace(/\{alt_kategori\}/g, urun.alt_kategori || 'Tıbbi Cihaz')
      .replace(/\{etki_mekanizmasi\}/g, urun.yas_ve_kullanim?.etki_mekanizmasi || 'Fiziksel / mekanik koruyucu etki')
      .replace(/\{hedef_profil\}/g, profil.promptProfilMetni)
      .replace(/\{yas_grubu\}/g, profil.etiket)
      .replace(/\{bilesenler\}/g, bilesenOzetMetni(urun.bilesenler))
      .replace(/\{gosterilen_ihtiyaclar\}/g, haric.length > 0 ? haric.map((x, i) => `${i + 1}. ${x}`).join('\n') : 'yok')

    const raw = await generateText(prompt, { temperature: 0.5, maxOutputTokens: 800 })
    const oneriler = parseIhtiyacListesi(raw, sinif)

    return NextResponse.json({
      success: true,
      oneriler,
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
