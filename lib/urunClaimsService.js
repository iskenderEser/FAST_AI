// lib/urunClaimsService.js
// Ürün bazlı, sahada temsilci seçimiyle büyüyen ve 15 onaylı kayıtta doygunluğa ulaşan
// Hasta Şikâyeti (Claim) + Medikal Problem havuzu servisi.

import { supabase } from '@/lib/supabase'
import { generateText } from '@/lib/aiClient'

export const MAX_URUN_CLAIMS = 15
const INITIAL_SEED_COUNT = 5
const SUGGEST_BATCH_COUNT = 3

// Hasta şikâyetinde (claim) ASLA geçmemesi gereken teşhis, hastalık adı, tıbbi terim ve geçmiş ilaç kalıpları
const FORBIDDEN_DIAGNOSIS_OR_MED_REGEX = new RegExp(
  [
    // -it / -oz / -pati bitimli klinik teşhisler
    '\\b(?:tendinit|bursit|artrit|osteoartrit|romatoid|ankilozan|spondilit|farenjit|tonsillit|tonsillofarenjit|sinüzit|otit|otitis|bronşit|sistit|gastrit|dermatit|rinit|konjonktivit|özofajit|vajinit|balanit)[a-zçğıöşü]*\\b',
    // Halk arasında veya klinikte teşhis/hastalık adı sayılan etiketler
    '\\b(?:kireçlenme|romatizma|bel\\s+fıtığı|boyun\\s+fıtığı|fıtık|dismenore|pnömoni|zatürre|kandidiyazis|kandida|onikomikoz|tinea|mantar|enfeksiyon|iltihap|ödem|lezyon|patoloji|odinofaji|aksiyel|lomber|servikal|pelvik|mukozal|bakteriyel|fungal|akut|kronik)[a-zçğıöşü]*\\b',
    // Geçmiş/mevcut ilaç kullanımı ifadeleri
    '\\b(?:ağrı\\s+kesici|antibiyotik|antifungal|ilaç\\s+iç[a-zçğıöşü]*|hap\\s+iç[a-zçğıöşü]*)\\b',
  ].join('|'),
  'i'
)

export function hasDiagnosisOrMedicationLeak(claimText) {
  return FORBIDDEN_DIAGNOSIS_OR_MED_REGEX.test(String(claimText || ''))
}

export function isMissingTableError(err) {
  const code = String(err?.code || '')
  const msg = String(err?.message || '')
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    (/urun_claims/i.test(msg) && /does not exist|schema cache|not find/i.test(msg))
  )
}

