import { supabase } from '@/lib/supabase'
import { generateText } from '@/lib/aiClient'
import {
  formatCanonicalCombinationTr,
  parseAndTranslateIngredients,
} from '@/lib/openFdaClient'
import {
  normalizeHastaProfili,
  olusturPopulasyonNorm,
  olusturHastaProfiliEtiketi,
  olusturPubmedPopulasyonFiltresi,
  olusturAmbossPopulasyonKurali,
} from '@/lib/hastaProfili'

const ESEARCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi'
const EFETCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi'
const NCBI_PARAMS = 'tool=fast_cpr&email=info@mill.gen.tr'
const PUBMED_TIMEOUT_MS = 8500

// Aynı kombinasyon için eşzamanlı gelen çoklu stil isteklerinde tek PubMed araması yapılır
const suruyor = new Map()

function normAnahtar(metin) {
  return String(metin || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/\s+/g, ' ')
}

function cozumleUygulamaYolu(kullanimSekli = '') {
  const f = String(kullanimSekli || '').toLocaleLowerCase('tr-TR').trim()
  if (!f) return { kod: 'genel', en: 'clinical', sorguFiltresi: '' }

  if (f.includes('göz') || f.includes('oftalmik')) {
    return {
      kod: 'oftalmik',
      en: 'ophthalmic',
      sorguFiltresi: 'AND ("ophthalmic"[Title/Abstract] OR "eye"[Title/Abstract] OR "ocular"[Title/Abstract] OR "Ophthalmic Solutions"[MeSH Terms])',
    }
  }
  if (f.includes('kulak') || f.includes('otik')) {
    return {
      kod: 'otik',
      en: 'otic',
      sorguFiltresi: 'AND ("otic"[Title/Abstract] OR "ear drops"[Title/Abstract] OR "aural"[Title/Abstract])',
    }
  }
  if (f.includes('burun') || f.includes('nazal')) {
    return {
      kod: 'nazal',
      en: 'nasal',
      sorguFiltresi: 'AND ("nasal"[Title/Abstract] OR "intranasal"[Title/Abstract] OR "Administration, Intranasal"[MeSH Terms])',
    }
  }
  if (f.includes('gargara') || f.includes('ağız spreyi') || f.includes('pastil') || f.includes('oromukozal')) {
    return {
      kod: 'oromukozal',
      en: 'oromucosal / throat',
      sorguFiltresi: 'AND ("lozenge"[Title/Abstract] OR "lozenges"[Title/Abstract] OR "throat spray"[Title/Abstract] OR "gargle"[Title/Abstract] OR "mouthwash"[Title/Abstract] OR "oromucosal"[Title/Abstract])',
    }
  }
  if (f.includes('inhal') || f.includes('nebül')) {
    return {
      kod: 'inhalasyon',
      en: 'inhaled',
      sorguFiltresi: 'AND ("inhaled"[Title/Abstract] OR "inhalation"[Title/Abstract] OR "nebulized"[Title/Abstract] OR "Administration, Inhalation"[MeSH Terms])',
    }
  }
  if (f.includes('vajinal') || f.includes('ovül')) {
    return {
      kod: 'vajinal',
      en: 'vaginal',
      sorguFiltresi: 'AND ("vaginal"[Title/Abstract] OR "intravaginal"[Title/Abstract] OR "Administration, Intravaginal"[MeSH Terms])',
    }
  }
  if (f.includes('rektal') || f.includes('supozituvar') || f.includes('lavman')) {
    return {
      kod: 'rektal',
      en: 'rectal',
      sorguFiltresi: 'AND ("rectal"[Title/Abstract] OR "suppository"[Title/Abstract] OR "enema"[Title/Abstract] OR "Administration, Rectal"[MeSH Terms])',
    }
  }
  if (
    f.includes('intravenöz') || f.includes('intramüsküler') || f.includes('subkutan') ||
    f.includes('enjeksiyon') || f.includes('infüzyon') || f.includes('ampul') || f.includes('flakon')
  ) {
    return {
      kod: 'parenteral',
      en: 'parenteral / injectable',
      sorguFiltresi: 'AND ("intravenous"[Title/Abstract] OR "intramuscular"[Title/Abstract] OR "subcutaneous"[Title/Abstract] OR "injection"[Title/Abstract] OR "infusion"[Title/Abstract] OR "parenteral"[Title/Abstract] OR "Infusions, Intravenous"[MeSH Terms] OR "Injections"[MeSH Terms])',
    }
  }
  if (
    f.includes('tablet') || f.includes('kapsül') || f.includes('şurup') ||
    f.includes('süspansiyon') || f.includes('oral') || f.includes('saşe') || f.includes('damla')
  ) {
    return {
      kod: 'oral',
      en: 'oral / systemic',
      sorguFiltresi: 'NOT ("lozenge"[Title] OR "lozenges"[Title] OR "throat spray"[Title] OR "gargle"[Title] OR "mouthwash"[Title] OR "ophthalmic"[Title] OR "eye drops"[Title] OR "cataract"[Title] OR "patch"[Title] OR "patches"[Title] OR "plaster"[Title] OR "cataplasm"[Title] OR "topical"[Title] OR "gel"[Title] OR "cream"[Title] OR "ointment"[Title] OR "intravenous"[Title] OR "intramuscular"[Title] OR "subcutaneous"[Title] OR "injection"[Title] OR "infusion"[Title] OR "parenteral"[Title] OR "flurbiprofen axetil"[Title] OR "perioperative"[Title])',
    }
  }
  if (
    f.includes('topikal') || f.includes('dermal') || f.includes('krem') ||
    f.includes('merhem') || f.includes('pomad') || f.includes('losyon') ||
    f.includes('jel') || f.includes('şampuan') || f.includes('flaster')
  ) {
    return {
      kod: 'topikal',
      en: 'topical / cutaneous',
      sorguFiltresi: 'AND ("topical"[Title/Abstract] OR "cutaneous"[Title/Abstract] OR "dermal"[Title/Abstract] OR "cream"[Title/Abstract] OR "gel"[Title/Abstract] OR "ointment"[Title/Abstract] OR "patch"[Title/Abstract] OR "plaster"[Title/Abstract] OR "shampoo"[Title/Abstract] OR "Administration, Topical"[MeSH Terms] OR "Administration, Cutaneous"[MeSH Terms])',
    }
  }
  return { kod: 'genel', en: f, sorguFiltresi: '' }
}

