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
6. "bulunan_barkod": Kaynak sayfada ürünün 13 haneli EAN barkodu (868/869 vb.) açıkça yazıyorsa yaz; yazmıyorsa "".

Yanıtını yalnızca şu JSON biçiminde ver:
{
  "bulundu": true,
  "kaynak": "okuduğun ürün sayfasının tam https adresi",
  "urun_adi_tam": "kaynaktaki tam ticari ürün adı",
  "bulunan_barkod": "",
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

function tcIfuPromptuKur({ barkod, urun_adi, marka, ana_firma, farmasotik_form }) {
  const satirlar = [
    barkod ? `Barkod: ${barkod}` : '',
    urun_adi ? `Ürün adı: ${urun_adi}` : '',
    marka ? `Marka: ${marka}` : '',
    ana_firma ? `Ana firma: ${ana_firma}` : '',
    farmasotik_form ? `Bilinen form: ${farmasotik_form}` : '',
  ].filter(Boolean)

  return `Aşağıdaki Türkiye'de satılan CE belgeli / madde bazlı Tıbbi Cihaz (Medical Device) ürününün resmi Kullanım Kılavuzu (IFU) / ürün bilgi sayfasını açık web kaynaklarında ara, bul ve oku.
Öncelikle üreticinin/distribütörün resmi Türkiye web sitesini tercih et; yoksa güvenilir Türk eczane veya medikal ürün bilgi sayfalarından teyit et.

${satirlar.join('\n')}

KESİN KURALLAR:
1. Yalnızca okuduğun kaynakta açıkça yazan bilgileri ve sayıları değiştirmeden Türkçe yaz. Kaynakta olmayan değer veya iddia UYDURMA.
2. "bilesenler" listesi: Ürünün fiziksel/mekanik etkisini sağlayan ana bileşen veya moleküler kompleksleri yaz:
   - ad: Bileşen veya kompleks adı (örn. "Cistus creticus kuru ekstresi", "Arap zamkı", "Sodyum hyaluronat", "Trehaloz", "Poliprotect moleküler kompleks", "Hipertonik deniz suyu", "Jelatin tannat", "Makrogol 4000", "Simetikon")
   - kimyasal_form: Varsa konsantrasyon, molekül ağırlığı veya kaynak detayı (örn. "%2,3 NaCl hipertonik", "%0,15 yüksek molekül ağırlıklı", "Kireçtaşı ve nahkolit mineralleri + polisakkarit"); yoksa "".
   - miktar: Birim dozda veya ml'de sayısal miktar varsa yaz (örn. 64, 760, 40, 3); yüzde/konsantrasyon ürünüyse ve tekil mg yoksa null bırak.
   - birim: "mg", "g", "ml", "%" veya ""; yoksa "".
   - brd_yuzde: null (tıbbi cihazlarda BRD olmaz).
   - porsiyon: Karşılık geldiği birim (örn. "1 pastil", "2 ml enjektör", "10 ml", "1 tablet", "1 saşe"); yoksa "".
3. "etki_mekanizmasi": Ürünün vücuttaki FİZİKSEL / MEKANİK etki biçimini 1 kısa Türkçe cümleyle yaz (örn. "Ağız ve farenks mukozası üzerinde fiziksel koruyucu film bariyeri oluşturur.", "Hipertonik ozmotik etkiyle nazal mukozadaki fazla sıvıyı çekerek mekanik dekonjesyon ve mukosiliyer temizlik sağlar.", "Eklem içi sinovyal sıvının viskoelastik ve kayganlaştırıcı özelliklerini fiziksel olarak destekler.").
4. "kullanim_amaclari": Ürünün resmi Kullanım Kılavuzunda (IFU) yer alan "Kullanım Amacı / Endikasyonlar" ifadelerini HİÇBİR KELİMESİNİ SANSÜRLEMEDEN, YUMUŞATMADAN VE GENELLEŞTİRMEDEN aslına tam sadık biçimde (birden fazla amaç varsa 1 ila 4 ayrı madde olarak) Türkçe yaz (ör. IFU'da "oral ve farenks mukoza üzerinde fiziksel (mekanik) bariyer oluşturmak suretiyle viral ve bakteriyel kaynaklı enfeksiyöz ve inflamatuar solunum yolu hastalıklarının önlenmesinde kullanılır" yazıyorsa bunu "dış etkenlere karşı mukozal koruma" diye törpüleme; resmi IFU cümlesini olduğu gibi aktar).
5. "ozellikler": Koruyucu/alkol/şeker/glüten içermeme, steril çok dozlu şişe teknolojisi, mukoadezif yapı, çapraz bağlı/yüksek molekül ağırlığı gibi gerçek ayırt edici ürün özellikleri.
6. "yas_ve_kullanim":
   - yas_grubu: Uygun olduğu yaş grubu (örn. "6 yaş ve üzeri çocuklar ve yetişkinler", "Yetişkinler", "Bebek, çocuk ve yetişkinler").
   - gunluk_doz: Rutin kullanım dozu ve sıklığı (örn. "Yetişkinlerde günde 3-6 kez 1 pastil ağızda yavaşça emilerek kullanılır.").
   - uyarilar: Önemli kullanım uyarıları; yoksa "".
7. "form": Türkçe ürün formu (örn. "Pastil", "Şurup / Oral Sıvı", "Oral Tablet", "Oral Kapsül", "Oral Saşe / Toz", "Oral / Ağız Spreyi", "Oral Jel", "Gargara / Ağız Çalkalama", "Burun Spreyi", "Göz Damlası", "Eklem İçi Enjeksiyon", "Vajinal Ovül / Kapsül").
8. "bulunan_barkod": Kaynakta 13 haneli EAN barkodu yazıyorsa yaz; yoksa "".

Yanıtını yalnızca şu JSON biçiminde ver:
{
  "bulundu": true,
  "kaynak": "okuduğun ürün sayfasının tam https adresi",
  "urun_adi_tam": "kaynaktaki tam ticari ürün adı",
  "bulunan_barkod": "",
  "form": "...",
  "etki_mekanizmasi": "...",
  "kullanim_amaclari": ["...", "..."],
  "bilesenler": [
    {
      "ad": "...",
      "kimyasal_form": "...",
      "miktar": 64,
      "birim": "mg",
      "brd_yuzde": null,
      "porsiyon": "1 pastil"
    }
  ],
  "ozellikler": ["...", "..."],
  "yas_ve_kullanim": {
    "yas_grubu": "...",
    "gunluk_doz": "...",
    "uyarilar": "..."
  }
}

Ürünün güvenilir bilgisini bulamazsan yalnızca { "bulundu": false } yaz.`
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

  const kullanimAmaclari = (Array.isArray(veri.kullanim_amaclari) ? veri.kullanim_amaclari : [])
    .map(temizMetin)
    .filter(Boolean)

  const bulunanBarkodHam = String(veri.bulunan_barkod || '').replace(/\D/g, '')
  const bulunanBarkod = bulunanBarkodHam.length >= 8 && bulunanBarkodHam.length <= 14 ? bulunanBarkodHam : ''

  return {
    kaynak,
    urun_adi_tam: temizMetin(veri.urun_adi_tam),
    bulunan_barkod: bulunanBarkod,
    form: temizMetin(veri.form),
    etki_mekanizmasi: temizMetin(veri.etki_mekanizmasi),
    kullanim_amaclari: kullanimAmaclari,
    bilesenler,
    ozellikler,
    yas_ve_kullanim: yasVeKullanim,
  }
}

async function tegIcerikAra(istek) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY tanımlı değil')

  const promptMetni = istek.urun_sinifi === 'tibbi_cihaz'
    ? tcIfuPromptuKur(istek)
    : tegPromptuKur(istek)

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
      input: promptMetni,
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
export async function tegIcerikOku({
  barkod,
  urun_adi,
  marka,
  ana_firma,
  farmasotik_form,
  urun_sinifi = 'teg',
  yenidenOku = false,
}) {
  const istek = {
    barkod: String(barkod || '').replace(/^TEST-/i, '').trim(),
    urun_adi: String(urun_adi || '').trim(),
    marka: String(marka || '').trim(),
    ana_firma: String(ana_firma || '').trim(),
    farmasotik_form: String(farmasotik_form || '').trim(),
    urun_sinifi: urun_sinifi === 'tibbi_cihaz' ? 'tibbi_cihaz' : 'teg',
  }
  const anahtar = `${istek.urun_sinifi}|${istek.barkod}|${istek.urun_adi}`.toLocaleLowerCase('tr-TR')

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
