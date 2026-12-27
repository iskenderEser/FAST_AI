import { OPENAI_MODEL } from './aiClient.js'

/**
 * Takviye Edici Gıda (TEG) içerik ve etiket bilgisini açık web kaynaklarından okur.
 * Üreticinin resmi ürün sayfasına öncelik verilir; yalnızca aramada gerçekten ulaşılan kaynak URL kabul edilir.
 */

const OPENAI_RESPONSES_ENDPOINT = 'https://api.openai.com/v1/responses'
const TEG_ZAMAN_ASIMI_MS = 90 * 1000
const ONBELLEK_SURESI_MS = 24 * 60 * 60 * 1000
const ONBELLEK_SINIRI = 200

const onbellek = new Map()
const suruyor = new Map()

function temizMetin(deger) {
  return String(deger || '')
    .replace(/\(?\[[^\]]*\]\(https?:[^)]*\)\)?/g, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function gecerliHttpsAdresiMi(adres) {
  try {
    const { protocol, hostname } = new URL(adres)
    return protocol === 'https:' && Boolean(hostname && hostname.includes('.'))
  } catch {
    return false
  }
}

function adresAnahtari(adres) {
  try {
    const { hostname, pathname } = new URL(adres)
    let yol = pathname
    try {
      yol = decodeURIComponent(pathname)
    } catch {
      // Çözülemeyen adres olduğu gibi kullanılır
    }
    return `${hostname.replace(/^www\./, '').toLowerCase()}${yol.replace(/\/+$/, '')}`
  } catch {
    return ''
  }
}

function ulasilanAdresler(yanit) {
  const adresler = []
  for (const oge of yanit.output || []) {
    if (oge.type === 'web_search_call') {
      if (oge.action?.url) adresler.push(oge.action.url)
      for (const kaynak of oge.action?.sources || []) {
        if (kaynak?.url) adresler.push(kaynak.url)
      }
    }
    if (oge.type === 'message') {
      for (const parca of oge.content || []) {
        for (const not of parca.annotations || []) {
          if (not?.type === 'url_citation' && not.url) adresler.push(not.url)
        }
      }
    }
  }
  return new Set(adresler.filter(gecerliHttpsAdresiMi).map(adresAnahtari).filter(Boolean))
}

function yanitMetni(yanit) {
  return (yanit.output || [])
    .filter(oge => oge.type === 'message')
    .flatMap(oge => oge.content || [])
    .filter(parca => parca.type === 'output_text')
    .map(parca => parca.text)
    .join('')
}

