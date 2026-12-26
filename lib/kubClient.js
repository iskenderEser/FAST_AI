import { OPENAI_MODEL } from './aiClient.js'

/**
 * Ürün bilgisini TİTCK'da yayımlanan KÜB'den okur.
 * KÜB web aramasıyla, yalnızca titck.gov.tr içinde aranır.
 */

const OPENAI_RESPONSES_ENDPOINT = 'https://api.openai.com/v1/responses'
const KUB_ALAN_ADI = 'titck.gov.tr'
const KUB_ZAMAN_ASIMI_MS = 90 * 1000
const ONBELLEK_SURESI_MS = 24 * 60 * 60 * 1000
const ONBELLEK_SINIRI = 200

const onbellek = new Map()
const suruyor = new Map()

const POPULASYON_ANAHTARLARI = ['cocuk', 'ileri_yas', 'gebelik', 'bobrek', 'karaciger']

function temizlePopulasyonUyarilari(ham) {
  if (!ham || typeof ham !== 'object' || Array.isArray(ham)) return {}
  const sonuc = {}
  for (const anahtar of POPULASYON_ANAHTARLARI) {
    const metin = temizMetin(ham[anahtar])
    if (metin) sonuc[anahtar] = metin
  }
  return sonuc
}

function formAramaIpucu(form = '') {
  const f = String(form || '').toLocaleLowerCase('tr-TR').trim()
  if (!f) return ''
  if (f.includes('süspansiyon') || f.includes('suspansiyon')) {
    return 'Not: TİTCK belgelerinde bu form "oral süspansiyon hazırlamak için kuru toz", "süspansiyon için toz" veya "oral süspansiyon" adıyla geçebilir.'
  }
  if (f.includes('tablet')) {
    return 'Not: TİTCK belgelerinde bu form "film kaplı tablet", "enterik kaplı tablet", "kaplı tablet" veya "tablet" adıyla geçebilir.'
  }
  if (f.includes('kapsül')) {
    return 'Not: TİTCK belgelerinde bu form "sert kapsül", "yumuşak kapsül" veya "kapsül" adıyla geçebilir.'
  }
  if (f.includes('şurup')) {
    return 'Not: TİTCK belgelerinde bu form "şurup" veya "oral çözelti" adıyla geçebilir.'
  }
  if (f.includes('flakon') || f.includes('ampul') || f.includes('enjeksiyon') || f.includes('infüzyon')) {
    return 'Not: TİTCK belgelerinde bu form "enjeksiyonluk/infüzyonluk çözelti hazırlamak için toz", "flakon" veya "ampul" adıyla geçebilir.'
  }
  return ''
}