function decodeXmlMetin(ham = '') {
  return String(ham || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/\s+/g, ' ')
    .trim()
}

function siniflandirCalismaTipi(pubTypes = []) {
  const joined = pubTypes.join(' | ').toLowerCase()
  if (joined.includes('meta-analysis')) return 'Meta-Analiz'
  if (joined.includes('systematic review')) return 'Sistematik Derleme'
  if (joined.includes('randomized controlled trial')) return 'Randomize Kontrollü Çalışma'
  if (joined.includes('clinical trial')) return 'Klinik Çalışma'
  if (joined.includes('comparative study')) return 'Karşılaştırmalı Klinik Çalışma'
  return 'Klinik Çalışma'
}

function ayristirPubmedXml(xmlText = '') {
  const makaleler = []
  const bloklar = String(xmlText || '').match(/<PubmedArticle>[\s\S]*?<\/PubmedArticle>/g) || []

  for (const blok of bloklar) {
    const pmid = decodeXmlMetin(blok.match(/<MedlineCitation[\s\S]*?<PMID[^>]*>(\d+)<\/PMID>/)?.[1] || '')
    if (!pmid) continue

    const baslik = decodeXmlMetin(blok.match(/<ArticleTitle[^>]*>([\s\S]*?)<\/ArticleTitle>/)?.[1] || '')
    const dergi = decodeXmlMetin(
      blok.match(/<ISOAbbreviation>([\s\S]*?)<\/ISOAbbreviation>/)?.[1] ||
      blok.match(/<Journal>[\s\S]*?<Title>([\s\S]*?)<\/Title>/)?.[1] ||
      ''
    )
    const yil =
      blok.match(/<JournalIssue[\s\S]*?<PubDate>[\s\S]*?<Year>(\d{4})<\/Year>/)?.[1] ||
      blok.match(/<JournalIssue[\s\S]*?<PubDate>[\s\S]*?<MedlineDate>[\s\S]*?(\d{4})/)?.[1] ||
      blok.match(/<ArticleDate[^>]*>[\s\S]*?<Year>(\d{4})<\/Year>/)?.[1] ||
      ''

    const pubTypes = Array.from(
      blok.matchAll(/<PublicationType[^>]*>([\s\S]*?)<\/PublicationType>/g),
      m => decodeXmlMetin(m[1])
    ).filter(Boolean)

    const meshTerimleri = Array.from(
      blok.matchAll(/<DescriptorName[^>]*>([\s\S]*?)<\/DescriptorName>/g),
      m => decodeXmlMetin(m[1])
    ).filter(Boolean)

    const abstractParcalari = Array.from(
      blok.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g),
      m => {
        const attrs = m[1] || ''
        const etiket = decodeXmlMetin(attrs.match(/\bLabel="([^"]+)"/i)?.[1] || '')
        const govde = decodeXmlMetin(m[2] || '')
        if (!govde) return ''
        return etiket ? `${etiket}: ${govde}` : govde
      }
    ).filter(Boolean)

    const abstractMetni = abstractParcalari.join(' ')
    if (!baslik || abstractMetni.length < 80) continue

    const kisaltilmisAbstract = abstractMetni.length > 6000
      ? `${abstractMetni.slice(0, 3800)} ... ${abstractMetni.slice(-2100)}`
      : abstractMetni

    makaleler.push({
      pmid,
      baslik,
      dergi,
      yil,
      calisma_tipi: siniflandirCalismaTipi(pubTypes),
      mesh_terimleri: meshTerimleri,
      pubmed_url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
      abstract: kisaltilmisAbstract,
    })
  }

  return makaleler
}