function asciiKatla(metin = '') {
  return String(metin || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .replace(/α/g, 'alpha')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Etiket bileşen adını teg_saglik_beyanlari / teg_kisitli_maddeler bilesen_norm anahtarına indirger.
 * Eşleşme bulunamazsa boş string döner (uydurma eşleşme yapılmaz).
 */
export function tegBilesenNorm(rawAd = '', rawForm = '') {
  const f = asciiKatla(`${rawAd} ${rawForm}`)
  if (!f) return ''

  // Omega-3 yağ asitleri
  if (/\bepa\b/.test(f) && /\bdha\b/.test(f)) return 'epa-dha'
  if (/\bdha\b/.test(f)) return 'dha'
  if (/\bepa\b/.test(f)) return 'epa'

  // Vitaminler
  if (/beta[\s-]*karoten|beta[\s-]*carotene/.test(f)) return 'beta-karoten'
  if (/\b(vitamin|vit)\.?\s*d\s*[23]?\b|\bd\s*vit|\bd3\b|\bkolekalsiferol|\bcholecalciferol|\bergokalsiferol/.test(f)) return 'vitamin d'
  if (/\b(vitamin|vit)\.?\s*b\s*12\b|\bb\s*12\b|\bkobalamin|\bmetilkobalamin|\bsiyanokobalamin|\bhidroksokobalamin/.test(f)) return 'vitamin b12'
  if (/\b(vitamin|vit)\.?\s*b\s*6\b|\bb\s*6\b|\bpiridoksin|\bpiridoksal|\bp[\s-]*5[\s-]*p\b|\bpyridoxal/.test(f)) return 'vitamin b6'
  if (/\b(vitamin|vit)\.?\s*b\s*1\b|\bb\s*1\b|\btiamin|\bthiamin/.test(f)) return 'vitamin b1'
  if (/\b(vitamin|vit)\.?\s*b\s*2\b|\bb\s*2\b|\briboflavin/.test(f)) return 'vitamin b2'
  if (/\b(vitamin|vit)\.?\s*b\s*3\b|\bb\s*3\b|\bniasin|\bniacin|\bnikotinamid|\bnikotinik asit/.test(f)) return 'vitamin b3'
  if (/\b(vitamin|vit)\.?\s*b\s*5\b|\bb\s*5\b|\bpantotenik/.test(f)) return 'vitamin b5'
  if (/\bbiotin|\bbiyotin|\bb\s*7\b|\bvitamin\s*h\b/.test(f)) return 'biotin'
  if (/\bfolik|\bfolat|\bfolic|\bfolate|\bmetilfolat|\bl[\s-]*methylfolate|\bb\s*9\b/.test(f)) return 'folik asit'
  if (/\b(vitamin|vit)\.?\s*c\b|\bc\s*vit|\baskorbik|\bascorbic|\bester[\s-]*c\b/.test(f)) return 'vitamin c'
  if (/\b(vitamin|vit)\.?\s*a\b|\ba\s*vit|\bretinol|\bretinil/.test(f)) return 'vitamin a'
  if (/\b(vitamin|vit)\.?\s*e\b|\be\s*vit|\btokoferol|\btocopherol/.test(f)) return 'vitamin e'
  if (/\b(vitamin|vit)\.?\s*k\s*[12]?\b|\bk\s*vit|\bmenakinon|\bmenaquinone|\bmk[\s-]*[47]\b|\bfilokinon/.test(f)) return 'vitamin k'

  // Mineraller (şelat tuzları başka minerallerle ortak olabildiği için demir/çinko/kalsiyum önce kontrol edilir)
  if (/\bcinko|\bzinc\b/.test(f)) return 'cinko'
  if (/\bdemir|\biron\b|\bferro|\bferrik/.test(f)) return 'demir'
  if (/\bkalsiyum|\bcalcium/.test(f)) return 'kalsiyum'
  if (/\bmagnezyum|\bmagnesium/.test(f) && !/yag asitlerinin magnezyum/.test(f)) return 'magnezyum'
  if (/\bselenyum|\bselenium|\bselenometionin|\bselenit/.test(f)) return 'selenyum'
  if (/\biyot|\biodine|\biodur/.test(f)) return 'iyot'
  if (/\bkrom|\bchromium|\bpikolinat.*krom/.test(f)) return 'krom'
  if (/\bbakir|\bcopper/.test(f)) return 'bakir'
  if (/\bmanganez|\bmanganese/.test(f)) return 'manganez'
  if (/\bmolibden|\bmolybdenum/.test(f)) return 'molibden'
  if (/\bfosfor|\bphosphor/.test(f)) return 'fosfor'
  if (/\bpotasyum|\bpotassium/.test(f)) return 'potasyum'
  if (/\bflor\b|\bflorur|\bfluor/.test(f)) return 'flor'
  if (/\bsodyum\b|\bsodium/.test(f)) return 'sodyum'
  if (/\bklorur|\bchloride/.test(f)) return 'klorur'
  if (/\bbor\b|\bboron/.test(f)) return 'bor'
  if (/\bsilikon|\bsilica|\bsilicium/.test(f)) return 'silikon'

  // Kısıtlı / özel statülü maddeler ve diğer TİTCK Ek-1 bileşenleri
  if (
    /probiyotik|probiotic|lactobacil|lacticaseibacil|limosilactobacil|lactiplantibacil|bifidobacter|saccharomyces\s+boulardii|bacillus\s+clausii|bacillus\s+coagulans|streptococcus\s+thermophilus|\bcfu\b|\bkob\b/.test(f)
  ) {
    return 'probiyotik'
  }
  if (/\bkolin\b|\bcholine\b|\bfosfatidilkolin\b|\bbitartrat.*kolin/.test(f) && !/sitikolin|citicoline/.test(f)) return 'kolin'
  if (/\bkreatin\b|\bcreatine\b/.test(f)) return 'kreatin'
  if (/glukozamin|glikozamin|glucosamin/.test(f)) return 'glukozamin'
  if (/kondroitin|chondroitin/.test(f)) return 'kondroitin sulfat'
  if (/\bmsm\b|metilsulfonilmetan|methylsulfonylmethane/.test(f)) return 'msm'
  if (/melatonin/.test(f)) return 'melatonin'

  return ''
}

function sayiTemizle(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val
  if (typeof val === 'string') {
    const temiz = val.replace('%', '').replace(/\s+/g, '').replace(',', '.')
    const match = temiz.match(/-?\d+(?:\.\d+)?/)
    if (match) {
      const n = Number(match[0])
      if (Number.isFinite(n)) return n
    }
  }
  return null
}

function tegPromptuKur({ barkod, urun_adi, marka, ana_firma, farmasotik_form }) {
  const satirlar = [
    barkod ? `Barkod: ${barkod}` : '',
    urun_adi ? `Ürün adı: ${urun_adi}` : '',
    marka ? `Marka: ${marka}` : '',
    ana_firma ? `Ana firma: ${ana_firma}` : '',
    farmasotik_form ? `Bilinen form: ${farmasotik_form}` : '',
  ].filter(Boolean)

  return `Aşağıdaki Türkiye'deki Takviye Edici Gıda (TEG) ürününün resmi etiket / içindekiler tablosunu açık web kaynaklarında ara, bul ve oku.
Öncelikle üreticinin/markanın resmi Türkiye web sitesini tercih et; resmi site yoksa güvenilir Türk eczane veya ürün bilgi sayfalarından teyit et.

${satirlar.join('\n')}

KESİN KURALLAR:
1. Yalnızca okuduğun kaynakta açıkça yazan bilgileri ve sayıları değiştirmeden Türkçe yaz. Kaynakta olmayan hiçbir değer, doz veya bileşen UYDURMA.
2. "bilesenler" listesinde her etken bileşeni ayrı satır olarak yaz:
   - ad: Bileşen adı (örn. "Magnezyum", "Vitamin B6", "Vitamin D3", "EPA", "DHA", "Kolajen Tip 1")
   - kimyasal_form: Kaynakta yazıyorsa tuz/şelat/aktif formu (örn. "Magnezyum malat", "Piridoksal 5'-fosfat (P5P)", "Kolekalsiferol", "Trigliserid form", "Hidrolize sığır kolajeni"); yoksa "".
   - miktar: Günlük porsiyondaki sayısal değer (örn. 240, 10, 25, 1000). Bilinmiyorsa null.
   - birim: "mg", "µg", "IU", "g", "CFU" veya kaynakta yazan birim.
   - brd_yuzde: Kaynakta yazan %BRD sayısal değeri (örn. 64, 714); yoksa null.
   - porsiyon: Bu miktarın karşılık geldiği porsiyon (örn. "2 tablet", "1 kapsül", "1 damla", "1 saşe").
3. "ozellikler" listesi: Ürünün formülasyon/biyoyararlanım/ambalaj açısından ayırt edici gerçek özelliklerini kısa ve net Türkçe cümlelerle yaz (örn. şelat/aktif koenzim form, bitkisel HPMC kapsül, lipozomal teknoloji, şeker/glüten/koruyucu içermeme, natürel sızma zeytinyağı taşıyıcı, mikroenkapsülasyon vb.). Hastalık tedavisi veya ilaç iddiası YAZMA.
4. "yas_ve_kullanim":
   - yas_grubu: Kaynakta belirtilen yaş grubu (örn. "11 yaş ve üzeri", "4-10 yaş / 11+ yaş", "18 yaş ve üzeri").
   - gunluk_doz: Günlük porsiyon ve kullanım şekli (örn. "11 yaş ve üzeri yetişkinler için günde 2 tablet, yemek sonrası").
   - uyarilar: Etikette belirtilen uyarılar/kısıtlar (gebelik/emzirme, yaş sınırı, doktor danışma vb.); yoksa "".
5. "form": Türkçe ürün formu (örn. "Oral Kapsül", "Yumuşak Kapsül (Softgel)", "Oral Tablet", "Oral Damla", "Şurup / Oral Sıvı", "Oral Saşe / Toz", "Efervesan Tablet", "Oral / Ağız Spreyi", "Çiğneme Tableti / Jel", "Çiğnenebilir Jel (Gummy)", "Pastil").

Yanıtını yalnızca şu JSON biçiminde ver:
{
  "bulundu": true,
  "kaynak": "okuduğun ürün sayfasının tam https adresi",
  "form": "...",
  "bilesenler": [
    {
      "ad": "...",
      "kimyasal_form": "...",
      "miktar": 240,
      "birim": "mg",
      "brd_yuzde": 64,
      "porsiyon": "2 tablet"
    }
  ],
  "ozellikler": ["...", "..."],
  "yas_ve_kullanim": {
    "yas_grubu": "...",
    "gunluk_doz": "...",
    "uyarilar": "..."
  }
}

Ürünün güvenilir bileşen tablosunu bulamaz veya okuyamazsan yalnızca { "bulundu": false } yaz.`
}

export function cozumleTegYaniti(yanit) {
  const metin = yanitMetni(yanit)
  const bas = metin.indexOf('{')
  const son = metin.lastIndexOf('}')
  if (bas === -1 || son <= bas) return null

  let veri
  try {
    veri = JSON.parse(metin.slice(bas, son + 1))
  } catch {
    return null
  }
  if (!veri?.bulundu) return null

  const kaynak = (String(veri.kaynak || '').match(/https:\/\/[^\s)\]>"]+/) || [''])[0]
  if (!gecerliHttpsAdresiMi(kaynak)) return null
  if (!ulasilanAdresler(yanit).has(adresAnahtari(kaynak))) return null

  const hamBilesenler = Array.isArray(veri.bilesenler) ? veri.bilesenler : []
  const bilesenler = hamBilesenler
    .map(b => {
      const ad = temizMetin(b?.ad)
      if (!ad) return null
      const kimyasalForm = temizMetin(b?.kimyasal_form)
      return {
        ad,
        kimyasal_form: kimyasalForm,
        miktar: sayiTemizle(b?.miktar),
        birim: temizMetin(b?.birim),
        brd_yuzde: sayiTemizle(b?.brd_yuzde),
        porsiyon: temizMetin(b?.porsiyon),
        bilesen_norm: tegBilesenNorm(ad, kimyasalForm),
      }
    })
    .filter(Boolean)

  if (bilesenler.length === 0) return null

  const ozellikler = (Array.isArray(veri.ozellikler) ? veri.ozellikler : [])
    .map(temizMetin)
    .filter(Boolean)

  const yk = veri.yas_ve_kullanim || {}
  const yasVeKullanim = {
    yas_grubu: temizMetin(yk.yas_grubu),
    gunluk_doz: temizMetin(yk.gunluk_doz),
    uyarilar: temizMetin(yk.uyarilar),
  }

  return {
    kaynak,
    form: temizMetin(veri.form),
    bilesenler,
    ozellikler,
    yas_ve_kullanim: yasVeKullanim,
  }
}

async function tegIcerikAra(istek) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY tanımlı değil')

  const response = await fetch(OPENAI_RESPONSES_ENDPOINT, {
    method: 'POST',
    signal: AbortSignal.timeout(TEG_ZAMAN_ASIMI_MS),
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      reasoning: { effort: 'low' },
      tools: [{ type: 'web_search' }],
      tool_choice: 'required',
      include: ['web_search_call.action.sources'],
      input: tegPromptuKur(istek),
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => null)
    throw new Error(`OpenAI API hatası: ${err?.error?.message || response.status}`)
  }
  return cozumleTegYaniti(await response.json())
}

/**
 * Bir TEG ürününün etiket bileşenlerini, kimyasal formlarını, özelliklerini ve günlük doz bilgisini okur.
 * Bulunamazsa null döner; bağlantı/API hatasında hata fırlatır.
 */
export async function tegIcerikOku({ barkod, urun_adi, marka, ana_firma, farmasotik_form, yenidenOku = false }) {
  const istek = {
    barkod: String(barkod || '').replace(/^TEST-/i, '').trim(),
    urun_adi: String(urun_adi || '').trim(),
    marka: String(marka || '').trim(),
    ana_firma: String(ana_firma || '').trim(),
    farmasotik_form: String(farmasotik_form || '').trim(),
  }
  const anahtar = `${istek.barkod}|${istek.urun_adi}`.toLocaleLowerCase('tr-TR')

  const kayitli = onbellek.get(anahtar)
  if (!yenidenOku && kayitli && Date.now() < kayitli.bitis) return kayitli.veri
  if (suruyor.has(anahtar)) return suruyor.get(anahtar)

  const arama = tegIcerikAra(istek)
    .then(veri => {
      if (veri) {
        if (onbellek.size >= ONBELLEK_SINIRI) onbellek.delete(onbellek.keys().next().value)
        onbellek.set(anahtar, { veri, bitis: Date.now() + ONBELLEK_SURESI_MS })
      }
      return veri
    })
    .finally(() => suruyor.delete(anahtar))

  suruyor.set(anahtar, arama)
  return arama
}
