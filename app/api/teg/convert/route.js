import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'

export const maxDuration = 180

const YASAK_BEYAN_KELIMELERI =
  /\b(tedavi\s+eder|tedavi\s+etme|tedavisinde|iyileştirir|önler|şifa\s+verir|kesin\s+çözüm|hastalığını\s+geçirir|kür\s+olarak|reçete\s+edilir)\b/i

function formatBilesenListesi(bilesenler = []) {
  if (!Array.isArray(bilesenler) || bilesenler.length === 0) return 'belirtilmedi'
  return bilesenler
    .map(b => {
      const formStr = b.kimyasal_form ? ` (${b.kimyasal_form})` : ''
      const miktarStr = b.miktar !== null && b.miktar !== undefined ? ` — ${b.miktar} ${b.birim || ''}`.trimEnd() : ''
      const brdStr = b.brd_yuzde !== null && b.brd_yuzde !== undefined ? ` (%${b.brd_yuzde} BRD)` : ''
      const porStr = b.porsiyon ? ` [${b.porsiyon}]` : ''
      return `- ${b.ad}${formStr}${miktarStr}${brdStr}${porStr}`
    })
    .join('\n')
}

function formatOzellikListesi(ozellikler = []) {
  if (!Array.isArray(ozellikler) || ozellikler.length === 0) return 'belirtilmedi'
  return ozellikler.map(o => `- ${o}`).join('\n')
}

function ayirSistemVeKullanici(doluPrompt) {
  const metin = String(doluPrompt || '').trim()
  const idx = metin.indexOf('=== VAKA VERİSİ ===')
  if (idx === -1) return { systemPrompt: '', userPrompt: metin }
  return {
    systemPrompt: metin.slice(0, idx).trim(),
    userPrompt: metin.slice(idx).trim(),
  }
}