function kubPromptuKur({ urun_adi, etken_madde, farmasotik_form, esdegerKabul }) {
  const satirlar = [
    urun_adi ? `Ürün adı: ${urun_adi}` : '',
    etken_madde ? `Etken madde: ${etken_madde}` : '',
    farmasotik_form ? `Farmasötik form: ${farmasotik_form}` : '',
  ].filter(Boolean)

  const ipucu = formAramaIpucu(farmasotik_form)

  const urunKurali = esdegerKabul
    ? "Ürünün kendi KÜB'ünü kullan. Bulamazsan aynı etken maddeyi aynı farmasötik formda içeren başka bir ürünün KÜB'ünü kullan."
    : "Yalnızca bu ürünün, bu farmasötik formdaki KÜB'ünü kullan. Başka ürünün ya da başka formun KÜB'ünü kullanma."

  return `Aşağıdaki ilacın Kısa Ürün Bilgisi (KÜB) belgesini titck.gov.tr içinde ara, bul ve oku.

${satirlar.join('\n')}${ipucu ? `\n${ipucu}` : ''}

${urunKurali} Kullanma Talimatı (KT) KÜB yerine geçmez.

Yalnızca KÜB'de yazan bilgiyi, sayıları değiştirmeden Türkçe yaz. KÜB'de yazmayanı atla, kendi bilginle tamamlama.

urun_adi: KÜB'deki marka adı; doz ve form yazma.
etken_madde: Etken maddenin Türkçe adı; tuzunu yazma. Birden çok etken madde varsa araya tire (-) koy.
atc_kodu: KÜB'de yazan ATC kodu.
ozellikler: Her özelliği ayrı ve kısa bir cümleyle yaz. Şunlardan KÜB'de yazanları al: etki mekanizması, etki spektrumu, emilim, doruk plazma konsantrasyonuna ulaşma süresi, biyoyararlanım, gıda etkisi, dağılım ve doku penetrasyonu, proteinlere bağlanma, yarılanma ömrü, metabolizma, atılım.
endikasyonlar: Bölüm 4.1'deki her endikasyonu yalnızca bir kez ve ayrı yaz. Pozoloji, bölüm 4.2'de bu farmasötik form ve endikasyon için yazan rutin dozdur (pediatrik formda mg/kg veya yaş/kilo dozunu yaz); kısa yaz.
populasyon_uyarilari: Bölüm 4.2 (Özel popülasyonlara ilişkin ek bilgiler), 4.3 (Kontrendikasyonlar) ve 4.6'yı (Gebelik ve laktasyon) kontrol et. YALNIZCA KÜB'de "önerilmez", "kullanılmamalıdır", "kontrendikedir", "yeterli veri yoktur" veya "ağır yetmezlikte kontrendike" gibi açık kısıt/uyarı olan grupları ekle. Kullanılabilen/güvenli olan grupları EKLEME (boş nesne {} kalabilir). Olası anahtarlar: "cocuk" (0-17 yaş), "ileri_yas" (65+ yaş), "gebelik" (gebelik/emzirme), "bobrek" (böbrek yetmezliği), "karaciger" (karaciğer yetmezliği). Her değer en fazla 1 kısa Türkçe cümle olsun.

Yanıtını yalnızca şu JSON biçiminde ver:
{
  "bulundu": true,
  "kaynak": "okuduğun KÜB'ün tam adresi",
  "urun_adi": "...",
  "etken_madde": "...",
  "atc_kodu": "...",
  "ozellikler": ["...", "..."],
  "endikasyonlar": [{ "endikasyon": "...", "pozoloji": "..." }],
  "populasyon_uyarilari": { "cocuk": "...", "gebelik": "..." }
}

KÜB'ü bulamaz ya da okuyamazsan yalnızca { "bulundu": false } yaz.`
}

export function titckAdresiMi(adres) {
  try {
    const { protocol, hostname } = new URL(adres)
    return protocol === 'https:' && (hostname === KUB_ALAN_ADI || hostname.endsWith(`.${KUB_ALAN_ADI}`))
  } catch {
    return false
  }
}

function adresAnahtari(adres) {
  const { hostname, pathname } = new URL(adres)
  let yol = pathname
  try {
    yol = decodeURIComponent(pathname)
  } catch {
    // Çözülemeyen adres olduğu gibi karşılaştırılır
  }
  return `${hostname.replace(/^www\./, '')}${yol}`
}

// AI'ın aramada gerçekten ulaştığı adresler
function ulasilanAdresler(yanit) {
  const adresler = []
  for (const oge of yanit.output || []) {
    if (oge.type === 'web_search_call') {
      if (oge.action?.url) adresler.push(oge.action.url)
      for (const kaynak of oge.action?.sources || []) adresler.push(kaynak.url)
    }
    if (oge.type === 'message') {
      for (const parca of oge.content || []) {
        for (const not of parca.annotations || []) {
          if (not.type === 'url_citation') adresler.push(not.url)
        }
      }
    }
  }
  return new Set(adresler.filter(titckAdresiMi).map(adresAnahtari))
}

function yanitMetni(yanit) {
  return (yanit.output || [])
    .filter(oge => oge.type === 'message')
    .flatMap(oge => oge.content || [])
    .filter(parca => parca.type === 'output_text')
    .map(parca => parca.text)
    .join('')
}

