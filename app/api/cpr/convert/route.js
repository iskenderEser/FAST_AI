import { NextResponse } from 'next/server'
import { generateText } from '@/lib/aiClient'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { getUrunEndikasyonlari, bulEndikasyon } from '@/lib/urunEndikasyon'
import { extractCanonicalTrIngredients } from '@/lib/openFdaClient'
import { getRakipBilgisi } from '@/lib/urunHavuzu'
import { getPubmedKaniti, olusturPromptKanitMetni } from '@/lib/pubmedHavuzu'
import { normalizeHastaProfili, olusturHastaProfiliEtiketi, bulEngelleyiciProfilUyarisi } from '@/lib/hastaProfili'
import { formatCprAsThreeParagraphs, extractCprParts } from '@/lib/cprParagraphFormatter'

const ILERI_YAS_DOZ_AYARI_KALIBI = /\b(doz\s*(?:ayar|azalt|düşür|kısıtla)|düşük\s+doz|yarı\s+doz|dozu\s*(?:azalt|düşür))\b/i
const PEDIATRIK_POZOLOJI_KALIBI = /\b(mg\s*\/\s*kg|mcg\s*\/\s*kg|çocuk|pediatrik|bebek|aylık|\d+\s*-\s*\d+\s*yaş|\d+\s*kg)\b/i

function cozumleProfilPozolojisi(pozoloji, aktifHastaProfili, populasyonUyarilari) {
  if (aktifHastaProfili.yas_grubu === 'cocuk') {
    if (PEDIATRIK_POZOLOJI_KALIBI.test(String(pozoloji || ''))) return pozoloji
    return 'Bu yaş grubu için sayısal doz söylemeden doğrudan ürün önerisini sor.'
  }
  if (aktifHastaProfili.yas_grubu === 'ileri_yas') {
    const ileriYasNotu = String(populasyonUyarilari?.ileri_yas || '')
    if (ILERI_YAS_DOZ_AYARI_KALIBI.test(ileriYasNotu)) {
      return 'Doz belirtmeden doğrudan ürün önerisini sor.'
    }
  }
  return pozoloji
}

