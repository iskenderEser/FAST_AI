import { NextResponse } from 'next/server'
import { generateText } from '@/lib/aiClient'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { getUrunEndikasyonlari, bulEndikasyon } from '@/lib/urunEndikasyon'
import { extractCanonicalTrIngredients, resolveRakipBilgisiWithOpenFda } from '@/lib/openFdaClient'
import { getRakipBilgisi } from '@/lib/urunHavuzu'
import { formatCprAsThreeParagraphs, extractCprParts, fixCombinationConjunctions } from '@/lib/cprParagraphFormatter'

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

// v4: Ajan yalnızca etkiyi yazar; hasta şikâyeti burada eklenerek Claim cümlesi tamamlanır.
function claimCumlesiKur(hastaSikayeti, hamEtki) {
  const sikayet = String(hastaSikayeti || '')
    .trim()
    .replace(/^["'“”«»\s]+|["'“”«».\s]+$/g, '')

  // Ajanın eklediği kalın yazı işaretleri (*) temizlenir
  let etki = String(hamEtki || '').replace(/\*/g, '').replace(/\s+/g, ' ').trim()

  // Ajan cümlenin tamamını yazdıysa yalnızca etki kısmını al
  const bolunmus = etki.split(/diyen hastalarınız\s*,?/i)
  if (bolunmus.length > 1) etki = bolunmus[bolunmus.length - 1]

  etki = etki.replace(/^["'“”«»….\s]+|["'“”«»….\s]+$/g, '')
  if (!etki) throw new Error('Etki üretilemedi, lütfen tekrar deneyin.')

  etki = etki.charAt(0).toLocaleLowerCase('tr-TR') + etki.slice(1)
  return `"${sikayet}" diyen hastalarınız, ${etki}.`
}

// Proposition yanıtındaki işaretleri ve cümle başlıklarını temizler.
function propositionMetniKur(hamYanit, rakipMolecules) {
  const proposition = String(hamYanit || '')
    .replace(/\*/g, '')
    .replace(/^\s*PROPOS[İIiı]T[İIiı]ON\s*:?/i, '')
    .replace(/(?:\d\.\s*)?(?:Özellik|Avantaj|Yarar)\s*:\s*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!proposition) throw new Error('Proposition üretilemedi, lütfen tekrar deneyin.')
  return fixCombinationConjunctions(proposition, rakipMolecules)
}

// Recommendation yanıtındaki işaretleri, başlığı ve tırnakları temizler.
function recommendationMetniKur(hamYanit, rakipMolecules) {
  const recommendation = String(hamYanit || '')
    .replace(/\*/g, '')
    .replace(/^\s*RECOMMENDAT[İIiı]ON\s*:?/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^["“”«»]+|["“”«»]+$/g, '')
    .trim()
  if (!recommendation) throw new Error('Recommendation üretilemedi, lütfen tekrar deneyin.')
  return fixCombinationConjunctions(recommendation, rakipMolecules)
}

function sablonuDoldur(sablon, degiskenler) {
  return sablon.replace(/\{(\w+)\}/g, (yer, anahtar) =>
    anahtar in degiskenler ? String(degiskenler[anahtar] ?? '') : yer
  )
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
      .select('id, firma_id, atc_kodu, atc_kodu_4, etken_madde')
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

    const { data, error } = await supabase
      .from('cpr_prompts')
      .select('id, prompt_text, versiyon')
      .eq('stil', stil)
      .eq('aktif', true)
      .single()

    if (error || !data) {
      return NextResponse.json({ error: 'Prompt bulunamadı' }, { status: 404 })
    }

    // v4'te Proposition ve Recommendation ayrı prompttur (stil: proposition, recommendation).
    // Aktif Proposition yoksa yalnızca Claim, aktif Recommendation yoksa Claim ve Proposition üretilir.
    const v4Mu = data.versiyon === 'v4'
    let propositionPromptu = ''
    let recommendationPromptu = ''
    if (v4Mu) {
      const { data: bolumKayitlari, error: bolumError } = await supabase
        .from('cpr_prompts')
        .select('stil, prompt_text')
        .in('stil', ['proposition', 'recommendation'])
        .eq('aktif', true)
      if (bolumError) throw bolumError
      const bolumPromptu = (bolum) => bolumKayitlari?.find((k) => k.stil === bolum)?.prompt_text || ''
      propositionPromptu = bolumPromptu('proposition')
      recommendationPromptu = bolumPromptu('recommendation')
    }

    // Rakip önce ürün havuzunda, yoksa TİTCK'daki KÜB'ünde aranır; beklememek için Claim yazılırken başlar.
    const rakipIstegi = propositionPromptu
      ? getRakipBilgisi({ rakip, rakip_etken, rakip_form })
      : null

    // 4. Seviye ATC akışı:
    // - Kullanıcı ekranda Hasta Şikâyetini (atc_problems) seçti
    // - DB'de kayıtlı onaylı atc_claim varsa onu kullan (0 ek üretim), yoksa arka planda yeni atc_claim oluştur
    // - NOT: Veritabanına (atc_problems / atc_claims) kayıt BU AŞAMADA YAPILMAZ; yalnızca PDF Olarak Kaydet aşamasında yapılır.
    const promptHastaSikayeti = secilenHastaSikayeti
    const secilenEndikasyon = await cozumleEndikasyon({
      satirlar: endikasyonSatirlari,
      endikasyon,
      hastaSikayeti: secilenHastaSikayeti,
    })
    const pozoloji = secilenEndikasyon.pozoloji
    let cozumlenenAtcClaim = String(atc_claim || '').trim()

    if (!cozumlenenAtcClaim) {
      let atcAciklama = ''
      const { data: atc4Row } = await supabase
        .from('atc_kodlari')
        .select('aciklama')
        .eq('kod', urunKaydi.atc_kodu_4)
        .maybeSingle()
      if (atc4Row?.aciklama) atcAciklama = atc4Row.aciklama

      cozumlenenAtcClaim = await generateArkaPlanAtcClaim({
        hastaSikayeti: secilenHastaSikayeti,
        atcKodu4: urunKaydi.atc_kodu_4,
        atcAciklama,
        etkenMadde: urunKaydi.etken_madde,
        endikasyon: secilenEndikasyon.endikasyon,
      })
    }

    const promptMedikalKarsilik = cozumlenenAtcClaim || secilenHastaSikayeti

    const ozelliklerStr = Array.isArray(ozellikler)
      ? (v4Mu ? ozellikler.map(o => `- ${o}`).join('\n') : ozellikler.join(', '))
      : (ozellikler || '')

    // v4 öncesi sürümlerde rakip bilgisi openFDA'dan gelir
    const { rakipBilgisi, trMolecules } = v4Mu
      ? { rakipBilgisi: '', trMolecules: [] }
      : await resolveRakipBilgisiWithOpenFda({ rakip, rakip_etken, rakip_form })

    const sablonDegiskenleri = {
      urun,
      hasta_sikayeti: promptHastaSikayeti,
      ozellikler:     ozelliklerStr,
      claim:          promptHastaSikayeti,
      problem:        promptMedikalKarsilik,
      kullanim_sekli,
      pozoloji,
      rakip_bilgisi:  rakipBilgisi,
    }

    const rawCpr = await generateText(sablonuDoldur(data.prompt_text, sablonDegiskenleri), {
      temperature: 0.3,
      maxOutputTokens: 1000,
    })

    let cpr = v4Mu
      ? claimCumlesiKur(promptHastaSikayeti, rawCpr)
      : formatCprAsThreeParagraphs(rawCpr, { urun, rakipMolecules: trMolecules })

    let rakipKubKaynagi = ''
    if (rakipIstegi) {
      const rakipSonucu = await rakipIstegi
      rakipKubKaynagi = rakipSonucu.kaynak
      const rakipMolekulleri = extractCanonicalTrIngredients(rakipSonucu.etkenMadde)
      const bolumDegiskenleri = {
        ...sablonDegiskenleri,
        claim_cumlesi: cpr,
        endikasyon:    secilenEndikasyon.endikasyon,
        rakip_bilgisi: rakipSonucu.rakipBilgisi,
      }
      const rawProposition = await generateText(
        sablonuDoldur(propositionPromptu, bolumDegiskenleri),
        { temperature: 0.3, maxOutputTokens: 1000 }
      )
      const proposition = propositionMetniKur(rawProposition, rakipMolekulleri)
      cpr = `${cpr}\n\n${proposition}`

      // Recommendation, yazılan yararı andığı için Proposition'dan sonra üretilir
      if (recommendationPromptu) {
        const rawRecommendation = await generateText(
          sablonuDoldur(recommendationPromptu, { ...bolumDegiskenleri, proposition_cumlesi: proposition }),
          { temperature: 0.3, maxOutputTokens: 1000 }
        )
        cpr = `${cpr}\n\n${recommendationMetniKur(rawRecommendation, rakipMolekulleri)}`
      }
    }
    const parts = extractCprParts(cpr)

    // Kalite geri bildirim takibi için üretim logu (arsivlendi: false olarak başlar)
    const { data: feedbackData, error: feedbackError } = await supabase
      .from('cpr_feedback')
      .insert({
        kullanici_id: aktifKullaniciId,
        firma_id:     aktifFirmaId,
        urun_id,
        prompt_id:    data.id,
        stil,
        claim:        promptHastaSikayeti,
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
      hasta_sikayeti: promptHastaSikayeti,
      endikasyon:     secilenEndikasyon.endikasyon,
      pozoloji,
      atc_claim:      cozumlenenAtcClaim,
      parts,
      rakip_kub_kaynagi: rakipKubKaynagi,
      prompt_id:      data.id,
      feedback_id:    feedbackData?.id ?? null,
    })
  } catch (err) {
    console.error('API HATA:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
