import { supabase } from '@/lib/supabase'
import { generateText } from '@/lib/aiClient'
import { tegBilesenNorm } from '@/lib/tegIcerikClient'
import {
  cozumleUrunSinifi,
  cozumleTibbiCihazUygulamaYolu,
} from '@/lib/tibbiCihazHelper'
import {
  cozumleTegProfil,
  beyandanBilesenNormBul,
  ayiklaTegPubmedEtkeni,
  cozumleTegPubmedHedefi,
} from '@/lib/tegPubmedHelper'

const ESEARCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi'
const EFETCH_URL = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi'
const NCBI_PARAMS = 'tool=fast_cpr_teg&email=info@mill.gen.tr'
const PUBMED_TIMEOUT_MS = 8500

// Eşzamanlı çoklu öğrenme stili isteklerinde aynı TEG kombinasyonu için tek PubMed araması yapılır
const suruyor = new Map()

const TEG_YAYIN_TIPI_FILTRESI =
  '("Meta-Analysis"[Publication Type] OR "Systematic Review"[Publication Type] OR "Randomized Controlled Trial"[Publication Type] OR "Clinical Trial"[Publication Type] OR "Comparative Study"[Publication Type]) NOT ("animals"[MeSH Terms] NOT "humans"[MeSH Terms]) NOT ("protocol"[Title] OR "study protocol"[Title])'

// TEG kapsamı dışındaki hastane yatışı, yoğun bakım, invaziv işlem ve ağır hastalık çalışmalarını başlıktan kesin eler
const TEG_AGIR_HASTALIK_NOT =
  'NOT ("fecal microbiota transplantation"[Title] OR "FMT"[Title] OR "in-hospital"[Title] OR "hospitalized"[Title] OR "intensive care"[Title] OR "critically ill"[Title] OR "sepsis"[Title] OR "necrotizing enterocolitis"[Title] OR "cancer"[Title] OR "carcinoma"[Title] OR "oncology"[Title] OR "chemotherapy"[Title] OR "radiotherapy"[Title] OR "ulcerative colitis"[Title] OR "Crohn\'s"[Title] OR "Crohn"[Title] OR "cirrhosis"[Title] OR "dialysis"[Title] OR "hemodialysis"[Title] OR "preeclampsia"[Title] OR "eclampsia"[Title] OR "postoperative"[Title] OR "perioperative"[Title] OR "bariatric"[Title] OR "intravenous"[Title] OR "parenteral"[Title] OR "intra-articular"[Title] OR "COVID-19"[Title] OR "SARS-CoV-2"[Title] OR "schizophrenia"[Title] OR "Alzheimer\'s"[Title] OR "Parkinson\'s"[Title] OR "stroke"[Title] OR "epilepsy"[Title])'

const TEG_ORAL_FORM_NOT =
  'NOT ("topical"[Title] OR "ophthalmic"[Title] OR "eye drops"[Title] OR "vaginal"[Title] OR "intravaginal"[Title] OR "cutaneous"[Title] OR "ointment"[Title] OR "wound dressing"[Title])'

