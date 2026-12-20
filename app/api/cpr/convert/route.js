import { NextResponse } from 'next/server'
import { generateText } from '@/lib/aiClient'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { resolveRakipBilgisiWithOpenFda } from '@/lib/openFdaClient'
import { formatCprAsThreeParagraphs } from '@/lib/cprParagraphFormatter'
import { formatEtkenMaddeKubTr } from '@/lib/etkenMaddeUtils'
import { recordSelectedProductClaim } from '@/lib/urunClaimsService'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      kullanici_id,
      firma_id,
      urun_id,
      stil,
      urun,
      etken_madde,
      endikasyonlar,
      ozellikler,
      claim,
      problem,
      kullanim_sekli,
      pozoloji,
      rakip,
      rakip_etken,
      rakip_form
    } = await request.json()

    if (auth.user.rol !== 'admin') {
      if ((kullanici_id && kullanici_id !== auth.user.kullanici_id) || (firma_id && firma_id !== auth.user.firma_id)) {
        return NextResponse.json({ success: false, error: 'Yetkisiz kullanıcı veya firma bilgisi' }, { status: 403 })
      }
    }

    const aktifKullaniciId = auth.user.rol === 'admin' ? (kullanici_id || auth.user.kullanici_id) : auth.user.kullanici_id
    const aktifFirmaId = auth.user.rol === 'admin' ? (firma_id || auth.user.firma_id) : auth.user.firma_id

    if (!aktifKullaniciId || !aktifFirmaId || !urun_id) {
      return NextResponse.json({ error: 'Kullanıcı, firma ve ürün bilgisi gerekli' }, { status: 400 })
    }

    const { data: urunKaydi } = await supabase
      .from('urunler')
      .select('*')
      .eq('id', urun_id)
      .eq('aktif', true)
      .single()

    if (!urunKaydi) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== aktifFirmaId) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    if (!stil || !urun || !claim || !problem || !kullanim_sekli || !pozoloji) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const validStiller = ['activist', 'reflector', 'theorist', 'pragmatist']
    if (!validStiller.includes(stil)) {
      return NextResponse.json({ error: 'Geçersiz stil' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('cpr_prompts')
      .select('id, prompt_text')
      .eq('stil', stil)
      .eq('aktif', true)
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Prompt bulunamadı' }, { status: 404 })
    }

    const ozelliklerKaynak = Array.isArray(urunKaydi.ozellikler) && urunKaydi.ozellikler.length > 0
      ? urunKaydi.ozellikler
      : ozellikler
    const ozelliklerStr = Array.isArray(ozelliklerKaynak)
      ? ozelliklerKaynak.join(' | ')
      : (ozelliklerKaynak || '')

    const urunEtkenNorm = formatEtkenMaddeKubTr(urunKaydi.etken_madde || etken_madde || '')
    const urunEndikasyonList = Array.isArray(urunKaydi.endikasyonlar) && urunKaydi.endikasyonlar.length > 0
      ? urunKaydi.endikasyonlar
      : (Array.isArray(endikasyonlar) ? endikasyonlar : [])
    const endikasyonlarStr = urunEndikasyonList.length > 0
      ? urunEndikasyonList.join(' | ')
      : (problem || 'Ürün özellikleriyle uyumlu onaylı endikasyonlar')

    // Rakip bilgisi — ad, etken madde (düz boşluklu kombinasyon dahil) ve seçili farmasötik forma göre openFDA doğrulaması
    const { rakipBilgisi } = await resolveRakipBilgisiWithOpenFda({ rakip, rakip_etken, rakip_form })

    const sablonDegiskenleri = {
      urun,
      etken_madde:    urunEtkenNorm || 'Belirtilmedi (ürün özelliklerinden esas al)',
      endikasyonlar:  endikasyonlarStr,
      ozellikler:     ozelliklerStr,
      claim,
      problem,
      kullanim_sekli,
      pozoloji,
      rakip_bilgisi:  rakipBilgisi,
    }

    const finalPrompt = data.prompt_text.replace(
      /\{(urun|etken_madde|endikasyonlar|ozellikler|claim|problem|kullanim_sekli|pozoloji|rakip_bilgisi)\}/g,
      (_, anahtar) => String(sablonDegiskenleri[anahtar] ?? '')
    )

    const rawCpr = await generateText(finalPrompt, {
      temperature: 0.3,
      maxOutputTokens: 1000
    })
    const cpr = formatCprAsThreeParagraphs(rawCpr, { urun, rakip_etken })

    // Sahada seçilen hasta şikâyetini (yeni AI önerisiyse 15 sınırına kadar kalıcı olarak, mevcutsa secim_sayisi+1) kaydet
    await recordSelectedProductClaim({
      urun_id: urunKaydi.id,
      atc_kodu: urunKaydi.atc_kodu || '',
      claim,
      problem,
    })

    // Her CPR üretiminde otomatik log — arsivlendi: false olarak başlar
    const { data: feedbackData, error: feedbackError } = await supabase
      .from('cpr_feedback')
      .insert({
        kullanici_id: aktifKullaniciId,
        firma_id:     aktifFirmaId,
        urun_id,
        prompt_id:    data.id,
        stil,
        claim,
        uretilen_cpr: cpr,
        arsivlendi:   false,
        nedenler:     null
      })
      .select('id')
      .single()

    if (feedbackError) {
      console.error('Feedback log hatası:', feedbackError.message)
    }

    return NextResponse.json({
      success:     true,
      cpr,
      prompt_id:   data.id,
      feedback_id: feedbackData?.id ?? null
    })
  } catch (err) {
    console.error('API HATA:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
