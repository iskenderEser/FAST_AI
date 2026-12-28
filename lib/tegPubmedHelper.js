import { tegBilesenNorm } from '@/lib/tegIcerikClient'

export const TEG_YAS_SECENEKLERI = [
  { id: '4-10 yaş', label: '4–10 yaş' },
  { id: '11+ yaş', label: '11+ yaş' },
  { id: '18+ yaş', label: '18+ yaş' },
]

export const TEG_CINSIYET_SECENEKLERI = [
  { id: 'genel', label: 'Fark etmez' },
  { id: 'kadin', label: 'Kadın' },
  { id: 'erkek', label: 'Erkek' },
]

const NORM_TO_PUBMED_TR = {
  'vitamin-a': 'retinol',
  'vitamin-b1': 'tiamin',
  'vitamin-b2': 'riboflavin',
  'vitamin-b3': 'niasin',
  'vitamin-b5': 'pantotenik asit',
  'vitamin-b6': 'piridoksin',
  'vitamin-b12': 'vitamin b12',
  'folat': 'folik asit',
  'biotin': 'biotin',
  'vitamin-c': 'askorbik asit',
  'vitamin-d': 'kolekalsiferol',
  'vitamin-e': 'tokoferol',
  'vitamin-k': 'vitamin k2',
  'kalsiyum': 'kalsiyum',
  'magnezyum': 'magnezyum',
  'demir': 'demir',
  'cinko': 'çinko',
  'bakir': 'bakır',
  'iyot': 'iyot',
  'selenyum': 'selenyum',
  'mangan': 'manganez',
  'krom': 'krom',
  'molibden': 'molibden',
  'epa': 'eikosapentaenoik asit',
  'dha': 'dokosaheksaenoik asit',
  'epa-dha': 'omega 3 yağ asitleri',
  'koenzim-q10': 'koenzim q10',
  'kolin': 'kolin',
  'sitikolin': 'sitikolin',
  'kreatin': 'kreatin',
  'kolajen': 'hidrolize kolajen',
  'probiyotik': 'probiyotik',
  'melatonin': 'melatonin',
  'kafein': 'kafein',
  'lutein': 'lutein',
}

const BEYAN_BASLIK_ESLESMELERI = [
  { re: /\bmagnezyum\b/i, norm: 'magnezyum' },
  { re: /\bc\s*vitamini\b/i, norm: 'vitamin-c' },
  { re: /\bd\s*vitamini\b/i, norm: 'vitamin-d' },
  { re: /\ba\s*vitamini\b/i, norm: 'vitamin-a' },
  { re: /\be\s*vitamini\b/i, norm: 'vitamin-e' },
  { re: /\bk\s*vitamini\b/i, norm: 'vitamin-k' },
  { re: /\bb12\s*vitamini\b/i, norm: 'vitamin-b12' },
  { re: /\bb6\s*vitamini\b/i, norm: 'vitamin-b6' },
  { re: /\btiamin|b1\s*vitamini\b/i, norm: 'vitamin-b1' },
  { re: /\briboflavin|b2\s*vitamini\b/i, norm: 'vitamin-b2' },
  { re: /\bniasin|b3\s*vitamini\b/i, norm: 'vitamin-b3' },
  { re: /\bpantotenik|b5\s*vitamini\b/i, norm: 'vitamin-b5' },
  { re: /\bfolat|folik\s*asit\b/i, norm: 'folat' },
  { re: /\bbiotin\b/i, norm: 'biotin' },
  { re: /\bkalsiyum\b/i, norm: 'kalsiyum' },
  { re: /\bdemir\b/i, norm: 'demir' },
  { re: /\bçinko|cinko\b/i, norm: 'cinko' },
  { re: /\bselenyum\b/i, norm: 'selenyum' },
  { re: /\biyot\b/i, norm: 'iyot' },
  { re: /\bbakır|bakir\b/i, norm: 'bakir' },
  { re: /\bmanganez|mangan\b/i, norm: 'mangan' },
  { re: /\bkrom\b/i, norm: 'krom' },
  { re: /\bmolibden\b/i, norm: 'molibden' },
  { re: /\bepa\s+ve\s+dha\b/i, norm: 'epa-dha' },
  { re: /\bdha\b/i, norm: 'dha' },
  { re: /\bkolin\b/i, norm: 'kolin' },
  { re: /\bkreatin\b/i, norm: 'kreatin' },
  { re: /\bmikroorganizma|probiyotik\b/i, norm: 'probiyotik' },
]