async function generateArkaPlanAtcClaim({
  hastaSikayeti,
  atcKodu4,
  atcAciklama,
  etkenMadde,
  endikasyon,
}) {
  const prompt = `Sen deneyimli bir poliklinik hekimisin.
Hastanın günlük dilde söylediği aşağıdaki HASTA ŞİKÂYETİNİ, hekimin belleğinde doğrudan karşılığı olan KISA VE DOĞAL BİR MEDİKAL KLİNİK TABLO İFADESİNE (atc_claims) çevir.

4. SEVİYE ATC GRUBU: ${atcKodu4}${atcAciklama ? ` — ${atcAciklama}` : ''}
${etkenMadde ? `ETKEN MADDE: ${etkenMadde}` : ''}
ŞİKÂYETİN ONAYLI ENDİKASYONU: ${endikasyon}
HASTA ŞİKÂYETİ: "${hastaSikayeti}"

KESİN KURALLAR:
1. Yalnızca 5-12 kelimelik tek bir medikal klinik durum/tablo tamlaması yaz (Örn: "Akut bakteriyel tonsillofarenjite bağlı şiddetli yutkunma ağrısı" veya "Hareketle şiddetlenen akut mekanik bel ağrısı").
2. Ürün adı, ilaç adı, doz bilgisi, tırnak işareti, başlık veya tam soru cümlesi YAZMA.
3. Onaylı endikasyon çerçevesinin dışına çıkma; poliklinik hekiminin doğal tıbbi dilini kullan.

Sadece tek satır medikal klinik tablo ifadesi:`

  const raw = await generateText(prompt, {
    temperature: 0.2,
    maxOutputTokens: 120,
  })

  return String(raw || '')
    .replace(/\r?\n/g, ' ')
    .replace(/^["'“”«»\-*•\s]+|["'“”«».\s]+$/g, '')
    .trim()
}

// Şikâyetin endikasyonunu bulur. Kayıtlı ad ürünün listesinde yoksa AI listeden birini seçer.
async function cozumleEndikasyon({ satirlar, endikasyon, hastaSikayeti }) {
  const kayitli = bulEndikasyon(satirlar, endikasyon)
  if (kayitli) return kayitli
  if (satirlar.length === 1) return satirlar[0]

  const liste = satirlar.map((s, i) => `${i + 1}. ${s.endikasyon}`).join('\n')
  const yanit = await generateText(
    `Aşağıdaki hasta şikâyeti, listedeki endikasyonlardan en çok hangisine uyuyor?

HASTA ŞİKÂYETİ: "${hastaSikayeti}"

ENDİKASYONLAR:
${liste}

Yalnızca endikasyonun numarasını yaz:`,
    { temperature: 0, maxOutputTokens: 10 }
  )

  const secilen = satirlar[Number(String(yanit).match(/\d+/)?.[0]) - 1]
  if (!secilen) throw new Error('Hasta şikâyetinin endikasyonu belirlenemedi, lütfen tekrar deneyin.')
  return secilen
}

function temizleClaimCumlesi(hamClaim) {
  return String(hamClaim || '')
    .replace(/\r\n/g, '\n')
    .replace(/[*#]/g, '')
    .replace(/^[ \t]*CLA[İIiı]M[ \t]*:[ \t]*/i, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// Yanıttaki işaretleri ve başlıkları temizler; Claim, Proposition ve Recommendation'ı üç paragraf olarak verir.
function cprMetniKur(hamYanit, { urun, rakipMolecules }) {
  const temiz = String(hamYanit || '')
    .replace(/\r\n/g, '\n')
    .replace(/[*#]/g, '')
    .replace(/^[ \t]*(?:CLA[İIiı]M|PROPOS[İIiı]T[İIiı]ON|RECOMMENDAT[İIiı]ON)[ \t]*(?::|$)[ \t]*/gim, '')
    .replace(/^[ \t]*[1-3]\.[ \t]+(?=[A-ZÇĞİÖŞÜ])/gm, '')
    .replace(/^[ \t]*(?:Özellik|Avantaj|Yarar)[ \t]*:[ \t]*/gim, '')
    .trim()

  const cpr = formatCprAsThreeParagraphs(temiz, { urun, rakipMolecules })
  if (cpr.split(/\n\s*\n/).filter(Boolean).length !== 3) {
    throw new Error('CPR eksik üretildi, lütfen tekrar deneyin.')
  }
  return cpr
}

function sablonuDoldur(sablon, degiskenler) {
  return sablon.replace(/\{(\w+)\}/g, (yer, anahtar) =>
    anahtar in degiskenler ? String(degiskenler[anahtar] ?? '') : yer
  )
}

// Kuralları (developer/system rolü) ve vaka verisini (user rolü) birbirinden ayırır.
function ayirSistemVeKullaniciPromptu(doluPrompt) {
  const metin = String(doluPrompt || '').trim()
  const ayiriciEslesme = metin.match(/\n(?=(?:===\s*VAKA VERİSİ\s*===|ŞİMDİ SIRA SENDE)\b)/)
  if (!ayiriciEslesme || ayiriciEslesme.index === undefined) {
    return { systemPrompt: '', userPrompt: metin }
  }
  return {
    systemPrompt: metin.slice(0, ayiriciEslesme.index).trim(),
    userPrompt: metin.slice(ayiriciEslesme.index).trim(),
  }
}

// Rakibin KÜB'ü web'de arandığı için üretim uzun sürebilir (saniye)
export const maxDuration = 180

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
      ozellikler,
      claim,
      problem,
      hasta_sikayeti,
      atc_claim,
      endikasyon,
      kullanim_sekli,
      rakip,
      rakip_etken,
      rakip_form,
      hasta_profili,
      secili_kanit,
    } = await request.json()

    const aktifHastaProfili = normalizeHastaProfili(hasta_profili)
    const hastaProfiliEtiketi = olusturHastaProfiliEtiketi(aktifHastaProfili)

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
      .select('id, firma_id, atc_kodu, atc_kodu_4, etken_madde, populasyon_uyarilari')
      .eq('id', urun_id)
      .eq('aktif', true)
      .single()

    if (!urunKaydi) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== aktifFirmaId) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    if (!urunKaydi.atc_kodu_4) {
      return NextResponse.json(
        { error: 'Bu ürün için 4. seviye ATC kodu tanımlanmamış.' },
        { status: 400 }
      )
    }

    const engelleyiciUyari = bulEngelleyiciProfilUyarisi(urunKaydi.populasyon_uyarilari, aktifHastaProfili)
    if (engelleyiciUyari) {
      return NextResponse.json(
        {
          error: `${urun}, ${engelleyiciUyari.kriterEtiketi} profili için tanıtıma kapalıdır: ${engelleyiciUyari.mesaj}`,
        },
        { status: 400 }
      )
    }

    const secilenHastaSikayeti = String(hasta_sikayeti || problem || claim || '').trim()

    if (!stil || !urun || !secilenHastaSikayeti || !kullanim_sekli) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const validStiller = ['activist', 'reflector', 'theorist', 'pragmatist']
    if (!validStiller.includes(stil)) {
      return NextResponse.json({ error: 'Geçersiz stil' }, { status: 400 })
    }

    const endikasyonSatirlari = await getUrunEndikasyonlari(urunKaydi.id)
    if (endikasyonSatirlari.length === 0) {
      return NextResponse.json(
        { error: 'Bu ürün için endikasyon ve pozoloji tanımlanmamış.' },
        { status: 400 }
      )
    }

    // İki aşamalı üretim: aktif "claim" promptu varsa 1. aşamada KÜB'lerden yalıtılmış Claim, 2. aşamada Proposition + Recommendation üretilir
    const { data: aktifPromptlar, error } = await supabase
      .from('cpr_prompts')
      .select('id, stil, prompt_text')
      .in('stil', ['claim', 'temel'])
      .eq('aktif', true)

    const temelPromptKaydi = (aktifPromptlar || []).find(p => p.stil === 'temel')
    const claimPromptKaydi = (aktifPromptlar || []).find(p => p.stil === 'claim')

    if (error || !temelPromptKaydi) {
      return NextResponse.json({ error: 'Prompt bulunamadı' }, { status: 404 })
    }

    const temizHastaSikayeti = secilenHastaSikayeti.replace(/^["'“”«»\s]+|["'“”«».\s]+$/g, '')
    const secilenEndikasyon = await cozumleEndikasyon({
      satirlar: endikasyonSatirlari,
      endikasyon,
      hastaSikayeti: secilenHastaSikayeti,
    })
    const pozoloji = secilenEndikasyon.pozoloji
    const promptPozoloji = cozumleProfilPozolojisi(
      pozoloji,
      aktifHastaProfili,
      urunKaydi.populasyon_uyarilari
    )

    // Kayıtlı onaylı atc_claim varsa kullanılır, yoksa CPR ile aynı anda üretilir.
    // NOT: Veritabanına (atc_problems / atc_claims) kayıt BU AŞAMADA YAPILMAZ; yalnızca PDF Olarak Kaydet aşamasında yapılır.
    const atcClaimGetir = async () => {
      const kayitliAtcClaim = String(atc_claim || '').trim()
      if (kayitliAtcClaim) return kayitliAtcClaim

      const { data: atc4Row } = await supabase
        .from('atc_kodlari')
        .select('aciklama')
        .eq('kod', urunKaydi.atc_kodu_4)
        .maybeSingle()

      return generateArkaPlanAtcClaim({
        hastaSikayeti: secilenHastaSikayeti,
        atcKodu4: urunKaydi.atc_kodu_4,
        atcAciklama: atc4Row?.aciklama || '',
        etkenMadde: urunKaydi.etken_madde,
        endikasyon: secilenEndikasyon.endikasyon,
      })
    }

    let hamCpr = ''
    let rakipSonucu = null
    let pubmedSonucu = { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor' }
    let cozumlenenAtcClaim = ''

    const rakipVePubmedGetir = async () => {
      const girilenRakipEtken = String(rakip_etken || '').trim()
      const girilenRakipAd = String(rakip || '').trim()

      // Stepper ile seçilmiş mevcut bir çalışma ile CPR yeniden yazılıyorsa PubMed'e tekrar gitme
      const ozelKanitlar = Array.isArray(secili_kanit?.kanitlar) ? secili_kanit.kanitlar : []
      if (ozelKanitlar.length > 0) {
        const ozelDuzey = secili_kanit?.kanit_duzeyi === 'karsilastirmali' ? 'karsilastirmali' : 'urun_klinik'
        const cozumlenenRakip = await getRakipBilgisi({ rakip, rakip_etken, rakip_form })
        return {
          cozumlenenRakip,
          cozumlenenPubmed: {
            kanitDuzeyi: ozelDuzey,
            kanitlar: ozelKanitlar,
            promptMetni: olusturPromptKanitMetni(ozelDuzey, ozelKanitlar),
            kaynak: 'secili',
          },
        }
      }

      if (girilenRakipEtken || !girilenRakipAd) {
        const [cozumlenenRakip, cozumlenenPubmed] = await Promise.all([
          getRakipBilgisi({ rakip, rakip_etken, rakip_form }),
          getPubmedKaniti({
            etken_madde: urunKaydi.etken_madde,
            rakip_etken: girilenRakipEtken,
            endikasyon: secilenEndikasyon.endikasyon,
            kullanim_sekli,
            hasta_profili: aktifHastaProfili,
          }),
        ])
        return { cozumlenenRakip, cozumlenenPubmed }
      }

      const cozumlenenRakip = await getRakipBilgisi({ rakip, rakip_etken, rakip_form })
      const cozumlenenPubmed = await getPubmedKaniti({
        etken_madde: urunKaydi.etken_madde,
        rakip_etken: cozumlenenRakip.etkenMadde,
        endikasyon: secilenEndikasyon.endikasyon,
        kullanim_sekli,
        hasta_profili: aktifHastaProfili,
      })
      return { cozumlenenRakip, cozumlenenPubmed }
    }

    if (claimPromptKaydi) {
      // 1. AŞAMA (Yalıtılmış Kör Claim): Ajan ürün ve rakip KÜB'ünü hiç görmeden gerçek hayat etkisini üretir
      const doluClaimPrompt = sablonuDoldur(claimPromptKaydi.prompt_text, {
        hasta_sikayeti: temizHastaSikayeti,
        endikasyon: secilenEndikasyon.endikasyon,
        hasta_profili: hastaProfiliEtiketi,
      })
      const { systemPrompt: claimSys, userPrompt: claimUsr } = ayirSistemVeKullaniciPromptu(doluClaimPrompt)

      const [hamClaim, disVeri, cozumlenenAtc] = await Promise.all([
        generateText(claimUsr, { systemPrompt: claimSys, temperature: 0.4, maxOutputTokens: 300 }),
        rakipVePubmedGetir(),
        atcClaimGetir(),
      ])

      rakipSonucu = disVeri.cozumlenenRakip
      pubmedSonucu = disVeri.cozumlenenPubmed
      cozumlenenAtcClaim = cozumlenenAtc
      const claimCumlesi = temizleClaimCumlesi(hamClaim)

      // 2. AŞAMA (Proposition + Recommendation): Sabitlenmiş gerçek Claim üzerine KÜB ve PubMed verileriyle inşa edilir
      const doluTemelPrompt = sablonuDoldur(temelPromptKaydi.prompt_text, {
        claim_cumlesi:  claimCumlesi,
        hasta_sikayeti: temizHastaSikayeti,
        hasta_profili:  hastaProfiliEtiketi,
        endikasyon:     secilenEndikasyon.endikasyon,
        urun,
        etken_madde:    urunKaydi.etken_madde || 'belirtilmedi',
        kullanim_sekli,
        pozoloji:       promptPozoloji,
        ozellikler:     Array.isArray(ozellikler)
          ? ozellikler.map(o => `- ${o}`).join('\n')
          : (ozellikler || ''),
        rakip_bilgisi:  rakipSonucu.rakipBilgisi,
        klinik_kanit:   pubmedSonucu.promptMetni,
      })
      const { systemPrompt: temelSys, userPrompt: temelUsr } = ayirSistemVeKullaniciPromptu(doluTemelPrompt)
      const hamPropVeRec = await generateText(temelUsr, {
        systemPrompt: temelSys,
        temperature: 0.3,
        maxOutputTokens: 1600,
      })

      // Ajan 2. aşamada Claim'i tekrar yazdıysa mükerrer ilk paragrafı ayıkla
      const altBloklar = String(hamPropVeRec || '')
        .trim()
        .split(/\n\s*\n/)
        .map(b => b.trim())
        .filter(Boolean)
      const temizAltMetin =
        altBloklar.length >= 3 && /^["'“”]/.test(altBloklar[0])
          ? altBloklar.slice(1).join('\n\n')
          : altBloklar.join('\n\n')

      hamCpr = `${claimCumlesi}\n\n${temizAltMetin}`
    } else {
      // Bütünleşik tek aşamalı akış
      const disVeri = await rakipVePubmedGetir()
      rakipSonucu = disVeri.cozumlenenRakip
      pubmedSonucu = disVeri.cozumlenenPubmed

      const prompt = sablonuDoldur(temelPromptKaydi.prompt_text, {
        hasta_sikayeti: temizHastaSikayeti,
        hasta_profili:  hastaProfiliEtiketi,
        endikasyon:     secilenEndikasyon.endikasyon,
        urun,
        etken_madde:    urunKaydi.etken_madde || 'belirtilmedi',
        kullanim_sekli,
        pozoloji:       promptPozoloji,
        ozellikler:     Array.isArray(ozellikler)
          ? ozellikler.map(o => `- ${o}`).join('\n')
          : (ozellikler || ''),
        rakip_bilgisi:  rakipSonucu.rakipBilgisi,
        klinik_kanit:   pubmedSonucu.promptMetni,
      })

      const { systemPrompt, userPrompt } = ayirSistemVeKullaniciPromptu(prompt)
      const [tekAsamaYanit, cozumlenenAtc] = await Promise.all([
        generateText(userPrompt, { systemPrompt, temperature: 0.3, maxOutputTokens: 2000 }),
        atcClaimGetir(),
      ])
      hamCpr = tekAsamaYanit
      cozumlenenAtcClaim = cozumlenenAtc
    }

    const cpr = cprMetniKur(hamCpr, {
      urun,
      rakipMolecules: extractCanonicalTrIngredients(rakipSonucu.etkenMadde),
    })
    const parts = extractCprParts(cpr)

    // Kalite geri bildirim takibi için üretim logu (arsivlendi: false olarak başlar)
    const { data: feedbackData, error: feedbackError } = await supabase
      .from('cpr_feedback')
      .insert({
        kullanici_id: aktifKullaniciId,
        firma_id:     aktifFirmaId,
        urun_id,
        prompt_id:    temelPromptKaydi.id,
        stil,
        claim:        secilenHastaSikayeti,
        uretilen_cpr: cpr,
        arsivlendi:   false,
        nedenler:     null,
      })
      .select('id')
      .single()

    if (feedbackError) {
      console.error('Feedback log hatası:', feedbackError.message)
    }

    return NextResponse.json({
      success:        true,
      cpr,
      hasta_sikayeti: secilenHastaSikayeti,
      endikasyon:     secilenEndikasyon.endikasyon,
      pozoloji,
      atc_claim:      cozumlenenAtcClaim,
      parts,
      rakip_kub_kaynagi: rakipSonucu.kaynak,
      pubmed_kanit_duzeyi: pubmedSonucu.kanitDuzeyi,
      pubmed_kanitlari: pubmedSonucu.kanitlar,
      hasta_profili_etiket: hastaProfiliEtiketi,
      prompt_id:      temelPromptKaydi.id,
      feedback_id:    feedbackData?.id ?? null,
    })
  } catch (err) {
    console.error('API HATA:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