async function pubmedAraVeGetir(sorgu, retmax = 8) {
  const searchUrl = `${ESEARCH_URL}?db=pubmed&retmode=json&sort=relevance&retmax=${retmax}&${NCBI_PARAMS}&term=${encodeURIComponent(sorgu)}`
  const searchRes = await fetch(searchUrl, { signal: AbortSignal.timeout(PUBMED_TIMEOUT_MS) })
  if (!searchRes.ok) throw new Error(`PubMed esearch HTTP ${searchRes.status}`)

  const searchJson = await searchRes.json()
  const idList = Array.isArray(searchJson?.esearchresult?.idlist)
    ? searchJson.esearchresult.idlist.filter(Boolean)
    : []

  if (idList.length === 0) return []

  const fetchUrl = `${EFETCH_URL}?db=pubmed&retmode=xml&${NCBI_PARAMS}&id=${idList.join(',')}`
  const fetchRes = await fetch(fetchUrl, { signal: AbortSignal.timeout(PUBMED_TIMEOUT_MS) })
  if (!fetchRes.ok) throw new Error(`PubMed efetch HTTP ${fetchRes.status}`)

  const xmlText = await fetchRes.text()
  return ayristirPubmedXml(xmlText)
}

function kurTekMolekulSorgusu(molekul = '') {
  const m = String(molekul || '').trim().toLowerCase()
  if (!m) return ''
  if (m === 'clavulanic acid' || m === 'clavulanate') {
    return '("clavulanic acid"[Title/Abstract] OR "clavulanate"[Title/Abstract] OR "amoxiclav"[Title/Abstract] OR "co-amoxiclav"[Title/Abstract] OR "Clavulanic Acids"[MeSH Terms] OR "Amoxicillin-Potassium Clavulanate Combination"[MeSH Terms])'
  }
  return `("${m}"[Title/Abstract] OR "${m}"[MeSH Terms])`
}

function kurMolekulTerimi(ingilizceMolekuller = []) {
  const temiz = ingilizceMolekuller
    .map(m => String(m || '').trim().toLowerCase())
    .filter(Boolean)
  if (temiz.length === 0) return ''

  const parcalar = temiz.map(kurTekMolekulSorgusu).filter(Boolean)
  return parcalar.length === 1 ? parcalar[0] : `(${parcalar.join(' AND ')})`
}