function normAnahtar(metin) {
  return String(metin || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
}

function slugToken(metin = '') {
  return normAnahtar(metin)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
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
  if (joined.includes('comparative study')) return 'Karşılaştırmalı Çalışma'
  if (joined.includes('clinical trial')) return 'Klinik Çalışma'
  return 'Bilimsel Çalışma'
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

async function pubmedAraVeGetir(sorgu, retmax = 10) {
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

function olusturTegPopulasyonFiltresi(yasGrubu = '11+ yaş') {
  if (yasGrubu === '4-10 yaş') {
    return 'AND ("child"[MeSH Terms] OR "children"[Title/Abstract] OR "pediatric"[Title/Abstract] OR "paediatric"[Title/Abstract] OR "school-age"[Title/Abstract] OR "adolescent"[MeSH Terms]) NOT ("preterm"[Title] OR "neonatal"[Title] OR "newborn"[Title] OR "very low birth weight"[Title])'
  }
  return 'NOT ("in children"[Title] OR "pediatric"[Title] OR "paediatric"[Title] OR "infants"[Title] OR "infant"[Title] OR "neonatal"[Title] OR "preterm"[Title] OR "newborn"[Title])'
}

function olusturTegPopulasyonDenetimKurali(yasGrubu = '11+ yaş', cinsiyet = 'genel') {
  const kurallar = []
  if (yasGrubu === '4-10 yaş') {
    kurallar.push('Hedef yaş grubu 4–10 yaş çocuklardır: çocuk/pediatrik yaş grubunu kapsayan çalışmaları seç; prematüre/yenidoğan yoğun bakım (NICU, preterm) ve salt erişkin çalışmalarını KESİNLİKLE REDDET.')
  } else {
    kurallar.push(`Hedef yaş grubu ${yasGrubu} (erişkin/genç erişkin): erişkin popülasyonu kapsayan çalışmaları seç; yalnızca bebek veya çocuklarda ("in children", "pediatric", "infants") yapılmış çalışmaları KESİNLİKLE REDDET.`)
  }

  if (cinsiyet === 'kadin') {
    kurallar.push('Cinsiyet Kadın seçildi: yalnızca erkeklerde yapılmış çalışmaları REDDET; kadınları kapsayan çalışmaları kabul et.')
  } else if (cinsiyet === 'erkek') {
    kurallar.push('Cinsiyet Erkek seçildi: yalnızca kadınlarda veya gebelerde yapılmış çalışmaları REDDET; erkekleri kapsayan çalışmaları kabul et.')
  }

  return kurallar.join(' ')
}

function olusturTegBilesenKimligi(urun = null, seciliBeyan = '') {
  if (!urun) {
    return {
      anaEtkenTr: '',
      hedefNorm: '',
      etiketOzeti: '',
      ozellikOzeti: '',
      imzaNorm: '',
    }
  }

  const sinif = cozumleUrunSinifi(urun)
  const bilesenler = Array.isArray(urun.bilesenler) ? urun.bilesenler : []
  const ozellikler = Array.isArray(urun.ozellikler) ? urun.ozellikler : []
  const hedefNorm = sinif === 'tibbi_cihaz' ? '' : beyandanBilesenNormBul(seciliBeyan)
  const anaEtkenTr = ayiklaTegPubmedEtkeni(urun, seciliBeyan)

  const detayParcalari = bilesenler.slice(0, 16).map(b => {
    const ad = String(b?.ad || '').trim()
    if (!ad) return ''
    const form = b?.kimyasal_form ? ` (${String(b.kimyasal_form).trim()})` : ''
    const miktar =
      b?.miktar !== null && b?.miktar !== undefined && b?.miktar !== ''
        ? `: ${b.miktar} ${b.birim || ''}`.trimEnd()
        : ''
    return `${ad}${form}${miktar}`
  }).filter(Boolean)

  const imzaTokenlari = Array.from(
    new Set(
      bilesenler.slice(0, 12).map(b => {
        const bNorm = b?.bilesen_norm || tegBilesenNorm(b?.ad, b?.kimyasal_form)
        const formSlug = b?.kimyasal_form ? slugToken(b.kimyasal_form).slice(0, 28) : ''
        const adSlug = slugToken(b?.ad).slice(0, 32)
        if (bNorm && formSlug) return `${bNorm}_${formSlug}`
        return bNorm || adSlug
      }).filter(Boolean)
    )
  ).sort()

  const onek = sinif === 'tibbi_cihaz' ? 'tc' : 'teg'
  const cekirdek = hedefNorm || slugToken(anaEtkenTr) || slugToken(urun.alt_kategori) || `urun-${urun.id || 'x'}`
  const bilesenImza = imzaTokenlari.join('+').slice(0, 160) || cekirdek

  return {
    urunSinifi: sinif,
    anaEtkenTr: anaEtkenTr || urun.alt_kategori || urun.urun_adi || '',
    hedefNorm: cekirdek,
    etiketOzeti: detayParcalari.join('; ') || anaEtkenTr,
    ozellikOzeti: ozellikler.slice(0, 8).join(', '),
    etkiMekanizmasi: String(urun.yas_ve_kullanim?.etki_mekanizmasi || '').trim(),
    imzaNorm: `${onek}::${cekirdek}::${bilesenImza}`,
  }
}

function kurOrGrubu(terimler = [], alan = 'Title/Abstract', maxAdet = 7) {
  const temiz = Array.from(
    new Set(
      (Array.isArray(terimler) ? terimler : [])
        .map(t => String(t || '').trim().replace(/"/g, ''))
        .filter(t => t.length >= 2)
    )
  ).slice(0, maxAdet)

  if (temiz.length === 0) return ''
  if (alan === 'Title/Abstract+MeSH') {
    return `(${temiz.map(t => `"${t}"[Title/Abstract] OR "${t}"[MeSH Terms]`).join(' OR ')})`
  }
  if (alan === 'Title+MeSHMajor') {
    return `(${temiz.map(t => `"${t}"[Title] OR "${t}"[MeSH Major Topic]`).join(' OR ')})`
  }
  return `(${temiz.map(t => `"${t}"[${alan}]`).join(' OR ')})`
}

async function cevirTegAramaTerimleri({
  anaKimlik,
  rakipKimlik,
  altKategori = '',
  beyanModu = 'resmi_beyan',
  beyanMetni = '',
  ihtiyacCumlesi = '',
}) {
  const isTc = anaKimlik.urunSinifi === 'tibbi_cihaz'
  const tcYol = isTc ? cozumleTibbiCihazUygulamaYolu(altKategori, altKategori) : null
  const hedefCerçeve = isTc
    ? String(beyanMetni || '').trim()
    : cozumleTegPubmedHedefi({
        beyanMetni,
        beyanModu,
        altKategori,
      })

  const prompt = `You design high-precision English PubMed search terms for a ${isTc ? 'CE-MARKED SUBSTANCE-BASED MEDICAL DEVICE (Tıbbi Cihaz — physical/mechanical barrier, mucosal, ophthalmic, nasal, or viscosupplementation)' : 'ORAL DIETARY SUPPLEMENT (Takviye Edici Gıda - TEG)'} scientific reference engine.

Product primary active focus (Turkish): ${anaKimlik.anaEtkenTr}
Product category / route: ${altKategori || (isTc ? 'Medical Device' : 'Dietary Supplement')}${tcYol ? ` (${tcYol.en})` : ''}
Product EXACT label ingredients / strains / forms: ${anaKimlik.etiketOzeti}
${anaKimlik.etkiMekanizmasi ? `Physical/mechanical mode of action: ${anaKimlik.etkiMekanizmasi}` : ''}
${anaKimlik.ozellikOzeti ? `Product formulation features: ${anaKimlik.ozellikOzeti}` : ''}
${rakipKimlik?.etiketOzeti ? `Comparator label ingredients / forms: ${rakipKimlik.etiketOzeti}` : ''}
Approved ${isTc ? 'IFU intended use / indication' : 'physiological claim / focus'} (Turkish): ${hedefCerçeve}
Consumer/patient daily complaint (Turkish): ${ihtiyacCumlesi || hedefCerçeve}

CRITICAL RULES FOR DIETARY SUPPLEMENTS:
1. "core_ingredient_en": 1 to 4 English nutrient / supplement terms ONLY for the ingredient targeted by the claim/focus (e.g. ["probiotics", "synbiotics"] for a probiotic claim; ["magnesium", "magnesium supplementation"] for a magnesium claim; ["ascorbic acid", "vitamin C"] for a vitamin C claim even if the product has other vitamins; ["glucosamine", "chondroitin", "methylsulfonylmethane"] for a joint complex; ["hydrolyzed collagen", "collagen peptides"] for collagen).
2. "label_strain_or_form_en": 1 to 6 specific bacterial genera/species (include both classic Lactobacillus and modern Lacticaseibacillus/Lactiplantibacillus names if applicable) OR specific chemical salt/chelate/ester forms ACTUALLY PRESENT on this product's label for that ingredient (e.g. ["Lactobacillus rhamnosus", "Lacticaseibacillus rhamnosus", "Lactobacillus acidophilus", "Bifidobacterium longum", "Bifidobacterium bifidum"], or ["magnesium bisglycinate", "magnesium glycinate", "magnesium citrate", "magnesium malate"], or ["triglyceride", "re-esterified triglyceride"], or ["cholecalciferol", "menaquinone-7"]). NEVER list a strain or chemical form not present on the label (e.g. NEVER list Saccharomyces if absent!). Return [] if no specific strain/salt applies.
3. "comparator_en": 1 to 4 English terms for the comparator's corresponding ingredient or competing salt/ester form ONLY if a comparator supplement is provided and differs meaningfully (e.g. ["magnesium oxide"] or ["ethyl ester"]); otherwise [].
4. "daily_need_outcomes_en": 4 to 7 English physiological, functional, or subclinical outcome terms matching BOTH the consumer's daily complaint AND the claim in ambulatory adults/children (e.g. for difficulty passing stool on vacation -> ["functional constipation", "constipation", "stool frequency", "bowel habit", "bowel movement", "intestinal transit", "stool consistency"]; for evening exhaustion -> ["fatigue", "physical fatigue", "tiredness", "vitality", "subjective energy"]; for skin dullness/elasticity -> ["skin elasticity", "skin hydration", "dermal collagen", "skin wrinkling"]). NEVER invent severe hospital diseases or unrelated clinical syndromes!
5. "broad_physiology_en": 2 to 4 broader physiological function or oral bioavailability terms backing the claim (e.g. ["gut microbiota", "intestinal microbiota", "bowel regularity"] or ["bioavailability", "intestinal absorption", "serum magnesium"]).
6. "off_topic_title_excludes_en": 2 to 6 English clinical condition terms that commonly pollute PubMed for this ingredient but CONTRADICT or miss the consumer's daily complaint (e.g. when complaint is difficulty passing stool/constipation, exclude ["diarrhea", "irritable bowel syndrome", "Helicobacter", "vaginitis", "atopic dermatitis"]; when complaint is skin elasticity for collagen, exclude ["osteoarthritis", "wound", "periodontal"]). Do NOT put any term here that overlaps with "daily_need_outcomes_en".

Return ONLY valid JSON:
{
  "core_ingredient_en": ["..."],
  "label_strain_or_form_en": ["..."],
  "comparator_en": ["..."],
  "daily_need_outcomes_en": ["..."],
  "broad_physiology_en": ["..."],
  "off_topic_title_excludes_en": ["..."]
}`

  const yanit = await generateText(prompt, {
    temperature: 0,
    maxOutputTokens: 360,
    reasoningEffort: 'low',
  })
  const parsed = ayiklaJsonNesnesi(yanit) || {}
  return {
    coreIngredientEn: Array.isArray(parsed.core_ingredient_en) ? parsed.core_ingredient_en.filter(Boolean) : [],
    strainOrFormEn: Array.isArray(parsed.label_strain_or_form_en) ? parsed.label_strain_or_form_en.filter(Boolean) : [],
    comparatorEn: Array.isArray(parsed.comparator_en) ? parsed.comparator_en.filter(Boolean) : [],
    dailyNeedEn: Array.isArray(parsed.daily_need_outcomes_en) ? parsed.daily_need_outcomes_en.filter(Boolean) : [],
    broadPhysiologyEn: Array.isArray(parsed.broad_physiology_en) ? parsed.broad_physiology_en.filter(Boolean) : [],
    offTopicExcludesEn: Array.isArray(parsed.off_topic_title_excludes_en) ? parsed.off_topic_title_excludes_en.filter(Boolean) : [],
  }
}

async function suzTegBilimselKaniti({
  mod = 'urun_klinik',
  urunAdi = '',
  anaKimlik,
  rakipKimlik = null,
  beyanMetni = '',
  beyanModu = 'resmi_beyan',
  ihtiyacCumlesi = '',
  form = 'Oral takviye',
  yasGrubu = '11+ yaş',
  cinsiyet = 'genel',
  adayMakaleler = [],
  maxSecim = 1,
}) {
  if (!Array.isArray(adayMakaleler) || adayMakaleler.length === 0) return []

  const isTc = anaKimlik.urunSinifi === 'tibbi_cihaz'
  const populasyonKurali = olusturTegPopulasyonDenetimKurali(yasGrubu, cinsiyet)
  const fizyolojikCerceve = isTc
    ? String(beyanMetni || '').trim()
    : cozumleTegPubmedHedefi({
        beyanMetni,
        beyanModu,
        altKategori: anaKimlik.anaEtkenTr,
      })
  const adayBlok = adayMakaleler
    .map((m, idx) => {
      const meshSatiri = Array.isArray(m.mesh_terimleri) && m.mesh_terimleri.length > 0
        ? `\nMeSH: ${m.mesh_terimleri.slice(0, 16).join(', ')}`
        : ''
      return `[${idx + 1}] PMID: ${m.pmid} | Yıl: ${m.yil || '?'} | Tür: ${m.calisma_tipi} | Dergi: ${m.dergi}\nBaşlık: ${m.baslik}${meshSatiri}\nAbstract: ${m.abstract}`
    })
    .join('\n\n---\n\n')

  const karsilastirmaliBolum = `DEĞERLENDİRME MODU: KARŞILAŞTIRMALI TAKVİYE / FORMÜLASYON KANITI
Bir çalışmayı YALNIZCA aşağıdaki koşulların TAMAMI sağlanıyorsa kabul et:
1. Çalışma insanlarda ürünün ilgili ana bileşen/kimyasal formunu (${anaKimlik.anaEtkenTr} — ${anaKimlik.etiketOzeti}) ile rakip ürünün karşı düşen bileşen/kimyasal formunu (${rakipKimlik?.etiketOzeti || ''}) doğrudan karşılaştırıyor veya meta-analiz içinde birlikte değerlendiriyor olmalı.
2. Sonuç ürünümüzün bileşen/kimyasal formu lehine daha yüksek biyoyararlanım/emilim, daha iyi tolerabilite veya seçilen fizyolojik hedefle uyumlu üstün bir fonksiyonel destek göstermeli. Rakip formun üstün çıktığı veya fark bulunmayan çalışmaları KESİNLİKLE REDDET.`

  const tekliBolum = `DEĞERLENDİRME MODU: TEG BİLEŞEN / FİZYOLOJİK DESTEK KANITI
Bir çalışmayı aşağıdaki koşulların TAMAMI sağlanıyorsa kabul et:
1. ETİKET BİLEŞEN / SUŞ / FORM UYUMU: Ticari takviyelerin tüm çoklu reçetesinin (ör. 5 suş + vitaminler veya 3 mineral tuzu + B6) tek bir akademik makalede birebir aynı ticari karışımla yer alması GEREKMEZ. Çalışmanın, hedef ana bileşeni (${anaKimlik.anaEtkenTr}) veya ürün etiketinde bulunan tür/suş/kimyasal tuz formlarından EN AZ BİRİNİ (${anaKimlik.etiketOzeti}) incelemesi KABUL İÇİN YETERLİDİR. Buna karşılık yalnızca ürün etiketinde HİÇ BULUNMAYAN yabancı bir mikroorganizma suşunu (ör. üründe Saccharomyces yokken yalnızca Saccharomyces boulardii veya Bacillus çalışılması) ya da yabancı bir etken maddeyi inceleyen çalışmaları KESİNLİKLE REDDET.
2. GÜNLÜK İHTİYAÇ → FİZYOLOJİK EKSEN UYUMU: Danışanın cümlesi ("${ihtiyacCumlesi}") günlük yaşamdan bir örnektir; çalışmanın birebir o yaşam senaryosunda (ör. "tatildeki kişilerde" veya "akşam işten çıkanlarda") yapılmış olması GEREKMEZ. Çalışmanın, bu yakınmanın altında yatan FİZYOLOJİK / FONKSİYONEL EKSENİ (ör. tuvalete çıkamama yakınması için fonksiyonel kabızlık, dışkı kıvamı/sıklığı, bağırsak geçişi ve mikrobiyota dengesi; yorgunluk yakınması için yorgunluk/enerji/uyku-toparlanma veya ilgili organik mineral tuzunun insan biyoyararlanımı/emilimi; cilt yakınması için cilt elastikiyeti, nemi ve dermal kolajen yoğunluğu) desteklemesi TAM UYUM kabul edilir. Bambaşka klinik tablolara odaklanan çalışmaları (ör. tuvalete çıkamama için akut ishal, Helicobacter veya atopik dermatit; cilt için kemik kırığı veya diş eti) KESİNLİKLE REDDET.`

  const ortakKural3 = isTc
    ? `3. UYGULAMA YOLU VE MEKANİK/KLİNİK KAPSAM UYUMU: Çalışmadaki uygulama yolu ürünün formuyla ("${form}") birebir uyumlu olmalıdır (ör. göz damlası için oftalmik/oküler çalışma, burun spreyi için nazal çalışma, eklem içi ürün için intra-artiküler viskosüplementasyon çalışması, pastil/şurup/oral bariyer için orofarengeal veya gastrointestinal mukozal çalışma; farklı uygulama yollarını KESİNLİKLE REDDET). Yoğun bakım, kanser/kemoterapi, sepsis ve diyaliz çalışmalarını REDDET.`
    : `3. HASTANE / AĞIR KLİNİK HASTALIK YASAĞI: Hastanede yatan hastalarda (in-hospital, ICU), çoklu ilaca dirençli bakteri kolonizasyonunda, fekal mikrobiyota naklinde (FMT), kanser/kemoterapi, diyaliz, siroz, ülseratif kolit/Crohn, sepsis, preeklampsi, cerrahi/postoperatif veya damar içi/enjeksiyon (IV, parenteral, intra-artiküler) uygulamalarda yapılan çalışmaları KESİNLİKLE REDDET. Sağlıklı bireylerde, aktif bireylerde veya ayaktan fonksiyonel yakınması (ör. fonksiyonel kabızlık, yorgunluk, uyku/stres, cilt kuruluğu/elastikiyet kaybı, eklem tutukluğu) olan bireylerde yapılan oral takviye ve biyoyararlanım çalışmalarını BİRİNCİL KANIT kabul et.`

  const prompt = `Sen ${isTc ? 'CE belgeli madde bazlı tıbbi cihazlar (mukozal bariyer, oftalmik, nazal, viskosüplementasyon) literatürü' : 'takviye edici gıdalar (TEG) ve klinik beslenme literatürü'} konusunda uzman bir Kanıta Dayalı Bilim (EBM) denetçisisin.
Aşağıdaki PubMed makale özetlerini incele ve bu ürün ile yakınma için BİLİMSEL OLARAK EN GÜÇLÜ ${maxSecim} çalışmayı seç.

Ürün adı: ${urunAdi}
Form / Uygulama yolu: ${form}
Hedef ana bileşen: ${anaKimlik.anaEtkenTr}
Ürün etiket bileşenleri: ${anaKimlik.etiketOzeti}
${anaKimlik.etkiMekanizmasi ? `Fiziksel / mekanik etki mekanizması: ${anaKimlik.etkiMekanizmasi}` : ''}
${anaKimlik.ozellikOzeti ? `Formülasyon özellikleri: ${anaKimlik.ozellikOzeti}` : ''}
Fizyolojik tanıtım ekseni: ${fizyolojikCerceve}
Danışanın günlük ihtiyaç / yakınma cümlesi: "${ihtiyacCumlesi}"

${mod === 'karsilastirmali' ? karsilastirmaliBolum : tekliBolum}

ORTAK KESİN KURALLAR:
${ortakKural3}
4. HEDEF PROFİL UYUMU: ${populasyonKurali}
5. OLUMLU SONUÇ ŞARTI: Çalışma sonucunda incelenen bileşen/form lehine en az bir anlamlı fizyolojik destek, semptom/konfor iyileşmesi (ör. dışkı kıvamı veya dışkılama düzeni, cilt elastikiyeti/nemi, yorgunluk/uyku kalitesi), mikrobiyota dengesi veya üstün biyoyararlanım/emilim bulgusu yer almalıdır. Tamamen etkisiz/plasebodan farksız çıkan çalışmaları KESİNLİKLE REDDET.
6. KANIT HİYERARŞİSİ: Koşulları sağlayan adaylar arasında ürünün spesifik tür/suş/tuz formunu doğrudan içeren Meta-Analiz, Sistematik Derleme ve çift kör Randomize Kontrollü Çalışmaları önceliklendir. Hiçbir aday uygun değilse boş dizi ([]) döndür.
7. "klinik_ozet_tr": Seçtiğin çalışmanın abstract metnindeki somut olumlu fizyolojik/fonksiyonel veya biyoyararlanım bulgusunu 1 kısa Türkçe cümleyle özetle. Bu özette hastalık tedavisi vaadi ("tedavi eder", "iyileştirir", "önler", "hastalığını geçirir") KULLANMA; fizyolojik destek diliyle yaz.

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
    maxOutputTokens: 450,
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
    if (dogrulanmis.length >= maxSecim) break
  }

  return dogrulanmis
}

export function olusturTegPromptKanitMetni(kanitDuzeyi, kanitlar = []) {
  if (!kanitDuzeyi || kanitDuzeyi === 'yok' || !Array.isArray(kanitlar) || kanitlar.length === 0) {
    return 'bulunmuyor'
  }

  const etiket =
    kanitDuzeyi === 'karsilastirmali'
      ? 'Düzey: Doğrudan karşılaştırmalı bilimsel çalışma kanıtı (ürün bileşen/formu ile rakip bileşen/form karşılaştırması — Avantaj cümlesinde hastalık veya tedavi iddiasına dönüştürmeden kullan)'
      : 'Düzey: Ürünün bileşen/formülasyonuna ilişkin bilimsel çalışma kanıtı (doğrudan karşılaştırmalı değil; Yarar cümlesinde günlük fizyolojik desteği güçlendiren referans olarak, hiçbir hastalık veya tedavi adı geçirmeden kısaca an)'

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
    console.error('TEG PubMed kanıtı önbelleğe yazılamadı:', error.message)
  }
}

async function toplaTekliTegAdaylari({
  terimler,
  ortakFiltre,
  dinamikHaricNot = '',
  haricPmidSet = new Set(),
  hedefAdet = 16,
  retmax = 10,
}) {
  const birlesik = []
  const gorulen = new Set(haricPmidSet)
  const sorgular = []

  const coreBaslikGrup = kurOrGrubu(terimler.coreIngredientEn, 'Title+MeSHMajor', 4)
  const coreGrup = kurOrGrubu(terimler.coreIngredientEn, 'Title/Abstract+MeSH', 4)
  const ozelFormGrup = kurOrGrubu(terimler.strainOrFormEn, 'Title/Abstract', 6)
  const gunlukIhtiyacGrup = kurOrGrubu(terimler.dailyNeedEn, 'Title/Abstract+MeSH', 7)
  const genisFizyolojiGrup = kurOrGrubu(
    [...terimler.broadPhysiologyEn, 'bioavailability', 'intestinal absorption', 'supplementation'],
    'Title/Abstract',
    6
  )

  const kisaBekle = () => new Promise(res => setTimeout(res, 320))

  const ekleAdaylar = (liste = []) => {
    for (const m of liste) {
      if (!m?.pmid || gorulen.has(String(m.pmid))) continue
      gorulen.add(String(m.pmid))
      birlesik.push(m)
      if (birlesik.length >= hedefAdet) break
    }
  }

  // Kademe A1: Ürünün gerçek etiket suşları / tuz-ester formları + danışanın günlük ihtiyaç ekseni
  if (ozelFormGrup && gunlukIhtiyacGrup) {
    const qA1 = `${ozelFormGrup} AND ${gunlukIhtiyacGrup} AND ${TEG_YAYIN_TIPI_FILTRESI} ${ortakFiltre}${dinamikHaricNot}`
    sorgular.push(qA1)
    const rA1 = await pubmedAraVeGetir(qA1, retmax)
    ekleAdaylar(rA1)
  }

  // Kademe A2: Ana beyan bileşeni (başlık/ana konu odağında) + danışanın günlük ihtiyaç ekseni
  if (birlesik.length < Math.min(8, hedefAdet) && (coreBaslikGrup || coreGrup) && gunlukIhtiyacGrup) {
    if (sorgular.length > 0) await kisaBekle()
    const qA2 = `${coreBaslikGrup || coreGrup} AND ${gunlukIhtiyacGrup} AND ${TEG_YAYIN_TIPI_FILTRESI} ${ortakFiltre}${dinamikHaricNot}`
    sorgular.push(qA2)
    const rA2 = await pubmedAraVeGetir(qA2, retmax)
    ekleAdaylar(rA2)
  }

  // Kademe B: Spesifik tuz/suş veya ana bileşen + fizyolojik fonksiyon / biyoyararlanım çalışmaları
  const bilesenBaslikGrup = kurOrGrubu(
    [...terimler.strainOrFormEn, ...terimler.coreIngredientEn],
    'Title+MeSHMajor',
    7
  )
  if (birlesik.length < 8 && bilesenBaslikGrup && genisFizyolojiGrup) {
    if (sorgular.length > 0) await kisaBekle()
    const qB = `${bilesenBaslikGrup} AND ${genisFizyolojiGrup} AND ${TEG_YAYIN_TIPI_FILTRESI} ${ortakFiltre}${dinamikHaricNot}`
    sorgular.push(qB)
    const rB = await pubmedAraVeGetir(qB, retmax)
    ekleAdaylar(rB)
  }

  return {
    adaylar: birlesik,
    aramaSorgusu: sorgular.join(' || '),
  }
}

async function cozumleTegPubmedKaniti({
  ana_urun,
  rakip_urun = null,
  beyan_metni = '',
  beyan_modu = 'resmi_beyan',
  ihtiyac_cumlesi = '',
  yas_grubu = '11+ yaş',
  cinsiyet = 'genel',
}) {
  const temizBeyan = String(beyan_metni || '').trim()
  const temizIhtiyac = String(ihtiyac_cumlesi || '').trim()
  if (!ana_urun || !temizBeyan) {
    return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'bos' }
  }

  const profil = cozumleTegProfil(yas_grubu, cinsiyet)
  const anaKimlik = olusturTegBilesenKimligi(ana_urun, temizBeyan)
  const hamRakipKimlik = rakip_urun ? olusturTegBilesenKimligi(rakip_urun, '') : null
  const gecerliRakipKimlik =
    hamRakipKimlik && hamRakipKimlik.imzaNorm && hamRakipKimlik.imzaNorm !== anaKimlik.imzaNorm
      ? hamRakipKimlik
      : null

  if (!anaKimlik.anaEtkenTr) {
    return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'etken_yok' }
  }

  const isTcAna = anaKimlik.urunSinifi === 'tibbi_cihaz'
  const onekAna = isTcAna ? 'tc' : 'teg'
  const etkenNorm = anaKimlik.imzaNorm
  const rakipNorm = gecerliRakipKimlik ? gecerliRakipKimlik.imzaNorm : ''
  const endikasyonBirlesik = temizIhtiyac ? `${temizBeyan} | ${temizIhtiyac}` : temizBeyan
  const endikasyonNorm = `${onekAna}::${normAnahtar(temizBeyan)}::${normAnahtar(temizIhtiyac)}`
  const populasyonNorm = `${onekAna}_${profil.populasyonNorm}`
  const populasyonEtiket = `${isTcAna ? 'TC' : 'TEG'} · ${profil.etiket}`

  // 1) Önce TEG ayrıştırılmış DB önbelleğine bak
  const kayitli = await veritabanindanOku(etkenNorm, rakipNorm, endikasyonNorm, populasyonNorm)
  if (kayitli) {
    return {
      kanitDuzeyi: kayitli.kanitDuzeyi,
      kanitlar: kayitli.kanitlar,
      promptMetni: olusturTegPromptKanitMetni(kayitli.kanitDuzeyi, kayitli.kanitlar),
      kaynak: 'db',
    }
  }

  // 2) Ürün etiket içeriği + sağlık beyanı + günlük ihtiyaç bağlamından İngilizce PubMed terimlerini üret
  const terimler = await cevirTegAramaTerimleri({
    anaKimlik,
    rakipKimlik: gecerliRakipKimlik,
    altKategori: ana_urun.alt_kategori || '',
    beyanModu: beyan_modu,
    beyanMetni: temizBeyan,
    ihtiyacCumlesi: temizIhtiyac,
  })

  if (
    terimler.coreIngredientEn.length === 0 &&
    terimler.strainOrFormEn.length === 0
  ) {
    return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'terim_yok' }
  }

  const populasyonFiltresi = olusturTegPopulasyonFiltresi(profil.yasGrubu)
  const isTc = anaKimlik.urunSinifi === 'tibbi_cihaz'
  const tcYol = isTc ? cozumleTibbiCihazUygulamaYolu(ana_urun.farmasotik_form, ana_urun.alt_kategori) : null
  const tcAgirNot =
    'NOT ("intensive care"[Title] OR "critically ill"[Title] OR "sepsis"[Title] OR "cancer"[Title] OR "carcinoma"[Title] OR "chemotherapy"[Title] OR "dialysis"[Title] OR "cirrhosis"[Title])'
  const ortakFiltre = isTc
    ? `${tcAgirNot} ${tcYol?.pubmedFiltre || ''} ${populasyonFiltresi}`.replace(/\s+/g, ' ').trim()
    : `${TEG_AGIR_HASTALIK_NOT} ${TEG_ORAL_FORM_NOT} ${populasyonFiltresi}`.trim()

  const ihtiyacLowerSet = new Set(terimler.dailyNeedEn.map(t => t.toLowerCase()))
  const guvenliHaricTerimler = terimler.offTopicExcludesEn.filter(
    t => !ihtiyacLowerSet.has(String(t || '').toLowerCase())
  )
  const haricGrup = kurOrGrubu(guvenliHaricTerimler, 'Title', 6)
  const dinamikHaricNot = haricGrup ? ` NOT ${haricGrup}` : ''

  const reddedilenKarsilastirmaliPmidler = new Set()

  // 3) Kademe 1: Rakip TEG varsa ve kimyasal form/bileşen farkı varsa doğrudan karşılaştırmalı çalışma ara
  const anaKarsilastirmaGrubu = kurOrGrubu(
    [...terimler.strainOrFormEn, ...terimler.coreIngredientEn],
    'Title/Abstract',
    6
  )
  const rakipKarsilastirmaGrubu = gecerliRakipKimlik
    ? kurOrGrubu(terimler.comparatorEn, 'Title/Abstract', 4)
    : ''
  const karsilastirmaHedefGrubu = kurOrGrubu(
    [...terimler.dailyNeedEn, ...terimler.broadPhysiologyEn, 'bioavailability', 'absorption'],
    'Title/Abstract',
    8
  )

  if (gecerliRakipKimlik && anaKarsilastirmaGrubu && rakipKarsilastirmaGrubu && karsilastirmaHedefGrubu) {
    const karsilastirmaliSorgu = `${anaKarsilastirmaGrubu} AND ${rakipKarsilastirmaGrubu} AND ${karsilastirmaHedefGrubu} AND ${TEG_YAYIN_TIPI_FILTRESI} ${ortakFiltre}${dinamikHaricNot}`
    const adaylar1 = await pubmedAraVeGetir(karsilastirmaliSorgu, 12)
    if (adaylar1.length > 0) {
      const secilen1 = await suzTegBilimselKaniti({
        mod: 'karsilastirmali',
        urunAdi: ana_urun.urun_adi || anaKimlik.anaEtkenTr,
        anaKimlik,
        rakipKimlik: gecerliRakipKimlik,
        beyanMetni: temizBeyan,
        beyanModu: beyan_modu,
        ihtiyacCumlesi: temizIhtiyac,
        form: ana_urun.farmasotik_form || 'Oral takviye',
        yasGrubu: profil.yasGrubu,
        cinsiyet: profil.cinsiyet,
        adayMakaleler: adaylar1,
        maxSecim: 1,
      })

      if (secilen1.length > 0) {
        await veritabaninaKaydet({
          etkenMadde: `[TEG] ${ana_urun.urun_adi || anaKimlik.anaEtkenTr}`,
          rakipEtken: rakip_urun?.urun_adi || gecerliRakipKimlik.anaEtkenTr,
          endikasyon: endikasyonBirlesik,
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
          promptMetni: olusturTegPromptKanitMetni('karsilastirmali', secilen1),
          kaynak: 'pubmed',
        }
      }

      for (const aday of adaylar1) {
        if (aday?.pmid) reddedilenKarsilastirmaliPmidler.add(String(aday.pmid))
      }
    }

    const tekliKayitli = await veritabanindanOku(etkenNorm, '', endikasyonNorm, populasyonNorm)
    const mirasGuvenli =
      tekliKayitli &&
      (tekliKayitli.kanitlar || []).every(k => !reddedilenKarsilastirmaliPmidler.has(String(k?.pmid)))

    if (mirasGuvenli) {
      await veritabaninaKaydet({
        etkenMadde: `[TEG] ${ana_urun.urun_adi || anaKimlik.anaEtkenTr}`,
        rakipEtken: rakip_urun?.urun_adi || gecerliRakipKimlik.anaEtkenTr,
        endikasyon: endikasyonBirlesik,
        etkenNorm,
        rakipNorm,
        endikasyonNorm,
        populasyonNorm,
        populasyonEtiket,
        kanitDuzeyi: tekliKayitli.kanitDuzeyi,
        aramaSorgusu: 'teg_tekli_onbellekten_miras',
        kanitlar: tekliKayitli.kanitlar,
      })
      return {
        kanitDuzeyi: tekliKayitli.kanitDuzeyi,
        kanitlar: tekliKayitli.kanitlar,
        promptMetni: olusturTegPromptKanitMetni(tekliKayitli.kanitDuzeyi, tekliKayitli.kanitlar),
        kaynak: 'db',
      }
    }
  }

  // 4) Kademe 2: Ürünün kendi etiket suş/formu ve günlük ihtiyaç bağlamı için fizyolojik/fonksiyonel çalışma ara
  const { adaylar: adaylar2, aramaSorgusu: tekliSorgu } = await toplaTekliTegAdaylari({
    terimler,
    ortakFiltre,
    dinamikHaricNot,
    haricPmidSet: reddedilenKarsilastirmaliPmidler,
    hedefAdet: 16,
    retmax: 10,
  })

  const secilen2 = adaylar2.length > 0
    ? await suzTegBilimselKaniti({
        mod: 'urun_klinik',
        urunAdi: ana_urun.urun_adi || anaKimlik.anaEtkenTr,
        anaKimlik,
        rakipKimlik: gecerliRakipKimlik,
        beyanMetni: temizBeyan,
        beyanModu: beyan_modu,
        ihtiyacCumlesi: temizIhtiyac,
        form: ana_urun.farmasotik_form || 'Oral takviye',
        yasGrubu: profil.yasGrubu,
        cinsiyet: profil.cinsiyet,
        adayMakaleler: adaylar2,
        maxSecim: 1,
      })
    : []

  const sonDuzey = secilen2.length > 0 ? 'urun_klinik' : 'yok'

  if (!rakipNorm || reddedilenKarsilastirmaliPmidler.size === 0) {
    await veritabaninaKaydet({
      etkenMadde: `[TEG] ${ana_urun.urun_adi || anaKimlik.anaEtkenTr}`,
      rakipEtken: '',
      endikasyon: endikasyonBirlesik,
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
      etkenMadde: `[TEG] ${ana_urun.urun_adi || anaKimlik.anaEtkenTr}`,
      rakipEtken: rakip_urun?.urun_adi || gecerliRakipKimlik?.anaEtkenTr || '',
      endikasyon: endikasyonBirlesik,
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
    promptMetni: olusturTegPromptKanitMetni(sonDuzey, secilen2),
    kaynak: 'pubmed',
  }
}

export async function getTegPubmedKaniti(parametreler = {}) {
  const profil = cozumleTegProfil(parametreler.yas_grubu, parametreler.cinsiyet)
  const anahtar = [
    parametreler.ana_urun?.id || normAnahtar(parametreler.ana_urun?.urun_adi),
    parametreler.rakip_urun?.id || '',
    normAnahtar(parametreler.beyan_metni),
    normAnahtar(parametreler.ihtiyac_cumlesi),
    profil.populasyonNorm,
  ].join('|')

  if (!suruyor.has(anahtar)) {
    suruyor.set(
      anahtar,
      cozumleTegPubmedKaniti(parametreler)
        .catch(err => {
          console.error('TEG PubMed kanıt çözümleme hatası:', err.message)
          return { kanitDuzeyi: 'yok', kanitlar: [], promptMetni: 'bulunmuyor', kaynak: 'hata' }
        })
        .finally(() => suruyor.delete(anahtar))
    )
  }

  return suruyor.get(anahtar)
}

export async function getAlternatifTegPubmedKaniti({
  ana_urun,
  rakip_urun = null,
  beyan_metni = '',
  beyan_modu = 'resmi_beyan',
  ihtiyac_cumlesi = '',
  yas_grubu = '11+ yaş',
  cinsiyet = 'genel',
  haric_pmidler = [],
} = {}) {
  const temizBeyan = String(beyan_metni || '').trim()
  const temizIhtiyac = String(ihtiyac_cumlesi || '').trim()
  if (!ana_urun || !temizBeyan) {
    return { found: false, kanitDuzeyi: 'yok', kanit: null }
  }

  const profil = cozumleTegProfil(yas_grubu, cinsiyet)
  const anaKimlik = olusturTegBilesenKimligi(ana_urun, temizBeyan)
  const hamRakipKimlik = rakip_urun ? olusturTegBilesenKimligi(rakip_urun, '') : null
  const gecerliRakipKimlik =
    hamRakipKimlik && hamRakipKimlik.imzaNorm && hamRakipKimlik.imzaNorm !== anaKimlik.imzaNorm
      ? hamRakipKimlik
      : null

  if (!anaKimlik.anaEtkenTr) {
    return { found: false, kanitDuzeyi: 'yok', kanit: null }
  }

  const haricSet = new Set(
    (Array.isArray(haric_pmidler) ? haric_pmidler : [])
      .map(id => String(id || '').trim())
      .filter(Boolean)
  )

  const terimler = await cevirTegAramaTerimleri({
    anaKimlik,
    rakipKimlik: gecerliRakipKimlik,
    altKategori: ana_urun.alt_kategori || '',
    beyanModu: beyan_modu,
    beyanMetni: temizBeyan,
    ihtiyacCumlesi: temizIhtiyac,
  })

  const populasyonFiltresi = olusturTegPopulasyonFiltresi(profil.yasGrubu)
  const isTc = anaKimlik.urunSinifi === 'tibbi_cihaz'
  const tcYol = isTc ? cozumleTibbiCihazUygulamaYolu(ana_urun.farmasotik_form, ana_urun.alt_kategori) : null
  const tcAgirNot =
    'NOT ("intensive care"[Title] OR "critically ill"[Title] OR "sepsis"[Title] OR "cancer"[Title] OR "carcinoma"[Title] OR "chemotherapy"[Title] OR "dialysis"[Title] OR "cirrhosis"[Title])'
  const ortakFiltre = isTc
    ? `${tcAgirNot} ${tcYol?.pubmedFiltre || ''} ${populasyonFiltresi}`.replace(/\s+/g, ' ').trim()
    : `${TEG_AGIR_HASTALIK_NOT} ${TEG_ORAL_FORM_NOT} ${populasyonFiltresi}`.trim()

  const ihtiyacLowerSet = new Set(terimler.dailyNeedEn.map(t => t.toLowerCase()))
  const guvenliHaricTerimler = terimler.offTopicExcludesEn.filter(
    t => !ihtiyacLowerSet.has(String(t || '').toLowerCase())
  )
  const haricGrup = kurOrGrubu(guvenliHaricTerimler, 'Title', 6)
  const dinamikHaricNot = haricGrup ? ` NOT ${haricGrup}` : ''

  const reddedilenSet = new Set(haricSet)

  const anaKarsilastirmaGrubu = kurOrGrubu(
    [...terimler.strainOrFormEn, ...terimler.coreIngredientEn],
    'Title/Abstract',
    6
  )
  const rakipKarsilastirmaGrubu = gecerliRakipKimlik
    ? kurOrGrubu(terimler.comparatorEn, 'Title/Abstract', 4)
    : ''
  const karsilastirmaHedefGrubu = kurOrGrubu(
    [...terimler.dailyNeedEn, ...terimler.broadPhysiologyEn, 'bioavailability', 'absorption'],
    'Title/Abstract',
    8
  )

  if (gecerliRakipKimlik && anaKarsilastirmaGrubu && rakipKarsilastirmaGrubu && karsilastirmaHedefGrubu) {
    const karsilastirmaliSorgu = `${anaKarsilastirmaGrubu} AND ${rakipKarsilastirmaGrubu} AND ${karsilastirmaHedefGrubu} AND ${TEG_YAYIN_TIPI_FILTRESI} ${ortakFiltre}${dinamikHaricNot}`
    const hamAdaylar1 = await pubmedAraVeGetir(karsilastirmaliSorgu, 18)
    const adaylar1 = hamAdaylar1.filter(a => a?.pmid && !haricSet.has(String(a.pmid)))
    if (adaylar1.length > 0) {
      const secilen1 = await suzTegBilimselKaniti({
        mod: 'karsilastirmali',
        urunAdi: ana_urun.urun_adi || anaKimlik.anaEtkenTr,
        anaKimlik,
        rakipKimlik: gecerliRakipKimlik,
        beyanMetni: temizBeyan,
        beyanModu: beyan_modu,
        ihtiyacCumlesi: temizIhtiyac,
        form: ana_urun.farmasotik_form || 'Oral takviye',
        yasGrubu: profil.yasGrubu,
        cinsiyet: profil.cinsiyet,
        adayMakaleler: adaylar1,
        maxSecim: 1,
      })

      if (secilen1.length > 0) {
        return {
          found: true,
          kanitDuzeyi: 'karsilastirmali',
          kanit: secilen1[0],
        }
      }

      for (const aday of adaylar1) {
        if (aday?.pmid) reddedilenSet.add(String(aday.pmid))
      }
    }
  }

  const { adaylar: adaylar2 } = await toplaTekliTegAdaylari({
    terimler,
    ortakFiltre,
    dinamikHaricNot,
    haricPmidSet: reddedilenSet,
    hedefAdet: 18,
    retmax: 15,
  })

  if (adaylar2.length > 0) {
    const secilen2 = await suzTegBilimselKaniti({
      mod: 'urun_klinik',
      urunAdi: ana_urun.urun_adi || anaKimlik.anaEtkenTr,
      anaKimlik,
      rakipKimlik: gecerliRakipKimlik,
      beyanMetni: temizBeyan,
      beyanModu: beyan_modu,
      ihtiyacCumlesi: temizIhtiyac,
      form: ana_urun.farmasotik_form || 'Oral takviye',
      yasGrubu: profil.yasGrubu,
      cinsiyet: profil.cinsiyet,
      adayMakaleler: adaylar2,
      maxSecim: 1,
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