function extractJsonArray(rawText) {
  const text = String(rawText || '').trim()
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : text
  const start = candidate.indexOf('[')
  const end = candidate.lastIndexOf(']')
  if (start === -1 || end === -1 || end <= start) return []
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1))
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function sanitizeClaimItem(item) {
  const rawClaim = String(item?.claim || '')
    .trim()
    .replace(/^["“”']+|["“”']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const rawProblem = String(item?.problem || '')
    .trim()
    .replace(/\.+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  const rawEndikasyon = String(item?.endikasyon || '')
    .trim()
    .replace(/\s+/g, ' ')

  if (!rawClaim || rawClaim.length < 20 || !rawProblem || rawProblem.length < 8) {
    return null
  }

  // Teşhis, hastalık adı, tıbbi jargon veya ilaç kullanımı içeren şikâyetleri kesin olarak reddet
  if (hasDiagnosisOrMedicationLeak(rawClaim)) {
    return null
  }

  return {
    claim: rawClaim,
    problem: rawProblem,
    endikasyon: rawEndikasyon,
  }
}

/**
 * Ürünün klinik kimliğinden (etken_madde + endikasyonlar + ozellikler) ve varsa rakip bağlamından
 * HİÇBİR TEŞHİS ADI İÇERMEYEN saf hasta duyumu/şikâyeti (claim) + doktorun klinik şemasına uygun medikal problem üretir.
 */
export async function generateProductClaimCandidates({
  urun,
  count = SUGGEST_BATCH_COUNT,
  existingClaims = [],
  rakip = '',
  rakip_etken = '',
}) {
  const endikasyonlar = Array.isArray(urun?.endikasyonlar)
    ? urun.endikasyonlar.filter(Boolean)
    : []
  const ozellikler = Array.isArray(urun?.ozellikler)
    ? urun.ozellikler.filter(Boolean)
    : []

  const existingBlock =
    existingClaims.length > 0
      ? `\nMEVCUT ŞİKÂYETLER (BUNLARA BENZEYEN VEYA AYNI ANLAMA GELEN CÜMLE ÜRETME):\n- ${existingClaims.join('\n- ')}\n`
      : ''

  const rakipBlock =
    rakip || rakip_etken
      ? `\nHEDEF RAKİP BAĞLAMI (Doktorun mevcut tercihi): ${[rakip, rakip_etken].filter(Boolean).join(' — ')}\n`
      : ''

  // Filtreden elenebilecek adaylara karşı tek çağrıda 2 yedekli iste
  const askCount = count + 2

  const prompt = `Sen Türkiye'de poliklinik pratiğini çok iyi bilen deneyimli bir hekim ve FAST medikal iletişim uzmanısın.

ÜRÜN KLİNİK ARKA PLANI (YALNIZCA SENİN BİLGİN İÇİNDİR — BU TERİMLERİ HASTANIN AĞZINA ASLA KOYMA!):
- Ürün Adı: ${urun.urun_adi}
- Etken Madde: ${urun.etken_madde || 'Özelliklerden çıkar'}
- ATC Kodu: ${urun.atc_kodu || ''}
- Farmasötik Form & Pozoloji: ${[urun.kullanim_sekli, ...(urun.pozoloji || [])].filter(Boolean).join(' / ')}
- Onaylı Endikasyonlar (KÜB): ${endikasyonlar.length > 0 ? endikasyonlar.join(' | ') : 'Ürün özelliklerine uygun onaylı endikasyonlar'}
- Ürün Özellikleri: ${ozellikler.join(' | ')}${rakipBlock}${existingBlock}

GÖREV:
Ürünün yalnızca onaylı KÜB endikasyonlarına karşılık gelen klinik tablolar için, poliklinikteki hastanın doktora kendi bedeninde hissettiği duyumu ve günlük yaşamdaki zorluğunu anlattığı ${askCount} adet SAF HASTA ŞİKÂYETİ ("claim") ve her birinin hekim dilindeki tam MEDİKAL PROBLEM ("problem") karşılığını üret.

ALTIN KURAL — HASTA TEŞHİS SÖYLEMEZ, YALNIZCA HİSSETTİĞİNİ VE YAŞADIĞINI ANLATIR:
1. "claim" içinde HİÇBİR TEŞHİS, HASTALIK ADI veya TIBBİ TERİM GEÇEMEZ! ("tendinit", "romatoid artrit", "artrit", "kireçlenme", "bel fıtığı", "sinüzit", "farenjit", "tonsillit", "bronşit", "zatürre", "mantar", "onikomikoz", "kandida", "enfeksiyon", "iltihap", "ödem", "dismenore", "akut", "kronik" vb. kelimelerin HİÇBİRİNİ KULLANMA!).
2. "claim" içinde geçmiş veya mevcut ilaç kullanımından ("ağrı kesici içmeden", "ilaç içsem de", "antibiyotik kullandım" vb.) ASLA bahsetme.
3. YANLIŞ vs DOĞRU ÖRNEKLER:
   - YANLIŞ: "Omzumda tendinit çıktı, kolumu kaldırırken batıyor."
   - DOĞRU:  "Ceketimi giymek için kolumu yukarı kaldırdığımda omzumun içinden bıçak saplanır gibi bir sızı geliyor, gece o tarafımın üzerine yatamıyorum."
   - YANLIŞ: "Romatoid artritim var, sabahları ellerim ağrıyor."
   - DOĞRU:  "Sabahları uyandığımda iki elimin parmakları da şiş ve kaskatı oluyor, ancak bir saat sonra ellerimi rahat açıp kullanabiliyorum."
   - YANLIŞ: "Dizlerimdeki kireçlenme yüzünden merdiven inip çıkamıyorum."
   - DOĞRU:  "Merdiven inip çıkarken diz kapaklarımın içinden gelen batma ve sertlik yüzünden her basamakta durmak zorunda kalıyorum."
   - YANLIŞ: "Sinüzitim azdı, yüzüm ağrıyor."
   - DOĞRU:  "Öne doğru eğildiğimde alnımda ve elmacık kemiklerimde zonklayıcı bir basınç oluyor, burnumdan sürekli koyu bir akıntı geliyor."
4. Tırnak işareti koymadan, birinci tekil şahısla ("ben") doğal, somut ve bağlamı net (örn. ayak başparmağı tırnağı mı, el parmakları mı, sağ omuz mu belli olan) 1 cümle yaz.
5. "problem": Teşhis ve tıbbi terminoloji YALNIZCA bu alanda yer alır (örn. "Omuz kuşağı tendinitine bağlı hareketle artan ağrı ve gece ağrısı", "Romatoid artrite bağlı simetrik el eklemi ağrısı ve sabah tutukluğu"). Sonuna nokta koyma.

YANITINI SADECE GEÇERLİ JSON DİZİSİ OLARAK VER:
[
  {
    "claim": "...",
    "problem": "...",
    "endikasyon": "..."
  }
]`

  const raw = await generateText(prompt, { temperature: 0.35, maxOutputTokens: 1100 })
  const arr = extractJsonArray(raw)
  const existingSet = new Set(existingClaims.map((c) => String(c || '').toLocaleLowerCase('tr-TR').trim()))

  const cleaned = []
  for (const item of arr) {
    const valid = sanitizeClaimItem(item)
    if (!valid) continue
    const normKey = valid.claim.toLocaleLowerCase('tr-TR')
    if (existingSet.has(normKey)) continue
    existingSet.add(normKey)
    cleaned.push(valid)
    if (cleaned.length >= count) break
  }

  return cleaned
}

/**
 * Ürünün DB'deki onaylı şikâyetlerini getirir.
 * Eğer önceki tohumlamadan teşhis/ilaç sızıntısı içeren db_tohum satırları varsa otomatik temizler
 * ve saf hasta dilinde yeniden tohumlar.
 */
export async function getOrSeedProductClaims(urun) {
  if (!urun?.id) return null

  const { data: rows, error } = await supabase
    .from('urun_claims')
    .select('id, claim, problem, endikasyon, kaynak, secim_sayisi')
    .eq('urun_id', urun.id)
    .eq('aktif', true)
    .order('secim_sayisi', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(MAX_URUN_CLAIMS)

  if (error) {
    if (isMissingTableError(error)) return null
    throw error
  }

  let validRows = rows || []

  // Otomatik hijyen: db_tohum kaynaklı olup teşhis/ilaç sızıntısı içeren eski kayıtları temizle
  const pollutedSeedIds = validRows
    .filter((r) => r.kaynak === 'db_tohum' && hasDiagnosisOrMedicationLeak(r.claim))
    .map((r) => r.id)

  if (pollutedSeedIds.length > 0) {
    await supabase.from('urun_claims').delete().in('id', pollutedSeedIds)
    validRows = validRows.filter((r) => !pollutedSeedIds.includes(r.id))
  }

  // Eğer tamamı ilk tohumdu ve bir kısmı temizlendiyse eksik kalan başlangıç havuzunu (5 adede) tamamla
  const allAreInitialSeeds = validRows.length > 0 && validRows.every((r) => r.kaynak === 'db_tohum' && Number(r.secim_sayisi) <= 1)
  if (validRows.length > 0 && (!allAreInitialSeeds || validRows.length >= INITIAL_SEED_COUNT)) {
    return {
      items: validRows,
      approvedCount: validRows.length,
      maxClaims: MAX_URUN_CLAIMS,
      canSuggestMore: validRows.length < MAX_URUN_CLAIMS,
      seededNow: false,
    }
  }

  const hasClinicalContext =
    (Array.isArray(urun.ozellikler) && urun.ozellikler.length > 0) ||
    (Array.isArray(urun.endikasyonlar) && urun.endikasyonlar.length > 0) ||
    Boolean(urun.etken_madde)

  if (!hasClinicalContext) {
    return validRows.length > 0
      ? {
          items: validRows,
          approvedCount: validRows.length,
          maxClaims: MAX_URUN_CLAIMS,
          canSuggestMore: validRows.length < MAX_URUN_CLAIMS,
          seededNow: false,
        }
      : null
  }

  try {
    const neededCount = INITIAL_SEED_COUNT - validRows.length
    const generated = await generateProductClaimCandidates({
      urun,
      count: neededCount,
      existingClaims: validRows.map((r) => r.claim),
    })

    if (generated.length === 0) {
      return validRows.length > 0
        ? {
            items: validRows,
            approvedCount: validRows.length,
            maxClaims: MAX_URUN_CLAIMS,
            canSuggestMore: validRows.length < MAX_URUN_CLAIMS,
            seededNow: false,
          }
        : null
    }

    const toInsert = generated.map((g) => ({
      urun_id: urun.id,
      atc_kodu: urun.atc_kodu || '',
      claim: g.claim,
      problem: g.problem,
      endikasyon: g.endikasyon || '',
      kaynak: 'db_tohum',
      secim_sayisi: 1,
      aktif: true,
    }))

    const { data: inserted, error: insertErr } = await supabase
      .from('urun_claims')
      .insert(toInsert)
      .select('id, claim, problem, endikasyon, kaynak, secim_sayisi')

    const combined = [...validRows, ...(insertErr || !inserted ? [] : inserted)]
    if (combined.length === 0) return null

    return {
      items: combined,
      approvedCount: combined.length,
      maxClaims: MAX_URUN_CLAIMS,
      canSuggestMore: combined.length < MAX_URUN_CLAIMS,
      seededNow: true,
    }
  } catch (err) {
    console.error('Ürün başlangıç claim tohumlama hatası:', err?.message)
    return validRows.length > 0
      ? {
          items: validRows,
          approvedCount: validRows.length,
          maxClaims: MAX_URUN_CLAIMS,
          canSuggestMore: validRows.length < MAX_URUN_CLAIMS,
          seededNow: false,
        }
      : null
  }
}

/**
 * Temsilci bir şikâyetle CPR ürettiğinde çağrılır:
 * - Şikâyet zaten urun_claims'de varsa secim_sayisi + 1 yapar.
 * - Yeni üretilmiş bir AI adayıysa ve ürün henüz 15 sınırına ulaşmadıysa kalıcı onaylı kayıt olarak ekler.
 */
export async function recordSelectedProductClaim({
  urun_id,
  atc_kodu = '',
  claim,
  problem = '',
}) {
  const cleanClaim = String(claim || '').trim()
  const cleanProblem = String(problem || '').trim()
  if (!urun_id || !cleanClaim) return

  try {
    const { data: existingRows, error: listErr } = await supabase
      .from('urun_claims')
      .select('id, claim, secim_sayisi')
      .eq('urun_id', urun_id)
      .eq('aktif', true)

    if (listErr) {
      if (isMissingTableError(listErr)) return
      console.error('urun_claims okuma hatası:', listErr.message)
      return
    }

    const normTarget = cleanClaim.toLocaleLowerCase('tr-TR')
    const matched = (existingRows || []).find(
      (r) => String(r.claim || '').trim().toLocaleLowerCase('tr-TR') === normTarget
    )

    if (matched) {
      await supabase
        .from('urun_claims')
        .update({ secim_sayisi: (Number(matched.secim_sayisi) || 0) + 1 })
        .eq('id', matched.id)
      return
    }

    if ((existingRows || []).length >= MAX_URUN_CLAIMS || hasDiagnosisOrMedicationLeak(cleanClaim)) {
      return
    }

    await supabase.from('urun_claims').insert({
      urun_id,
      atc_kodu: atc_kodu || '',
      claim: cleanClaim,
      problem: cleanProblem || cleanClaim,
      kaynak: 'ai_secildi',
      secim_sayisi: 1,
      aktif: true,
    })
  } catch (err) {
    console.error('recordSelectedProductClaim hatası:', err?.message)
  }
}