function kurEndikasyonTerimi(ingilizceTerimler = []) {
  const temiz = ingilizceTerimler
    .map(t => String(t || '').trim().toLowerCase().replace(/"/g, ''))
    .filter(Boolean)
    .slice(0, 6)
  if (temiz.length === 0) return ''
  return `(${temiz.map(t => `"${t}"[Title/Abstract] OR "${t}"[MeSH Terms]`).join(' OR ')})`
}

const KLINIK_FILTRE =
  '("Meta-Analysis"[Publication Type] OR "Systematic Review"[Publication Type] OR "Randomized Controlled Trial"[Publication Type] OR "Clinical Trial"[Publication Type] OR "Comparative Study"[Publication Type]) NOT ("animals"[MeSH Terms] NOT "humans"[MeSH Terms])'

function ayiklaJsonNesnesi(hamMetin = '') {
  const temiz = String(hamMetin || '')
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim()
  const ilk = temiz.indexOf('{')
  const son = temiz.lastIndexOf('}')
  if (ilk === -1 || son <= ilk) return null
  try {
    return JSON.parse(temiz.slice(ilk, son + 1))
  } catch {
    return null
  }
}

async function cevirAramaTerimleri({ etkenKan, rakipKan, endikasyon }) {
  const sozlukUrunEn = parseAndTranslateIngredients(etkenKan)
  const sozlukRakipEn = rakipKan ? parseAndTranslateIngredients(rakipKan) : []

  const prompt = `Convert the following Turkish clinical indication and INN active ingredient(s) into concise English PubMed search terms.

Active ingredient (Turkish): ${etkenKan}
${rakipKan ? `Comparator active ingredient (Turkish): ${rakipKan}` : ''}
Approved indication (Turkish): ${endikasyon}

Rules:
- "drug_en": array of standard English INN molecule name(s) for the product (for fixed combinations list each component separately, e.g. ["amoxicillin", "clavulanic acid"]).
- "comp_en": array of standard English INN molecule name(s) for the comparator (empty array if no comparator).
- "indication_en": 3 to 6 concise English clinical condition / MeSH terms physicians actually use in PubMed titles for this indication. Include 1 to 2 broader core disease terms (e.g. "pharyngitis", "tonsillitis") plus specific sub-conditions clearly covered by the approved indication (e.g. for acute musculoskeletal pain include "low back pain", "soft tissue injury", "sprain"). Strip regulatory filler like "belirti ve bulgularının tedavisi", "duyarlı bakterilere bağlı", "penisilin alerjisi varlığında".

Return ONLY valid JSON:
{
  "drug_en": ["..."],
  "comp_en": ["..."],
  "indication_en": ["...", "..."]
}`

  try {
    const yanit = await generateText(prompt, {
      temperature: 0,
      maxOutputTokens: 220,
      reasoningEffort: 'low',
    })
    const parsed = ayiklaJsonNesnesi(yanit)
    return {
      urunEn: Array.isArray(parsed?.drug_en) && parsed.drug_en.length > 0 ? parsed.drug_en : sozlukUrunEn,
      rakipEn: Array.isArray(parsed?.comp_en) && parsed.comp_en.length > 0 ? parsed.comp_en : sozlukRakipEn,
      endikasyonEn: Array.isArray(parsed?.indication_en) ? parsed.indication_en.filter(Boolean) : [],
    }
  } catch {
    return {
      urunEn: sozlukUrunEn,
      rakipEn: sozlukRakipEn,
      endikasyonEn: [],
    }
  }
}

async function suzAmbossKaniti({
  mod,
  etkenKan,
  rakipKan,
  endikasyon,
  kullanimSekli,
  uygulamaYoluEn,
  hastaProfili,
  adayMakaleler,
}) {
  if (!Array.isArray(adayMakaleler) || adayMakaleler.length === 0) return []

  const profilEtiket = olusturHastaProfiliEtiketi(hastaProfili)
  const populasyonKurali = olusturAmbossPopulasyonKurali(hastaProfili)

  const adayBlok = adayMakaleler
    .map((m, idx) => {
      const meshSatiri = Array.isArray(m.mesh_terimleri) && m.mesh_terimleri.length > 0
        ? `\nMeSH: ${m.mesh_terimleri.slice(0, 18).join(', ')}`
        : ''
      return `[${idx + 1}] PMID: ${m.pmid} | Yıl: ${m.yil || '?'} | Tür: ${m.calisma_tipi} | Dergi: ${m.dergi}\nBaşlık: ${m.baslik}${meshSatiri}\nAbstract: ${m.abstract}`
    })
    .join('\n\n---\n\n')

  const karsilastirmaliKurallar = `DEĞERLENDİRME MODU: KARŞILAŞTIRMALI KLİNİK KANIT (${etkenKan} vs ${rakipKan})
Bir çalışmayı YALNIZCA aşağıdaki koşulların TAMAMI sağlanıyorsa kabul et:
1. Çalışma insan hastalarda hem "${etkenKan}" hem de "${rakipKan}" etken maddelerini doğrudan karşılaştırıyor veya meta-analiz içinde birlikte değerlendiriyor olmalı.
2. Çalışmanın endikasyonu "${endikasyon}" klinik tablosuyla (veya bu endikasyonun içerdiği alt hastalık tablolarından biriyle) uyumlu olmalı.
3. Uygulama yolu ürünün formuyla ("${kullanimSekli}" — ${uygulamaYoluEn}) uyumlu olmalı (örn. oral tablet için göz damlası, boğaz pastili/gargarası veya topikal yama çalışmalarını KESİNLİKLE REDDET).
4. POPÜLASYON UYUMU (${profilEtiket}): ${populasyonKurali}
5. Sonuç genel tabloda veya bu endikasyonun kapsadığı klinik alt grupta "${etkenKan}" lehine klinik üstünlük göstermeli VEYA benzer/eşdeğer klinik etkinlik yanında "${etkenKan}" lehine anlamlı bir tolerabilite, güvenlilik, tedavi uyumu ya da semptom kontrolü avantajı göstermeli. Rakibin ("${rakipKan}") daha üstün çıktığı veya "${etkenKan}" aleyhine sonuçlanan çalışmaları KESİNLİKLE REDDET.`

  const urunKlinikKurallar = `DEĞERLENDİRME MODU: ÜRÜN KLİNİK SONUÇ KANITI (${etkenKan})
Bir çalışmayı aşağıdaki koşullar sağlanıyorsa kabul et:
1. Çalışma insan hastalarda "${etkenKan}" etken maddesinin klinik etkinliğini, bakteriyolojik yanıtını veya semptom iyileşmesini değerlendiriyor olmalı (yalnızca sağlıklı gönüllü farmakokinetik, survey, reçeteleme analizi veya in vitro çalışmaları REDDET).
2. Çalışmanın endikasyonu "${endikasyon}" klinik tablosuyla (veya kapsadığı çekirdek hastalıkla) uyumlu olmalı.
3. Uygulama yolu ürünün formuyla ("${kullanimSekli}" — ${uygulamaYoluEn}) uyumlu olmalı (örn. oral tablet için göz damlası, boğaz pastili/gargarası, IV veya topikal jel çalışmalarını REDDET).
4. POPÜLASYON UYUMU (${profilEtiket}): ${populasyonKurali} (Not: Erişkin seçildiğinde erişkin+adolesan veya geniş yaş aralıklı meta-analiz/derlemeler kabul edilebilir; yalnızca çocuklara özgü çalışmaları REDDET.)
5. Çalışma sonucunda "${etkenKan}" için olumlu klinik yanıt, semptom azalması, eradikasyon, eşdeğer etkinlik veya iyileşme bulgusu yer almalı (aynı ilacın farklı doz/rejim karşılaştırmaları dahil).
6. Çalışma "${etkenKan}" etken maddesini${rakipKan ? ` "${rakipKan}" ile karşılaştırıyorsa ve "${rakipKan}"` : ' başka bir ilaçla karşılaştırıyorsa ve karşılaştırılan ilaç'} klinik açıdan açıkça daha üstün çıktıysa veya sonuç "${etkenKan}" aleyhineyse bu çalışmayı REDDET.`

  const prompt = `Sen AMBOSS kanıta dayalı tıp (EBM) denetçisisin. Aşağıdaki PubMed makale özetlerini incele ve tıbbi tanıtımda güvenle kullanılabilecek EN GÜÇLÜ 1 çalışmayı (çok güçlü birbirini tamamlayan kanıt varsa en fazla 2 çalışmayı) seç.

Ürün etken maddesi: ${etkenKan}
${rakipKan ? `Rakip etken madde: ${rakipKan}` : ''}
Onaylı endikasyon: ${endikasyon}
Farmasötik form: ${kullanimSekli} (${uygulamaYoluEn})
Hedef hasta profili: ${profilEtiket}

${mod === 'karsilastirmali' ? karsilastirmaliKurallar : urunKlinikKurallar}

ÖNEMLİ:
- Kanıt hiyerarşisinde Meta-Analiz ve Sistematik Derlemeleri, ardından Randomize Kontrollü Çalışmaları önceliklendir.
- Yalnızca yukarıdaki listede yer alan gerçek PMID değerlerini seçebilirsin. Hiçbir makale tüm koşulları sağlamıyorsa boş dizi döndür.
- "klinik_ozet_tr": Seçtiğin çalışmanın abstract metninde bu endikasyon (veya ilgili klinik alt grubu) için yer alan somut klinik bulguyu ve varsa sayısal oranı, doğruluktan ödün vermeden 1 kısa Türkçe cümleyle özetle. Abstract'ta yazmayan çıkarım ekleme.

ADAY MAKALELER:
${adayBlok}

Yanıtını YALNIZCA geçerli JSON olarak ver:
{
  "secilenler": [
    {
      "pmid": "12345678",
      "klinik_ozet_tr": "..."
    }
  ]
}`

  const yanit = await generateText(prompt, {
    temperature: 0,
    maxOutputTokens: 500,
    reasoningEffort: 'low',
  })

  const parsed = ayiklaJsonNesnesi(yanit)
  const secilenHam = Array.isArray(parsed?.secilenler) ? parsed.secilenler : []
  const harita = new Map(adayMakaleler.map(m => [String(m.pmid), m]))

  const dogrulanmis = []
  for (const item of secilenHam) {
    const pmid = String(item?.pmid || '').trim()
    const ozet = String(item?.klinik_ozet_tr || '').trim()
    const kaynakMakale = harita.get(pmid)
    if (!kaynakMakale || !ozet) continue
    if (dogrulanmis.some(d => d.pmid === pmid)) continue

    dogrulanmis.push({
      pmid: kaynakMakale.pmid,
      baslik: kaynakMakale.baslik,
      dergi: kaynakMakale.dergi,
      yil: kaynakMakale.yil,
      calisma_tipi: kaynakMakale.calisma_tipi,
      pubmed_url: kaynakMakale.pubmed_url,
      klinik_ozet_tr: ozet,
    })
    if (dogrulanmis.length === 2) break
  }

  return dogrulanmis
}

export function olusturPromptKanitMetni(kanitDuzeyi, kanitlar = []) {
  if (!kanitDuzeyi || kanitDuzeyi === 'yok' || !Array.isArray(kanitlar) || kanitlar.length === 0) {
    return 'bulunmuyor'
  }

  const etiket =
    kanitDuzeyi === 'karsilastirmali'
      ? 'Düzey: Doğrudan karşılaştırmalı klinik çalışma kanıtı (ürün ve rakip etken madde karşılaştırması)'
      : 'Düzey: Ürünün bu endikasyondaki klinik sonuç kanıtı (rakiple kafa kafaya çalışma yok; ürünün klinik etkinlik çalışması)'

  const maddeler = kanitlar
    .map(k => `- ${k.klinik_ozet_tr}`)
    .join('\n')

  return `${etiket}\n${maddeler}`
}

async function veritabanindanOku(etkenNorm, rakipNorm, endikasyonNorm, populasyonNorm) {
  const { data, error } = await supabase
    .from('pubmed_kanitlari')
    .select('kanit_duzeyi, kanitlar')
    .eq('etken_norm', etkenNorm)
    .eq('rakip_norm', rakipNorm)
    .eq('endikasyon_norm', endikasyonNorm)
    .eq('populasyon_norm', populasyonNorm)
    .maybeSingle()

  if (error || !data) return null
  return {
    kanitDuzeyi: data.kanit_duzeyi,
    kanitlar: Array.isArray(data.kanitlar) ? data.kanitlar : [],
  }
}

async function veritabaninaKaydet({
  etkenMadde,
  rakipEtken,
  endikasyon,
  etkenNorm,
  rakipNorm,
  endikasyonNorm,
  populasyonNorm,
  populasyonEtiket,
  kanitDuzeyi,
  aramaSorgusu,
  kanitlar,
}) {
  const { error } = await supabase
    .from('pubmed_kanitlari')
    .upsert(
      {
        etken_madde: etkenMadde,
        rakip_etken: rakipEtken,
        endikasyon,
        etken_norm: etkenNorm,
        rakip_norm: rakipNorm,
        endikasyon_norm: endikasyonNorm,
        populasyon_norm: populasyonNorm,
        populasyon_etiket: populasyonEtiket,
        kanit_duzeyi: kanitDuzeyi,
        arama_sorgusu: aramaSorgusu || '',
        kanitlar: Array.isArray(kanitlar) ? kanitlar : [],
        checked_at: new Date().toISOString(),
      },
      { onConflict: 'etken_norm,rakip_norm,endikasyon_norm,populasyon_norm' }
    )

  if (error) {
    console.error('PubMed kanıtı önbelleğe yazılamadı:', error.message)
  }
}

async function cozumlePubmedKaniti({
  etken_madde,
  rakip_etken,
  endikasyon,
  kullanim_sekli,
  hasta_profili,
}) {
  const etkenKan = formatCanonicalCombinationTr(etken_madde)
  const rakipKan = formatCanonicalCombinationTr(rakip_etken)
  const temizEndikasyon = String(endikasyon || '').trim()

  if (!etkenKan || !temizEndikasyon) {
    return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'bos' }
  }

  // Aynı etken madde ve rakip seçilmişse anlamsız karşılaştırma yapma
  const gecerliRakipKan = rakipKan && normAnahtar(rakipKan) !== normAnahtar(etkenKan) ? rakipKan : ''
  const yol = cozumleUygulamaYolu(kullanim_sekli)
  const profil = normalizeHastaProfili(hasta_profili)
  const populasyonNorm = olusturPopulasyonNorm(profil)
  const populasyonEtiket = olusturHastaProfiliEtiketi(profil)
  const populasyonFiltreEk = olusturPubmedPopulasyonFiltresi(profil)

  const etkenNorm = `${normAnahtar(etkenKan)}::${yol.kod}`
  const rakipNorm = gecerliRakipKan ? normAnahtar(gecerliRakipKan) : ''
  const endikasyonNorm = normAnahtar(temizEndikasyon)

  // 1. Önce DB önbelleğine bak (0 ms, PubMed'e gitmez)
  const kayitli = await veritabanindanOku(etkenNorm, rakipNorm, endikasyonNorm, populasyonNorm)
  if (kayitli) {
    return {
      kanitDuzeyi: kayitli.kanitDuzeyi,
      kanitlar: kayitli.kanitlar,
      promptMetni: olusturPromptKanitMetni(kayitli.kanitDuzeyi, kayitli.kanitlar),
      kaynak: 'db',
    }
  }

  // 2. İngilizce PubMed arama terimlerini hazırla
  const { urunEn, rakipEn, endikasyonEn } = await cevirAramaTerimleri({
    etkenKan,
    rakipKan: gecerliRakipKan,
    endikasyon: temizEndikasyon,
  })

  const urunTerim = kurMolekulTerimi(urunEn)
  const rakipTerim = gecerliRakipKan ? kurMolekulTerimi(rakipEn) : ''
  const endikasyonTerim = kurEndikasyonTerimi(endikasyonEn)

  if (!urunTerim || !endikasyonTerim) {
    return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'terim_yok' }
  }

  // 3. Kademe 1: Rakip varsa doğrudan kafa kafaya karşılaştırmalı klinik çalışma ara
  const formFiltreEk = yol.sorguFiltresi ? ` ${yol.sorguFiltresi}` : ''
  const ortakFiltreEk = `${formFiltreEk}${populasyonFiltreEk ? ` ${populasyonFiltreEk}` : ''}`
  const reddedilenKarsilastirmaliPmidler = new Set()

  if (rakipTerim) {
    const karsilastirmaliSorgu = `${urunTerim} AND ${rakipTerim} AND ${endikasyonTerim} AND ${KLINIK_FILTRE}${ortakFiltreEk}`
    const adaylar1 = await pubmedAraVeGetir(karsilastirmaliSorgu, 14)
    if (adaylar1.length > 0) {
      const secilen1 = await suzAmbossKaniti({
        mod: 'karsilastirmali',
        etkenKan,
        rakipKan: gecerliRakipKan,
        endikasyon: temizEndikasyon,
        kullanimSekli: kullanim_sekli || '',
        uygulamaYoluEn: yol.en,
        hastaProfili: profil,
        adayMakaleler: adaylar1,
      })

      if (secilen1.length > 0) {
        await veritabaninaKaydet({
          etkenMadde: etkenKan,
          rakipEtken: gecerliRakipKan,
          endikasyon: temizEndikasyon,
          etkenNorm,
          rakipNorm,
          endikasyonNorm,
          populasyonNorm,
          populasyonEtiket,
          kanitDuzeyi: 'karsilastirmali',
          aramaSorgusu: karsilastirmaliSorgu,
          kanitlar: secilen1,
        })
        return {
          kanitDuzeyi: 'karsilastirmali',
          kanitlar: secilen1,
          promptMetni: olusturPromptKanitMetni('karsilastirmali', secilen1),
          kaynak: 'pubmed',
        }
      }

      // 1. kademede elenen makalelerin 2. kademeden (tekli ürün kanıtı) geri sızmasını engelle
      for (const aday of adaylar1) {
        if (aday?.pmid) reddedilenKarsilastirmaliPmidler.add(String(aday.pmid))
      }
    }

    // Rakiple kafa kafaya kanıt çıkmadıysa, ürünün bu endikasyondaki tekli kanıtı daha önce DB'ye yazılmış mı kontrol et
    const tekliKayitli = await veritabanindanOku(etkenNorm, '', endikasyonNorm, populasyonNorm)
    const mirasGuvenli =
      tekliKayitli &&
      (tekliKayitli.kanitlar || []).every(k => !reddedilenKarsilastirmaliPmidler.has(String(k?.pmid)))

    if (mirasGuvenli) {
      await veritabaninaKaydet({
        etkenMadde: etkenKan,
        rakipEtken: gecerliRakipKan,
        endikasyon: temizEndikasyon,
        etkenNorm,
        rakipNorm,
        endikasyonNorm,
        populasyonNorm,
        populasyonEtiket,
        kanitDuzeyi: tekliKayitli.kanitDuzeyi,
        aramaSorgusu: 'tekli_onbellekten_miras',
        kanitlar: tekliKayitli.kanitlar,
      })
      return {
        kanitDuzeyi: tekliKayitli.kanitDuzeyi,
        kanitlar: tekliKayitli.kanitlar,
        promptMetni: olusturPromptKanitMetni(tekliKayitli.kanitDuzeyi, tekliKayitli.kanitlar),
        kaynak: 'db',
      }
    }
  }

  // 4. Kademe 2: Ürünün kendi etken maddesinin bu endikasyondaki klinik sonuç çalışmalarını ara
  const tekliSorgu = `${urunTerim} AND ${endikasyonTerim} AND ${KLINIK_FILTRE}${ortakFiltreEk}`
  const hamAdaylar2 = await pubmedAraVeGetir(tekliSorgu, 14)
  const adaylar2 = hamAdaylar2.filter(a => !reddedilenKarsilastirmaliPmidler.has(String(a?.pmid)))
  const secilen2 = adaylar2.length > 0
    ? await suzAmbossKaniti({
        mod: 'urun_klinik',
        etkenKan,
        rakipKan: gecerliRakipKan,
        endikasyon: temizEndikasyon,
        kullanimSekli: kullanim_sekli || '',
        uygulamaYoluEn: yol.en,
        hastaProfili: profil,
        adayMakaleler: adaylar2,
      })
    : []

  const sonDuzey = secilen2.length > 0 ? 'urun_klinik' : 'yok'

  // Rakipli aramada Kademe 1 elemesi yapıldıysa rakipsiz önbelleği kirletme
  if (!rakipNorm || reddedilenKarsilastirmaliPmidler.size === 0) {
    await veritabaninaKaydet({
      etkenMadde: etkenKan,
      rakipEtken: '',
      endikasyon: temizEndikasyon,
      etkenNorm,
      rakipNorm: '',
      endikasyonNorm,
      populasyonNorm,
      populasyonEtiket,
      kanitDuzeyi: sonDuzey,
      aramaSorgusu: tekliSorgu,
      kanitlar: secilen2,
    })
  }

  if (rakipNorm) {
    await veritabaninaKaydet({
      etkenMadde: etkenKan,
      rakipEtken: gecerliRakipKan,
      endikasyon: temizEndikasyon,
      etkenNorm,
      rakipNorm,
      endikasyonNorm,
      populasyonNorm,
      populasyonEtiket,
      kanitDuzeyi: sonDuzey,
      aramaSorgusu: tekliSorgu,
      kanitlar: secilen2,
    })
  }

  return {
    kanitDuzeyi: sonDuzey,
    kanitlar: secilen2,
    promptMetni: olusturPromptKanitMetni(sonDuzey, secilen2),
    kaynak: 'pubmed',
  }
}

