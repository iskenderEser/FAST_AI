import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'
import { getPubmedKaniti, olusturPromptKanitMetni } from '@/lib/pubmedHavuzu'
import { formatCprAsThreeParagraphs, extractCprParts } from '@/lib/cprParagraphFormatter'
import {
  cozumleTegProfil,
  ayiklaTegPubmedEtkeni,
  cozumleTegPubmedHedefi,
} from '@/lib/tegPubmedHelper'

export const maxDuration = 180

const YASAK_BEYAN_KELIMELERI =
  /\b(tedavi\s+eder|tedavi\s+etme|tedavisinde|iyileştirir|önler|şifa\s+verir|kesin\s+çözüm|hastalığını\s+geçirir|kür\s+olarak|reçete\s+edilir|TİTCK|Tarım\s+Bakanlığı|prospektüs|KÜB)\b/i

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

function cprMetniKur(hamMetin = '', urun = '') {
  const temiz = String(hamMetin || '')
    .replace(/\r\n/g, '\n')
    .replace(/[*#]/g, '')
    .replace(/^[ \t]*(?:CLA[İIiı]M|PROPOS[İIiı]T[İIiı]ON|RECOMMENDAT[İIiı]ON|İhtiyaç|Formülasyon|Öneri)[ \t]*(?::|$)[ \t]*/gim, '')
    .replace(/^[ \t]*[1-3]\.[ \t]+(?=[A-ZÇĞİÖŞÜ])/gm, '')
    .replace(/^[ \t]*(?:Özellik|Avantaj|Yarar)[ \t]*:[ \t]*/gim, '')
    .trim()

  const cpr = formatCprAsThreeParagraphs(temiz, { urun })
  if (cpr.split(/\n\s*\n/).filter(Boolean).length !== 3) {
    throw new Error('CPR üç paragraf bütünlüğünde üretilemedi, lütfen tekrar deneyin.')
  }
  return cpr
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      teg_urun_id,
      rakip_teg_id,
      beyan_metni,
      beyan_modu: istekBeyanModu,
      ihtiyac_cumlesi,
      stil = 'activist',
      yas_grubu = '11+ yaş',
      cinsiyet = 'genel',
      secili_kanit,
    } = await request.json()

    const gecerliStiller = ['activist', 'reflector', 'theorist', 'pragmatist']
    if (!gecerliStiller.includes(stil)) {
      return NextResponse.json({ success: false, error: 'Geçersiz öğrenme stili.' }, { status: 400 })
    }

    const temizBeyan = String(beyan_metni || '').trim()
    const temizIhtiyac = String(ihtiyac_cumlesi || '').trim().replace(/^["'“”«»\s]+|["'“”«».\s]+$/g, '')

    if (!teg_urun_id || !temizBeyan || !temizIhtiyac) {
      return NextResponse.json(
        { success: false, error: 'TEG ürünü, tanıtım beyanı ve günlük ihtiyaç cümlesi zorunludur.' },
        { status: 400 }
      )
    }

    // 1) Ana TEG ürününü kontrol et (yetki + kapsam)
    const onKontrol = await tegUrunIcerikDoldur(teg_urun_id, { yalnizOku: true })
    if (!onKontrol?.urun || !onKontrol.urun.aktif) {
      return NextResponse.json({ success: false, error: 'Aktif TEG ürünü bulunamadı.' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && onKontrol.urun.firma_id !== auth.user.firma_id) {
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('teg_aktif')
        .eq('id', auth.user.firma_id)
        .maybeSingle()
      if (!fRow?.teg_aktif) {
        return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
      }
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

    // Seçilen beyanın ürünün resmi beyan veya formülasyon odağı listesinde bulunduğunu doğrula
    let cozumlenenBeyanModu = istekBeyanModu === 'formulasyon_odagi' ? 'formulasyon_odagi' : 'resmi_beyan'
    if (Array.isArray(anaUrun.beyanlar) && anaUrun.beyanlar.length > 0) {
      const eslesenBeyanObj = anaUrun.beyanlar.find(
        b => b.beyan_metni.trim().toLocaleLowerCase('tr-TR') === temizBeyan.toLocaleLowerCase('tr-TR')
      )
      if (!eslesenBeyanObj) {
        return NextResponse.json(
          { success: false, error: 'Seçilen tanıtım beyanı bu ürünün onaylı listesinde yer almıyor.' },
          { status: 400 }
        )
      }
      cozumlenenBeyanModu = eslesenBeyanObj.beyan_modu === 'formulasyon_odagi' ? 'formulasyon_odagi' : 'resmi_beyan'
    }

    // 18+ yaş kontrolü
    const profil = cozumleTegProfil(yas_grubu, cinsiyet)
    const kontroller = Array.isArray(anaUrun.yas_ve_kullanim?.mevzuat_kontrolleri) ? anaUrun.yas_ve_kullanim.mevzuat_kontrolleri : []
    const onsekizUstuKisit = kontroller.some(k => Number(k?.yas_alt_siniri) >= 18) || /18 yaş altı/i.test(String(anaUrun.mevzuat_uyarisi || ''))
    if (onsekizUstuKisit && profil.yasGrubu === '4-10 yaş') {
      return NextResponse.json(
        { success: false, error: 'Bu ürün 18 yaş altı bireylerde kullanılmaz; 4–10 yaş profili için önerilemez.' },
        { status: 400 }
      )
    }

    // 3) Prompt ve PubMed klinik çalışma kanıtını paralel getir
    const anaEtken = ayiklaTegPubmedEtkeni(anaUrun, temizBeyan)
    const rakipEtken = rakipUrun ? ayiklaTegPubmedEtkeni(rakipUrun, '') : ''
    const pubmedHedefi = cozumleTegPubmedHedefi({
      beyanMetni: temizBeyan,
      beyanModu: cozumlenenBeyanModu,
      altKategori: anaUrun.alt_kategori,
    })

    const pubmedGetir = async () => {
      const ozelKanitlar = Array.isArray(secili_kanit?.kanitlar) ? secili_kanit.kanitlar : []
      if (ozelKanitlar.length > 0) {
        const ozelDuzey = secili_kanit?.kanit_duzeyi === 'karsilastirmali' ? 'karsilastirmali' : 'urun_klinik'
        return {
          kanitDuzeyi: ozelDuzey,
          kanitlar: ozelKanitlar,
          promptMetni: olusturPromptKanitMetni(ozelDuzey, ozelKanitlar),
        }
      }
      if (!anaEtken || !pubmedHedefi) {
        return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor' }
      }
      return getPubmedKaniti({
        etken_madde: anaEtken,
        rakip_etken: rakipEtken,
        endikasyon: pubmedHedefi,
        kullanim_sekli: anaUrun.farmasotik_form || 'Oral takviye',
        hasta_profili: profil.pubmedProfili,
      })
    }

    const [{ data: promptKaydi, error: pErr }, pubmedSonucu] = await Promise.all([
      supabase
        .from('cpr_prompts')
        .select('id, prompt_text')
        .eq('stil', 'teg_temel')
        .eq('aktif', true)
        .maybeSingle(),
      pubmedGetir(),
    ])

    if (pErr || !promptKaydi) {
      return NextResponse.json(
        { success: false, error: 'TEG CPR promptu veritabanında bulunamadı.' },
        { status: 404 }
      )
    }

    const rakipMetni = rakipUrun
      ? [
          `Rakip Form: ${rakipUrun.farmasotik_form || 'belirtilmedi'}`,
          `Rakip Bileşenler (ticari marka adını kullanma, yalnızca karşı düşen bileşen/tuz formunu kullan):\n${formatBilesenListesi(rakipUrun.bilesenler)}`,
          `Rakip Özellikler:\n${formatOzellikListesi(rakipUrun.ozellikler)}`,
        ].join('\n')
      : 'Rakip ürün seçilmedi.'

    const gunlukDoz = anaUrun.yas_ve_kullanim?.gunluk_doz || 'Günde 1 porsiyon'
    const degiskenler = {
      stil,
      beyan_modu: cozumlenenBeyanModu,
      hedef_profil: profil.promptProfilMetni,
      yas_grubu: profil.etiket,
      ihtiyac_cumlesi: temizIhtiyac,
      beyan_metni: temizBeyan,
      urun: anaUrun.urun_adi,
      form: anaUrun.farmasotik_form || 'Oral takviye',
      gunluk_doz: gunlukDoz,
      bilesenler: formatBilesenListesi(anaUrun.bilesenler),
      ozellikler: formatOzellikListesi(anaUrun.ozellikler),
      rakip_bilgisi: rakipMetni,
      klinik_kanit: pubmedSonucu.promptMetni || 'bulunmuyor',
      mevzuat_uyarisi: anaUrun.mevzuat_uyarisi || 'yok',
    }

    const doluPrompt = promptKaydi.prompt_text.replace(/\{(\w+)\}/g, (yer, anahtar) =>
      anahtar in degiskenler ? String(degiskenler[anahtar] ?? '') : yer
    )
    const { systemPrompt, userPrompt } = ayirSistemVeKullanici(doluPrompt)

    const hamYanit = await generateText(userPrompt, {
      systemPrompt,
      temperature: 0.3,
      maxOutputTokens: 1600,
    })

    const cpr = cprMetniKur(hamYanit, anaUrun.urun_adi)
    const parts = extractCprParts(cpr)

    const uyumlulukEslesme = cpr.match(YASAK_BEYAN_KELIMELERI)
    const uyumlulukUyarisi = uyumlulukEslesme
      ? `Metinde mevzuat açısından riskli ifade tespit edildi ("${uyumlulukEslesme[0]}"). Lütfen paylaşmadan önce kontrol edin veya yeniden üretin.`
      : ''

    // Kalite geri bildirim ve raporlama takibi (urun_id ilaç FK'sına bağlı olduğu için null bırakılır; raporlar uretilen_cpr içinden TEG ürün adını eşleştirir)
    let feedbackId = null
    if (auth.user.kullanici_id) {
      const { data: fbRow, error: fbErr } = await supabase
        .from('cpr_feedback')
        .insert({
          kullanici_id: auth.user.kullanici_id,
          firma_id: auth.user.firma_id || anaUrun.firma_id || null,
          urun_id: null,
          prompt_id: promptKaydi.id,
          stil,
          claim: temizIhtiyac,
          uretilen_cpr: cpr,
          arsivlendi: false,
          nedenler: null,
        })
        .select('id')
        .maybeSingle()

      if (fbErr) {
        console.error('TEG feedback kayıt hatası:', fbErr.message)
      } else {
        feedbackId = fbRow?.id ?? null
      }
    }

    return NextResponse.json({
      success: true,
      cpr,
      parts,
      stil,
      beyan_modu: cozumlenenBeyanModu,
      resmi_beyan: temizBeyan,
      gunluk_doz: gunlukDoz,
      hasta_profili_etiket: profil.etiket,
      populasyon_norm: profil.populasyonNorm,
      pubmed_kanit_duzeyi: pubmedSonucu.kanitDuzeyi || 'yok',
      pubmed_kanitlari: Array.isArray(pubmedSonucu.kanitlar) ? pubmedSonucu.kanitlar : [],
      feedback_id: feedbackId,
      uyumluluk_uyarisi: uyumlulukUyarisi,
      mevzuat_uyarisi: anaUrun.mevzuat_uyarisi || '',
      kaynak_urun: {
        id: anaUrun.id,
        urun_adi: anaUrun.urun_adi,
        alt_kategori: anaUrun.alt_kategori || '',
        farmasotik_form: anaUrun.farmasotik_form || '',
        icerik_adresi: anaUrun.icerik_adresi || '',
        kaynak: anaSonuc?.kaynak || 'db',
      },
      rakip_urun: rakipUrun
        ? {
            id: rakipUrun.id,
            urun_adi: rakipUrun.urun_adi,
            etken: rakipEtken,
            farmasotik_form: rakipUrun.farmasotik_form || '',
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