function temizleUcParagraf(hamMetin = '') {
  const temiz = String(hamMetin || '')
    .replace(/\r\n/g, '\n')
    .replace(/[*#]/g, '')
    .replace(/^[ \t]*(?:CLA[İIiı]M|PROPOS[İIiı]T[İIiı]ON|RECOMMENDAT[İIiı]ON|İhtiyaç|Formülasyon|Öneri)[ \t]*:[ \t]*/gim, '')
    .trim()

  const paragraflar = temiz.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  if (paragraflar.length > 3) {
    return [paragraflar[0], paragraflar.slice(1, -1).join(' '), paragraflar[paragraflar.length - 1]].join('\n\n')
  }
  return paragraflar.join('\n\n')
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      teg_urun_id,
      rakip_teg_id,
      beyan_metni,
      ihtiyac_cumlesi,
      stil = 'activist',
      yas_grubu = '11+ yaş',
    } = await request.json()

    const gecerliStiller = ['activist', 'reflector', 'theorist', 'pragmatist']
    if (!gecerliStiller.includes(stil)) {
      return NextResponse.json({ success: false, error: 'Geçersiz öğrenme stili.' }, { status: 400 })
    }

    const temizBeyan = String(beyan_metni || '').trim()
    const temizIhtiyac = String(ihtiyac_cumlesi || '').trim().replace(/^["'“”«»\s]+|["'“”«».\s]+$/g, '')

    if (!teg_urun_id || !temizBeyan || !temizIhtiyac) {
      return NextResponse.json(
        { success: false, error: 'TEG ürünü, onaylı sağlık beyanı ve günlük ihtiyaç cümlesi zorunludur.' },
        { status: 400 }
      )
    }

    // 1) Ana TEG ürününü kontrol et (yetki + kapsam)
    const onKontrol = await tegUrunIcerikDoldur(teg_urun_id, { yalnizOku: true })
    if (!onKontrol?.urun || !onKontrol.urun.aktif) {
      return NextResponse.json({ success: false, error: 'Aktif TEG ürünü bulunamadı.' }, { status: 404 })
    }
    if (auth.user.rol !== 'admin' && onKontrol.urun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
    }
    if (/melatonin/i.test(String(onKontrol.urun.mevzuat_uyarisi || ''))) {
      return NextResponse.json(
        { success: false, error: 'Bu ürün mevzuat gereği TEG kapsamı dışında işaretlenmiştir; TEG CPR üretilemez.' },
        { status: 400 }
      )
    }

    // 2) Lazy hydration: içerik kartı DB'de yoksa 1 kez oku ve kalıcı kaydet (rakip seçildiyse paralel)
    const [anaSonuc, rakipSonuc] = await Promise.all([
      onKontrol.urun.icerik_hazir ? Promise.resolve(onKontrol) : tegUrunIcerikDoldur(teg_urun_id),
      rakip_teg_id ? tegUrunIcerikDoldur(rakip_teg_id) : Promise.resolve(null),
    ])

    const anaUrun = anaSonuc?.urun || onKontrol.urun
    const rakipUrun = rakipSonuc?.urun || null

    if (!anaUrun.icerik_hazir) {
      return NextResponse.json(
        { success: false, error: `${anaUrun.urun_adi} için güvenilir etiket içerik tablosu bulunamadı.` },
        { status: 400 }
      )
    }

    // Seçilen beyanın ürünün resmi beyan listesinde bulunduğunu doğrula (varsa)
    if (Array.isArray(anaUrun.beyanlar) && anaUrun.beyanlar.length > 0) {
      const eslesiyor = anaUrun.beyanlar.some(
        b => b.beyan_metni.trim().toLocaleLowerCase('tr-TR') === temizBeyan.toLocaleLowerCase('tr-TR')
      )
      if (!eslesiyor) {
        return NextResponse.json(
          { success: false, error: 'Seçilen sağlık beyanı bu ürünün onaylı beyan listesinde yer almıyor.' },
          { status: 400 }
        )
      }
    }

    // 18+ yaş kontrolü
    const kontroller = Array.isArray(anaUrun.yas_ve_kullanim?.mevzuat_kontrolleri) ? anaUrun.yas_ve_kullanim.mevzuat_kontrolleri : []
    const onsekizUstuKisit = kontroller.some(k => Number(k?.yas_alt_siniri) >= 18) || /18 yaş altı/i.test(String(anaUrun.mevzuat_uyarisi || ''))
    if (onsekizUstuKisit && yas_grubu === '4-10 yaş') {
      return NextResponse.json(
        { success: false, error: 'Bu ürün 18 yaş altı bireylerde kullanılmaz; 4–10 yaş profili için önerilemez.' },
        { status: 400 }
      )
    }

    const { data: promptKaydi, error: pErr } = await supabase
      .from('cpr_prompts')
      .select('prompt_text')
      .eq('stil', 'teg_temel')
      .eq('aktif', true)
      .maybeSingle()

    if (pErr || !promptKaydi) {
      return NextResponse.json(
        { success: false, error: 'TEG CPR promptu (sql/039_teg_cpr_prompts.sql) veritabanında bulunamadı.' },
        { status: 404 }
      )
    }

    const rakipMetni = rakipUrun
      ? [
          `Ürün: ${rakipUrun.urun_adi} (${rakipUrun.farmasotik_form || 'belirtilmedi'})`,
          `Günlük Doz: ${rakipUrun.yas_ve_kullanim?.gunluk_doz || 'belirtilmedi'}`,
          `Bileşenler:\n${formatBilesenListesi(rakipUrun.bilesenler)}`,
          `Özellikler:\n${formatOzellikListesi(rakipUrun.ozellikler)}`,
        ].join('\n')
      : 'Rakip ürün seçilmedi.'

    const degiskenler = {
      stil,
      yas_grubu: String(yas_grubu || anaUrun.yas_ve_kullanim?.yas_grubu || '11+ yaş'),
      ihtiyac_cumlesi: temizIhtiyac,
      beyan_metni: temizBeyan,
      urun: anaUrun.urun_adi,
      form: anaUrun.farmasotik_form || 'Oral takviye',
      gunluk_doz: anaUrun.yas_ve_kullanim?.gunluk_doz || 'Etiket üzerinde belirtilen günlük doz esas alınır.',
      bilesenler: formatBilesenListesi(anaUrun.bilesenler),
      ozellikler: formatOzellikListesi(anaUrun.ozellikler),
      rakip_bilgisi: rakipMetni,
      mevzuat_uyarisi: anaUrun.mevzuat_uyarisi || 'yok',
    }

    const doluPrompt = promptKaydi.prompt_text.replace(/\{(\w+)\}/g, (yer, anahtar) =>
      anahtar in degiskenler ? String(degiskenler[anahtar] ?? '') : yer
    )
    const { systemPrompt, userPrompt } = ayirSistemVeKullanici(doluPrompt)

    const hamYanit = await generateText(userPrompt, {
      systemPrompt,
      temperature: 0.3,
      maxOutputTokens: 1200,
    })

    const cpr = temizleUcParagraf(hamYanit)
    const uyumlulukEslesme = cpr.match(YASAK_BEYAN_KELIMELERI)
    const uyumlulukUyarisi = uyumlulukEslesme
      ? `Metinde mevzuat açısından riskli ifade tespit edildi ("${uyumlulukEslesme[0]}"). Lütfen paylaşmadan önce kontrol edin veya yeniden üretin.`
      : ''

    return NextResponse.json({
      success: true,
      cpr,
      stil,
      resmi_beyan: temizBeyan,
      uyumluluk_uyarisi: uyumlulukUyarisi,
      mevzuat_uyarisi: anaUrun.mevzuat_uyarisi || '',
      kaynak_urun: {
        id: anaUrun.id,
        urun_adi: anaUrun.urun_adi,
        icerik_adresi: anaUrun.icerik_adresi || '',
        kaynak: anaSonuc?.kaynak || 'db',
      },
      rakip_urun: rakipUrun
        ? {
            id: rakipUrun.id,
            urun_adi: rakipUrun.urun_adi,
            icerik_adresi: rakipUrun.icerik_adresi || '',
            kaynak: rakipSonuc?.kaynak || 'db',
          }
        : null,
    })
  } catch (err) {
    console.error('TEG CPR üretim hatası:', err.message)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