export function normalizeTegCinsiyet(cinsiyet = 'genel') {
  const c = String(cinsiyet || 'genel').trim().toLowerCase()
  if (c === 'kadin' || c === 'kadın') return 'kadin'
  if (c === 'erkek') return 'erkek'
  return 'genel'
}

export function normalizeTegYasGrubu(yasGrubu = '11+ yaş') {
  const y = String(yasGrubu || '11+ yaş').trim()
  if (y === '4-10 yaş' || y === '4–10 yaş') return '4-10 yaş'
  if (y === '18+ yaş') return '18+ yaş'
  return '11+ yaş'
}

export function cozumleTegProfil(yasGrubu = '11+ yaş', cinsiyet = 'genel') {
  const temizYas = normalizeTegYasGrubu(yasGrubu)
  const temizCinsiyet = normalizeTegCinsiyet(cinsiyet)

  const yasEtiket = temizYas === '4-10 yaş' ? '4–10 yaş' : temizYas
  const cinsiyetEtiket =
    temizCinsiyet === 'kadin'
      ? 'Kadın'
      : (temizCinsiyet === 'erkek' ? 'Erkek' : '')

  const etiket = [yasEtiket, cinsiyetEtiket].filter(Boolean).join(' · ')
  const pubmedYas = temizYas === '4-10 yaş' ? 'cocuk' : 'eriskin'
  const pubmedProfili = {
    yas_grubu: pubmedYas,
    cinsiyet: temizCinsiyet,
    ozel_durum: 'yok',
  }
  const populasyonNorm = temizCinsiyet === 'genel'
    ? pubmedYas
    : `${pubmedYas}_${temizCinsiyet}`

  let promptProfilMetni = ''
  if (temizYas === '4-10 yaş') {
    promptProfilMetni = '4–10 yaş çocuk danışanlarınız (ebeveyn aracılığıyla)'
  } else if (temizYas === '18+ yaş') {
    promptProfilMetni = 'erişkin danışanlarınız'
  } else {
    promptProfilMetni = 'danışanlarınız'
  }

  if (temizCinsiyet === 'kadin') {
    promptProfilMetni += ' · Cinsiyet: Kadın'
  } else if (temizCinsiyet === 'erkek') {
    promptProfilMetni += ' · Cinsiyet: Erkek'
  }

  return {
    yasGrubu: temizYas,
    cinsiyet: temizCinsiyet,
    etiket,
    pubmedProfili,
    populasyonNorm,
    promptProfilMetni,
  }
}

export function beyandanBilesenNormBul(beyanMetni = '') {
  const metin = String(beyanMetni || '').trim()
  if (!metin) return ''
  for (const kural of BEYAN_BASLIK_ESLESMELERI) {
    if (kural.re.test(metin)) return kural.norm
  }
  return ''
}