function temizMetin(deger) {
  return String(deger || '')
    .replace(/\(?\[[^\]]*\]\(https?:[^)]*\)\)?/g, '')
    .replace(/\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

// AI yanıtını doğrular: kaynak titck.gov.tr'de olmalı ve aramada gerçekten ulaşılmış olmalı.
export function cozumleKubYaniti(yanit) {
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
  if (!veri.bulundu) return null

  const kaynak = (String(veri.kaynak || '').match(/https:\/\/[^\s)\]>"]+/) || [''])[0]
  if (!titckAdresiMi(kaynak)) return null
  if (!ulasilanAdresler(yanit).has(adresAnahtari(kaynak))) return null

  const ozellikler = (Array.isArray(veri.ozellikler) ? veri.ozellikler : [])
    .map(temizMetin)
    .filter(Boolean)
  if (ozellikler.length === 0) return null

  const gorulenEndikasyonlar = new Set()
  const endikasyonlar = (Array.isArray(veri.endikasyonlar) ? veri.endikasyonlar : [])
    .map(e => ({ endikasyon: temizMetin(e?.endikasyon), pozoloji: temizMetin(e?.pozoloji) }))
    .filter(e => {
      if (!e.endikasyon) return false
      const anahtar = e.endikasyon.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i').replace(/[.,;:]+$/g, '').trim()
      if (gorulenEndikasyonlar.has(anahtar)) return false
      gorulenEndikasyonlar.add(anahtar)
      return true
    })

  const atcEslesmesi = String(veri.atc_kodu || '').toUpperCase().match(/^\s*([A-Z]\d{2}[A-Z]{1,2})(?:\d{2})?\s*$/)

  return {
    kaynak,
    urun_adi: temizMetin(veri.urun_adi),
    etken_madde: temizMetin(veri.etken_madde),
    atc_kodu_4: atcEslesmesi ? atcEslesmesi[1] : '',
    ozellikler,
    endikasyonlar,
    populasyon_uyarilari: temizlePopulasyonUyarilari(veri.populasyon_uyarilari),
  }
}

async function kubAra(istek) {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY tanımlı değil')

  const response = await fetch(OPENAI_RESPONSES_ENDPOINT, {
    method: 'POST',
    signal: AbortSignal.timeout(KUB_ZAMAN_ASIMI_MS),
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      reasoning: { effort: 'low' },
      tools: [{ type: 'web_search', filters: { allowed_domains: [KUB_ALAN_ADI] } }],
      tool_choice: 'required',
      include: ['web_search_call.action.sources'],
      input: kubPromptuKur(istek),
    }),
  })

  if (!response.ok) {
    const err = await response.json().catch(() => null)
    throw new Error(`OpenAI API hatası: ${err?.error?.message || response.status}`)
  }
  return cozumleKubYaniti(await response.json())
}

/**
 * KÜB'ü arar ve okur. Bulunamazsa null döner; bağlantı hatasında hata fırlatır.
 * @param {{ urun_adi: string, etken_madde: string, farmasotik_form: string, esdegerKabul?: boolean, yenidenOku?: boolean }} istek
 * @returns {Promise<{ kaynak: string, urun_adi: string, etken_madde: string, atc_kodu_4: string, ozellikler: string[], endikasyonlar: { endikasyon: string, pozoloji: string }[] } | null>}
 */
export async function kubOku({ urun_adi, etken_madde, farmasotik_form, esdegerKabul = false, yenidenOku = false }) {
  const istek = {
    urun_adi: String(urun_adi || '').trim(),
    etken_madde: String(etken_madde || '').trim(),
    farmasotik_form: String(farmasotik_form || '').trim(),
    esdegerKabul,
  }
  const anahtar = Object.values(istek).join('|').toLocaleLowerCase('tr-TR')

  const kayitli = onbellek.get(anahtar)
  if (!yenidenOku && kayitli && Date.now() < kayitli.bitis) return kayitli.kub
  if (suruyor.has(anahtar)) return suruyor.get(anahtar)

  const arama = kubAra(istek)
    .then(kub => {
      if (kub) {
        if (onbellek.size >= ONBELLEK_SINIRI) onbellek.delete(onbellek.keys().next().value)
        onbellek.set(anahtar, { kub, bitis: Date.now() + ONBELLEK_SURESI_MS })
      }
      return kub
    })
    .finally(() => suruyor.delete(anahtar))

  suruyor.set(anahtar, arama)
  return arama
}