/**
 * PubMed klinik kanıtını önce DB önbelleğinden, yoksa PubMed API + AMBOSS süzgecinden getirir.
 * Ağ/API hatası olursa CPR üretimini asla kırmaz; güvenli biçimde KÜB akışına ('yok') düşer.
 */
export async function getPubmedKaniti(parametreler = {}) {
  const populasyonNorm = olusturPopulasyonNorm(parametreler.hasta_profili)
  const anahtar = [
    normAnahtar(parametreler.etken_madde),
    normAnahtar(parametreler.rakip_etken),
    normAnahtar(parametreler.endikasyon),
    normAnahtar(parametreler.kullanim_sekli),
    populasyonNorm,
  ].join('|')

  if (!suruyor.has(anahtar)) {
    suruyor.set(
      anahtar,
      cozumlePubmedKaniti(parametreler)
        .catch(err => {
          console.error('PubMed kanıt çözümleme hatası (KÜB akışıyla devam ediliyor):', err.message)
          return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'hata' }
        })
        .finally(() => suruyor.delete(anahtar))
    )
  }

  return suruyor.get(anahtar)
}

/**
 * Aynı ürün/form/rakip/endikasyon/profil için daha önce gösterilmemiş
 * alternatif bir klinik çalışmayı PubMed'de arar (AMBOSS + popülasyon + form + rakip yön süzgeçleriyle).
 */