function temizleBilesenAdi(ad = '') {
  return String(ad || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|g|ml|iu|%|cfu|kob)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * PubMed araması için TEG ürününün birincil etken bileşenini çıkarır.
 * Çok bileşenli ürünlerde tüm vitaminleri birbirine AND'lemek yerine seçili sağlık beyanının
 * ait olduğu ana bileşeni (veya beyansız ürünlerde lider aktif bileşeni) döndürür.
 */
export function ayiklaTegPubmedEtkeni(urun = null, seciliBeyan = '') {
  if (!urun) return ''
  const bilesenler = Array.isArray(urun.bilesenler) ? urun.bilesenler : []

  const hedefNorm = beyandanBilesenNormBul(seciliBeyan)
  if (hedefNorm) {
    const eslesen = bilesenler.find(b => (b.bilesen_norm || tegBilesenNorm(b.ad, b.kimyasal_form)) === hedefNorm)
    if (eslesen || NORM_TO_PUBMED_TR[hedefNorm]) {
      return NORM_TO_PUBMED_TR[hedefNorm] || temizleBilesenAdi(eslesen?.ad || '')
    }
  }

  if (bilesenler.length > 0) {
    const ilk = bilesenler[0]
    const ilkNorm = ilk.bilesen_norm || tegBilesenNorm(ilk.ad, ilk.kimyasal_form)
    if (ilkNorm && NORM_TO_PUBMED_TR[ilkNorm]) {
      return NORM_TO_PUBMED_TR[ilkNorm]
    }
    return temizleBilesenAdi(ilk.ad)
  }

  return ''
}

/**
 * Seçili TEG sağlık beyanını veya formülasyon odağını PubMed klinik arama başlığına çevirir.
 */
export function cozumleTegPubmedHedefi({ beyanMetni = '', beyanModu = 'resmi_beyan', altKategori = '' } = {}) {
  const temiz = String(beyanMetni || '').trim()
  if (beyanModu === 'formulasyon_odagi') {
    const kat = String(altKategori || '').toLocaleLowerCase('tr-TR')
    if (kat.includes('kolajen') || /kolajen/i.test(temiz)) return 'cilt elastikiyeti ve eklem fonksiyon desteği'
    if (kat.includes('eklem') || /glukozamin|kondroitin|msm|boswellia/i.test(temiz)) return 'eklem fonksiyonu ve hareketlilik desteği'
    if (/koenzim|q10|ubikinol/i.test(temiz)) return 'hücresel enerji metabolizması ve yorgunluk desteği'
    if (/propolis|mürver|sambuc|ekinezya/i.test(temiz)) return 'bağışıklık sistemi ve üst solunum yolu desteği'
    if (/kurkumin|zerdeçal/i.test(temiz)) return 'eklem konforu ve antioksidan biyoyararlanım desteği'
    if (/ginkgo|sitikolin/i.test(temiz)) return 'bilişsel fonksiyon ve hafıza desteği'
    return temiz.replace(/^Sağlık beyansız\s+/i, '').trim() || altKategori || 'beslenme takviyesi biyoyararlanımı'
  }
  return temiz
}

/**
 * Katalog / barkod adındaki mevzuat ve ambalaj kuyruklarını ("Takviye Edici Gıda", "20 Toz Saşe", "120 Tablet", "284 gr" vb.)
 * ayıklayarak yüz yüze tanıtım konuşmasında kullanılan doğal ticari adı döndürür.
 */
export function sadelestirTegKonusmaUrunAdi(hamAd = '') {
  const orijinal = String(hamAd || '').replace(/\s+/g, ' ').trim()
  if (!orijinal) return ''

  let ad = orijinal
    // Tire sonrası slogan veya açıklama eklerini kes ("- Bağışıklık Güçlendirici Gıda Takviyesi" vb.)
    .replace(/\s+[-–—]\s+.*$/, '')
    // "... İçeren Takviye Edici Gıda ..." ve "Takviye Edici Gıda / Gıda Takviyesi" kalıplarını temizle
    .replace(/\s+(?:içeren|iceren)\s+takviye\s+edici\s+g[ıi]da\b.*$/i, '')
    .replace(/\s+takviye\s+edici\s+g[ıi]da\b/gi, '')
    .replace(/\s+g[ıi]da\s+takviyesi\b/gi, '')
    // Tat / aroma / şekersiz gibi etiket kuyruklarını temizle
    .replace(/\s+\b(?:nötr\s+tat|notr\s+tat|doğal\s+aromalı|portakal\s+aromalı|limon\s+aromalı|çilek\s+aromalı|böğürtlen\s+aromalı|şekersiz)\b/gi, '')
    .trim()

  // Sondaki adet/gramaj/hacim + farmasötik form kalıplarını ardışık soy ("20 Toz Saşe", "120 Çentikli Tablet", "284 gr", "20 ml", "30TB", "45 KAP", "10LI PASTIL", "1ENJ")
  const kuyrukKaliplari = [
    /\s+\d+(?:[.,]\d+)?\s*(?:x\s*\d+\s*)?(?:toz\s+|efervesan\s+|çentikli\s+|centikli\s+|çiğneme\s+|cigneme\s+|bitkisel\s+|yumuşak\s+|yumusak\s+|enterik\s+|dilaltı\s+|dilalti\s+|uzatılmış\s+salımlı\s+)?(?:l[ıiuü]\s+)?(?:saşe|sase|kapsül|kapsul|kap|tablet|tb|cig\s*tb|pastil|pas|yumuşak\s*kapsül|softgel|damla|damlasi|damlası|sprey|spreyi|spr|puf|şurup|surup|srp|flakon|flk|ampul|enj|enjektör|ölçek|olcek|stick|paket|adet|gr|g|mg|mcg|ml|cc|lt|l)\b\.?$/i,
    /\s+\b(?:oral\s+|oftalmik\s+)?(?:toz\s+saşe|toz\s+sase|efervesan\s+tablet|çiğneme\s+tableti|cigneme\s+tableti|bitkisel\s+kapsül|bitkisel\s+kapsul|yumuşak\s+kapsül|softgel|göz\s+damlası|goz\s+damlasi|burun\s+spreyi|burun\s+spr|öksürük\s+şurubu|oksuruk\s+surubu|oftalmik\s+solüsyon|oftalmik\s+solusyon|oftalmik\s+sol|şurup|surup|solüsyon|solusyon|damla|sprey)\b$/i,
  ]

  let degisti = true
  while (degisti) {
    degisti = false
    for (const re of kuyrukKaliplari) {
      const yeni = ad.replace(re, '').trim()
      if (yeni && yeni.length >= 3 && yeni !== ad) {
        ad = yeni
        degisti = true
      }
    }
  }

  ad = ad
    .replace(/\s+\b(?:d3k2|d3|b12|c)\s+vitamin$/i, m => m.replace(/\s+vitamin$/i, ''))
    .replace(/[,;:/\-–—]+$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  return ad.length >= 2 ? ad : orijinal
}

const DOZ_BIRIM_HARITASI = [
  { re: /^saşe|^sase/i, temiz: 'saşe' },
  { re: /^kapsül|^kapsul/i, temiz: 'kapsül' },
  { re: /^yumuşak\s+kapsül|^yumusak\s+kapsul|^softgel/i, temiz: 'yumuşak kapsül' },
  { re: /^efervesan\s+tablet/i, temiz: 'efervesan tablet' },
  { re: /^çiğneme\s+tableti?|^cigneme\s+tableti?/i, temiz: 'çiğneme tableti' },
  { re: /^tablet/i, temiz: 'tablet' },
  { re: /^damla/i, temiz: 'damla' },
  { re: /^puf|^sprey/i, temiz: 'puf' },
  { re: /^ölçek|^olcek/i, temiz: 'ölçek' },
  { re: /^kaşık|^kasik|^tatlı\s+kaşığı|^çay\s+kaşığı/i, temiz: null },
  { re: /^flakon|^ampul/i, temiz: 'flakon' },
  { re: /^pastil/i, temiz: 'pastil' },
  { re: /^stick/i, temiz: 'saşe' },
  { re: /^porsiyon/i, temiz: 'porsiyon' },
  { re: /^ml\b/i, temiz: 'ml' },
]

function normBirimAd(hamBirim = '') {
  const b = String(hamBirim || '').trim()
  for (const k of DOZ_BIRIM_HARITASI) {
    if (k.re.test(b)) {
      if (k.temiz) return k.temiz
      return b
        .replace(/(?:ğı|ği)nın$|nın$|nin$/i, 'ğı')
        .toLocaleLowerCase('tr-TR')
    }
  }
  return b.toLocaleLowerCase('tr-TR')
}

/**
 * Etiketteki uzun kullanım/hazırlama tarifinden ("sabah veya akşam yemekle birlikte suya, süte veya yoğurda karıştırarak...")
 * yalnızca Recommendation sorusunda söylenecek net rutin günlük dozu ("günde 1 saşe", "günde 1-2 tablet") çıkarır.
 */
export function sadelestirTegKonusmaDozu(hamDoz = '', yasGrubu = '11+ yaş') {
  const tam = String(hamDoz || '').replace(/\s+/g, ' ').trim()
  if (!tam) return 'günde 1 porsiyon'

  // Çoklu yaş grubu cümlesi varsa seçili yaş grubuna ait bölümü öne al
  let hedefMetin = tam
  const parcalar = tam.split(/[.;]|(?:\s*,\s*(?=(?:4\s*[-–]\s*10|11\s*yaş|18\s*yaş|çocuk|yetişkin|erişkin)))/i).filter(Boolean)
  if (parcalar.length > 1) {
    if (yasGrubu === '4-10 yaş') {
      const cocukParca = parcalar.find(p => /4\s*[-–]\s*10|çocuk|cocuk/i.test(p))
      if (cocukParca) hedefMetin = cocukParca
    } else {
      const yetiskinParca = parcalar.find(p => /11\s*yaş|18\s*yaş|yetişkin|yetiskin|erişkin|eriskin/i.test(p))
      if (yetiskinParca) hedefMetin = yetiskinParca
    }
  }

  const birimKalip =
    '(?:yumuşak\\s+kapsül[a-zçğıöşü]*|efervesan\\s+tablet[a-zçğıöşü]*|çiğneme\\s+tablet[a-zçğıöşü]*|tatlı\\s+kaşığ[a-zçğıöşü]*|çay\\s+kaşığ[a-zçğıöşü]*|saşe[a-zçğıöşü]*|sase[a-zçğıöşü]*|kapsül[a-zçğıöşü]*|kapsul[a-zçğıöşü]*|softgel[a-zçğıöşü]*|tablet[a-zçğıöşü]*|damla[a-zçğıöşü]*|puf[a-zçğıöşü]*|sprey[a-zçğıöşü]*|ölçek[a-zçğıöşü]*|olcek[a-zçğıöşü]*|flakon[a-zçğıöşü]*|pastil[a-zçğıöşü]*|stick[a-zçğıöşü]*|porsiyon[a-zçğıöşü]*|ml\\b)'

  // Tıbbi cihaz çoklu sıklık kalıbı: "günde 3 ila 6 defa bir pastil", "günde 2-3 kez 1-2 puf", "günde 3 kez 1 damla"
  const siklikEslesme = hedefMetin.match(
    new RegExp(
      `\\bgünde\\s+(\\d+(?:\\s*(?:[-–]|veya|ya\\s+da|ila)\\s*\\d+)?)\\s*(?:kez|defa|kere)\\s+(?:her\\s+(?:göze|burun\\s+deliğine)\\s+)?(bir|\\d+(?:\\s*[-–]\\s*\\d+)?)\\s+(${birimKalip})`,
      'i'
    )
  )
  if (siklikEslesme) {
    const siklik = siklikEslesme[1].replace(/\s+ila\s+/i, '-').replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr-TR')
    const adet = /^bir$/i.test(siklikEslesme[2]) ? '1' : siklikEslesme[2].replace(/\s+/g, '')
    const birim = normBirimAd(siklikEslesme[3])
    return `günde ${siklik} kez ${adet} ${birim}`
  }

  if (/\btek\s+(?:doz\s+)?enjeksiyon\b/i.test(hedefMetin)) {
    return 'tek doz eklem içi uygulama'
  }

  const gundeEslesme = hedefMetin.match(
    new RegExp(
      `\\bgünde\\s+(\\d+(?:\\s*(?:[-–]|veya|ya\\s+da|ila)\\s*\\d+)?(?:\\s*kez\\s+\\d+)?)\\s+(${birimKalip})`,
      'i'
    )
  )

  if (gundeEslesme) {
    const miktar = gundeEslesme[1].replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr-TR')
    const birim = normBirimAd(gundeEslesme[2])
    return `günde ${miktar} ${birim}`
  }

  // "Sabah 1, akşam 1 kapsül" veya sadece "1 saşe" gibi kalıplar
  const yalinEslesme = hedefMetin.match(
    new RegExp(`\\b(\\d+(?:\\s*(?:[-–]|veya|ya\\s+da)\\s*\\d+)?)\\s+(${birimKalip})`, 'i')
  )
  if (yalinEslesme) {
    const miktar = yalinEslesme[1].replace(/\s+/g, ' ').trim().toLocaleLowerCase('tr-TR')
    const birim = normBirimAd(yalinEslesme[2])
    return `günde ${miktar} ${birim}`
  }

  return 'günde 1 porsiyon'
}
