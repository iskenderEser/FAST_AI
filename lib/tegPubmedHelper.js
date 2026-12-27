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
    promptProfilMetni = '4–10 yaş çocuk grubu (ebeveyn aracılığıyla danışmanlık)'
  } else if (temizYas === '18+ yaş') {
    promptProfilMetni = '18+ yaş erişkin bireyler'
  } else {
    promptProfilMetni = '11+ yaş erişkin ve genç bireyler'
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
