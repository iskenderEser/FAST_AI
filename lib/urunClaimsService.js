// lib/urunClaimsService.js
// Ürün bazlı, sahada temsilci seçimiyle büyüyen ve 15 onaylı kayıtta doygunluğa ulaşan
// Hasta Şikâyeti (Claim) + Medikal Problem havuzu servisi.

import { supabase } from '@/lib/supabase'
import { generateText } from '@/lib/aiClient'

export const MAX_URUN_CLAIMS = 15
const INITIAL_SEED_COUNT = 5
const SUGGEST_BATCH_COUNT = 3

export function isMissingTableError(err) {
  const code = String(err?.code || '')
  const msg = String(err?.message || '')
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /urun_claims/i.test(msg) && /does not exist|schema cache|not find/i.test(msg)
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

function sanitizeClaimItem(item) {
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

  if (!rawClaim || rawClaim.length < 15 || !rawProblem || rawProblem.length < 8) {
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
 * doğal hasta şikâyeti (claim) + doktorun klinik şemasına uygun medikal problem çiftleri üretir.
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

  const prompt = `Sen Türkiye'de poliklinik pratiğini çok iyi bilen deneyimli bir hekim ve medikal eğitim uzmanısın.

ÜRÜN KLİNİK KİMLİĞİ:
- Ürün Adı: ${urun.urun_adi}
- Etken Madde: ${urun.etken_madde || 'Özelliklerden çıkar'}
- ATC Kodu: ${urun.atc_kodu || ''}
- Farmasötik Form & Pozoloji: ${[urun.kullanim_sekli, ...(urun.pozoloji || [])].filter(Boolean).join(' / ')}
- Onaylı Endikasyonlar (KÜB): ${endikasyonlar.length > 0 ? endikasyonlar.join(' | ') : 'Ürün özelliklerine uygun onaylı endikasyonlar'}
- Ürün Özellikleri: ${ozellikler.join(' | ')}${rakipBlock}${existingBlock}

GÖREV:
Bu ürünün YALNIZCA onaylı KÜB endikasyonları ve ürün özelliklerinin çözdüğü klinik durumlar kapsamında, hastanın poliklinikte doktora birinci tekil şahısla ("ben") kurduğu ${count} adet farklı, gerçekçi HASTA ŞİKÂYETİ (claim) ve her birinin doktorun tıbbi şemasındaki tam MEDİKAL PROBLEM (problem) karşılığını üret.

KESİN KURALLAR:
1. Ürünün onaylı endikasyonu dışına (off-label) ASLA çıkma.
2. "claim": Tırnak işareti koymadan, hastanın doğal konuşma Türkçesiyle söylediği net yakınma cümlesi olsun (1-2 cümle, tıbbi terim içermesin; belirsiz bırakıp uydurmaya zorlamasın — örn. tırnak şikâyetiyse ayak/el veya günlük rahatsızlık bağlamı doğal biçimde belli olsun).
3. "problem": Doktorun amigdalasını tetiklemeyecek, KÜB ve klinik literatüre tam uyumlu kısa tıbbi problem tanımı olsun (örn. "Akut bakteriyel tonsillofarenjite bağlı odinofaji ve peritonsillar ödem", "Lomber disk patolojisine bağlı hareketle artan aksiyel ağrı", "Dermatofit kaynaklı ayak tırnağı onikomikozu"). Sonuna nokta koyma.
4. Her madde ürünün farklı bir onaylı endikasyonunu veya farklı bir klinik üstünlük açısını (hız, doku penetrasyonu, spektrum, doz uyumu, tolerabilite vb.) yakalasın.

YANITINI SADECE GEÇERLİ JSON DİZİSİ OLARAK VER:
[
  {
    "claim": "...",
    "problem": "...",
    "endikasyon": "..."
  }
]`

  const raw = await generateText(prompt, { temperature: 0.35, maxOutputTokens: 900 })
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
 * Ürünün DB'deki onaylı şikâyetlerini getirir; tablo boşsa ilk kez 5 temel şikâyet tohumlar.
 * urun_claims tablosu henüz kurulmamışsa null döner (atc_claims yedeğine düşülür).
 */
export async function getOrSeedProductClaims(urun) {
  if (!urun?.id) return null

  const { data: rows, error } = await supabase
    .from('urun_claims')
    .select('id, claim, problem, endikasyon, secim_sayisi')
    .eq('urun_id', urun.id)
    .eq('aktif', true)
    .order('secim_sayisi', { ascending: false })
    .order('created_at', { ascending: true })
    .limit(MAX_URUN_CLAIMS)

  if (error) {
    if (isMissingTableError(error)) return null
    throw error
  }

  if (rows && rows.length > 0) {
    return {
      items: rows,
      approvedCount: rows.length,
      maxClaims: MAX_URUN_CLAIMS,
      canSuggestMore: rows.length < MAX_URUN_CLAIMS,
      seededNow: false,
    }
  }

  // Ürün için henüz hiç kayıt yoksa ve klinik bilgi varsa otomatik 5 başlangıç şikâyeti tohumla
  const hasClinicalContext =
    (Array.isArray(urun.ozellikler) && urun.ozellikler.length > 0) ||
    (Array.isArray(urun.endikasyonlar) && urun.endikasyonlar.length > 0) ||
    Boolean(urun.etken_madde)

  if (!hasClinicalContext) {
    return null
  }

  try {
    const generated = await generateProductClaimCandidates({
      urun,
      count: INITIAL_SEED_COUNT,
      existingClaims: [],
    })

    if (generated.length === 0) return null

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
      .select('id, claim, problem, endikasyon, secim_sayisi')

    if (insertErr || !inserted || inserted.length === 0) {
      return null
    }

    return {
      items: inserted,
      approvedCount: inserted.length,
      maxClaims: MAX_URUN_CLAIMS,
      canSuggestMore: inserted.length < MAX_URUN_CLAIMS,
      seededNow: true,
    }
  } catch (err) {
    console.error('Ürün başlangıç claim tohumlama hatası:', err?.message)
    return null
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

    if ((existingRows || []).length >= MAX_URUN_CLAIMS) {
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