export async function getAlternatifPubmedKaniti({
  etken_madde,
  rakip_etken,
  endikasyon,
  kullanim_sekli,
  hasta_profili,
  haric_pmidler = [],
} = {}) {
  const etkenKan = formatCanonicalCombinationTr(etken_madde)
  const rakipKan = formatCanonicalCombinationTr(rakip_etken)
  const temizEndikasyon = String(endikasyon || '').trim()

  if (!etkenKan || !temizEndikasyon) {
    return { found: false, kanitDuzeyi: 'yok', kanit: null }
  }

  const gecerliRakipKan = rakipKan && normAnahtar(rakipKan) !== normAnahtar(etkenKan) ? rakipKan : ''
  const yol = cozumleUygulamaYolu(kullanim_sekli)
  const profil = normalizeHastaProfili(hasta_profili)
  const populasyonFiltreEk = olusturPubmedPopulasyonFiltresi(profil)
  const formFiltreEk = yol.sorguFiltresi ? ` ${yol.sorguFiltresi}` : ''
  const ortakFiltreEk = `${formFiltreEk}${populasyonFiltreEk ? ` ${populasyonFiltreEk}` : ''}`

  const haricSet = new Set(
    (Array.isArray(haric_pmidler) ? haric_pmidler : [])
      .map(id => String(id || '').trim())
      .filter(Boolean)
  )

  const { urunEn, rakipEn, endikasyonEn } = await cevirAramaTerimleri({
    etkenKan,
    rakipKan: gecerliRakipKan,
    endikasyon: temizEndikasyon,
  })

  const urunTerim = kurMolekulTerimi(urunEn)
  const rakipTerim = gecerliRakipKan ? kurMolekulTerimi(rakipEn) : ''
  const endikasyonTerim = kurEndikasyonTerimi(endikasyonEn)

  if (!urunTerim || !endikasyonTerim) {
    return { found: false, kanitDuzeyi: 'yok', kanit: null }
  }

  const reddedilenKarsilastirmaliPmidler = new Set(haricSet)

  // 1. Önce hariç tutulanlar dışındaki karşılaştırmalı çalışmaları dene
  if (rakipTerim) {
    const karsilastirmaliSorgu = `${urunTerim} AND ${rakipTerim} AND ${endikasyonTerim} AND ${KLINIK_FILTRE}${ortakFiltreEk}`
    const hamAdaylar1 = await pubmedAraVeGetir(karsilastirmaliSorgu, 20)
    const adaylar1 = hamAdaylar1.filter(a => a?.pmid && !haricSet.has(String(a.pmid)))

    if (adaylar1.length > 0) {
      const secilen1 = await suzAmbossKaniti({
        mod: 'karsilastirmali',
        etkenKan,
        rakipKan: gecerliRakipKan,
        endikasyon: temizEndikasyon,
        kullanimSekli: kullanim_sekli || '',
        uygulamaYoluEn: yol.en,
        hastaProfili: profil,
        adayMakaleler: adaylar1,
      })

      if (secilen1.length > 0) {
        return {
          found: true,
          kanitDuzeyi: 'karsilastirmali',
          kanit: secilen1[0],
        }
      }

      for (const aday of adaylar1) {
        if (aday?.pmid) reddedilenKarsilastirmaliPmidler.add(String(aday.pmid))
      }
    }
  }

  // 2. Karşılaştırmalı yeni çalışma yoksa tekli ürün klinik çalışmasını dene
  const tekliSorgu = `${urunTerim} AND ${endikasyonTerim} AND ${KLINIK_FILTRE}${ortakFiltreEk}`
  const hamAdaylar2 = await pubmedAraVeGetir(tekliSorgu, 20)
  const adaylar2 = hamAdaylar2.filter(a => a?.pmid && !reddedilenKarsilastirmaliPmidler.has(String(a.pmid)))

  if (adaylar2.length > 0) {
    const secilen2 = await suzAmbossKaniti({
      mod: 'urun_klinik',
      etkenKan,
      rakipKan: gecerliRakipKan,
      endikasyon: temizEndikasyon,
      kullanimSekli: kullanim_sekli || '',
      uygulamaYoluEn: yol.en,
      hastaProfili: profil,
      adayMakaleler: adaylar2,
    })

    if (secilen2.length > 0) {
      return {
        found: true,
        kanitDuzeyi: 'urun_klinik',
        kanit: secilen2[0],
      }
    }
  }

  return { found: false, kanitDuzeyi: 'yok', kanit: null }
}
