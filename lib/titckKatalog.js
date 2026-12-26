import zlib from 'zlib'
import { TR_TO_EN_DICT } from './openFdaClient.js'

const TITCK_RUHSATLI_MODUL_URL = 'https://www.titck.gov.tr/dinamikmodul/85'
const TITCK_ZAMAN_ASIMI_MS = 45 * 1000

const EK_FARMASOTIK_FORMLAR = [
  { kod: 'EFFTAB', ad_tr: 'Efervesan Tablet', ad_en: 'Effervescent Tablet', grup: 'Tabletler ve Kapsüller', sira: 19 },
  { kod: 'SACHET', ad_tr: 'Oral Saşe / Toz', ad_en: 'Oral Powder / Sachet', grup: 'Diğer Katı Formlar', sira: 31 },
  { kod: 'INJSOL', ad_tr: 'Enjeksiyonluk Çözelti', ad_en: 'Solution for Injection', grup: 'Sıvı Formlar', sira: 65 },
  { kod: 'INFSOL', ad_tr: 'İnfüzyonluk Çözelti', ad_en: 'Solution for Infusion', grup: 'Sıvı Formlar', sira: 66 },
  { kod: 'ORSPRY', ad_tr: 'Oral / Ağız Spreyi', ad_en: 'Oromucosal / Throat Spray', grup: 'Gaz, İnhalasyon, Köpük ve Spreyler', sira: 132 },
]

// İngilizce -> Türkçe etken madde geri dönüşüm sözlüğü (TİTCK Excel'de İngilizce yazılmış satırlar için)
const EN_TO_TR_MAP = new Map()
for (const [tr, en] of Object.entries(TR_TO_EN_DICT)) {
  const key = String(en || '').trim().toLowerCase()
  if (key && !EN_TO_TR_MAP.has(key)) {
    EN_TO_TR_MAP.set(key, tr)
  }
}
const OZEL_ETKEN_SOZLUGU = new Map([
  ['clavulanate', 'klavulanik asit'],
  ['clavulanic acid', 'klavulanik asit'],
  ['potassium clavulanate', 'klavulanik asit'],
  ['potasyum klavulanat', 'klavulanik asit'],
  ['klavulanat', 'klavulanik asit'],
  ['klavülanik asit', 'klavulanik asit'],
  ['klavülanat', 'klavulanik asit'],
  ['dexketoprofen', 'deksketoprofen'],
  ['desketoprofen', 'deksketoprofen'],
  ['diclofenac', 'diklofenak'],
  ['diclofenak', 'diklofenak'],
  ['dekzametazon', 'deksametazon'],
  ['dexamethasone', 'deksametazon'],
  ['acetaminophen', 'parasetamol'],
  ['paracetamol', 'parasetamol'],
  ['acetylsalicylic acid', 'asetilsalisilik asit'],
  ['tiyokolşikosid', 'tiyokolşikosid'],
  ['thiocolchicoside', 'tiyokolşikosid'],
  ['chlorhexidine', 'klorheksidin'],
  ['chlorpheniramine', 'klorfeniramin'],
  ['pseudoephedrine', 'psödoefedrin'],
])

const TUZ_SOZCUKLERI = new Set([
  'trihidrat', 'trihydrate',
  'dihidrat', 'dihydrate',
  'monohidrat', 'monohydrate',
  'hemihidrat', 'hemihydrate',
  'hidrat', 'hydrate',
  'anhidrus', 'anhidrit', 'anhydrous',
  'hidroklorür', 'hidroklorur', 'hydrochloride', 'hcl', 'hci',
  'hidrobromür', 'hidrobromur', 'hydrobromide', 'hbr',
  'trometamol', 'trometamin', 'tromethamine',
  'besilat', 'besylate', 'bezilat',
  'mesilat', 'mesylate', 'mezilat',
  'tosilat', 'tosylate',
  'maleat', 'maleate',
  'fumarat', 'fumarate',
  'süksinat', 'suksinat', 'succinate',
  'tartrat', 'tartrate', 'bitartrat',
  'sitrat', 'citrate',
  'fosfat', 'phosphate',
  'asetat', 'acetate',
  'valerat', 'valerate',
  'propiyonat', 'propionat', 'propionate',
  'dipropiyonat', 'dipropionat', 'dipropionate',
  'bütirat', 'butirat', 'butyrate',
  'glukonat', 'gluconate',
  'diglukonat', 'digluconate',
  'laktat', 'lactate',
  'oksalat', 'oxalate',
  'pamoat', 'pamoate',
  'embonat',
  'dietilamonyum', 'dietilamin', 'diethylamine',
  'aksetil', 'axetil',
  'medoksomil', 'medoxomil',
  'sileksetil', 'cilexetil',
  'proksetil', 'proxetil',
  'pivoksil',
  'eteksilat',
  'salisilat',
])

const MINERAL_BASLANGIC = new Set([
  'sodyum', 'sodium',
  'potasyum', 'potassium',
  'kalsiyum', 'calcium',
  'magnezyum', 'magnesium',
  'demir', 'ferro', 'ferrik', 'iron',
  'çinko', 'cinko', 'zinc',
  'lityum', 'lithium',
  'alüminyum', 'aluminyum', 'aluminium', 'aluminum',
  'bizmut', 'bismuth',
  'baryum', 'barium',
  'gümüş', 'gumus', 'silver',
])

const METAL_TUZLARI = new Set(['sodyum', 'sodium', 'potasyum', 'potassium', 'kalsiyum', 'calcium', 'magnezyum', 'magnesium'])

export function asciiKatla(metin = '') {
  return String(metin || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/\s+/g, ' ')
    .trim()
}

export function firmaNormAnahtari(rawFirma = '') {
  let s = asciiKatla(rawFirma)
    .replace(/[.,;:'"()/-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  s = s
    .replace(/\banonim\s+sirketi\b/g, 'as')
    .replace(/\blimited\s+sirketi\b/g, 'ltd sti')
    .replace(/\bsanayi\b/g, 'san')
    .replace(/\bsanayii\b/g, 'san')
    .replace(/\bticaret\b/g, 'tic')
    .replace(/\bilaclari\b/g, 'ilac')
    .replace(/\ba\s+s\b/g, 'as')
    .replace(/\bltd\s+sti\b/g, 'ltdsti')
    .replace(/\bve\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  return s
}

const FIRMA_KORUNAN_KISALTMALAR = new Set([
  'A.Ş.', 'LTD.', 'ŞTİ.', 'SAN.', 'TİC.', 'PFE', 'GSK', 'MSD', 'BMS', 'CSL', 'UCB', 'GE', 'TR', 'İLAÇ',
])

export function bicimleFirmaAdi(rawFirma = '') {
  const temiz = String(rawFirma || '').replace(/\s+/g, ' ').trim()
  if (!temiz) return ''

  return temiz
    .split(' ')
    .map((kelime) => {
      const ust = kelime.toLocaleUpperCase('tr-TR')
      if (ust === 'A.Ş.' || ust === 'A.S.') return 'A.Ş.'
      if (ust === 'ŞTİ.' || ust === 'STI.') return 'Şti.'
      if (ust === 'LTD.') return 'Ltd.'
      if (ust === 'SAN.') return 'San.'
      if (ust === 'TİC.' || ust === 'TIC.') return 'Tic.'
      if (ust === 'VE') return 've'
      if (FIRMA_KORUNAN_KISALTMALAR.has(ust) && ust !== 'İLAÇ') return ust

      const turkceHarfVar = /[İŞĞÜÖÇışğüöç]/.test(kelime)
      const kucuk = turkceHarfVar ? kelime.toLocaleLowerCase('tr-TR') : kelime.toLowerCase()
      return kucuk.charAt(0).toLocaleUpperCase('tr-TR') + kucuk.slice(1)
    })
    .join(' ')
}

const FIRMA_KODU_ATLA = new Set([
  'ilac', 'ilaclari', 'saglik', 'urunleri', 'urun', 'medikal', 'kimya', 'gida', 'tarim',
  'san', 'sanayi', 'sanayii', 'tic', 'ticaret', 've', 'as', 'anonim', 'sirketi',
  'ltd', 'sti', 'limited', 'ithalat', 'ihracat', 'pazarlama', 'dagitim', 'ecza', 'deposu',
  'turkiye', 'turkey', 'turk', 'holding', 'grup', 'group', 'pharma', 'pharmaceuticals',
])

export function uretTemelFirmaKodu(rawFirma = '') {
  const kelimeler = asciiKatla(rawFirma)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)

  const anlamli = kelimeler.filter(k => !FIRMA_KODU_ATLA.has(k) && k.length >= 2)
  const secilen = anlamli.length > 0 ? anlamli.slice(0, 2) : kelimeler.slice(0, 2)
  const taban = secilen.join('').slice(0, 18)
  return taban || 'firma'
}

export function cozumleTitckFormu(rawUrunAdi = '') {
  const f = asciiKatla(rawUrunAdi)

  if (/\bgoz\b|\boftalmik\b|\bokuler\b|\bintraokuler\b|\bintraocular\b/.test(f)) {
    if (/merhem|pomad/.test(f)) return 'Göz Merhemi'
    if (/jel/.test(f)) return 'Göz Jeli'
    if (/suspansiyon/.test(f)) return 'Göz Süspansiyonu'
    if (/yikama|irrigasyon|intraokuler|intraocular/.test(f)) return 'Göz Yıkama Çözeltisi'
    return 'Göz Damlası'
  }
  if (/\bkulak\b|\botik\b/.test(f)) {
    if (/merhem|pomad/.test(f)) return 'Kulak Merhemi'
    if (/jel/.test(f)) return 'Kulak Jeli'
    if (/suspansiyon/.test(f)) return 'Kulak Süspansiyonu'
    return 'Kulak Damlası'
  }
  if (/\bburun\b|\bnazal\b|\bintranazal\b/.test(f)) {
    if (/sprey/.test(f)) return 'Nazal (Burun) Spreyi'
    if (/merhem|pomad/.test(f)) return 'Nazal Merhem'
    if (/jel/.test(f)) return 'Nazal Jel'
    if (/krem/.test(f)) return 'Nazal Krem'
    return 'Burun Damlası'
  }

  if (/\bvajinal\b|\bovul\b/.test(f)) {
    if (/tablet/.test(f)) return 'Vajinal Tablet'
    if (/krem/.test(f)) return 'Vajinal Krem'
    if (/jel/.test(f)) return 'Vajinal Jel'
    if (/kopuk/.test(f)) return 'Vajinal Köpük'
    return 'Vajinal Supozituvar / Ovül'
  }
  if (/\brektal\b|\blavman\b|\benema\b|\bsup+ozitu|\bfitil\b/.test(f)) {
    if (/lavman|enema/.test(f)) return 'Rektal Lavman / Enema'
    if (/krem/.test(f)) return 'Rektal Krem'
    if (/merhem|pomad/.test(f)) return 'Rektal Merhem'
    if (/kopuk/.test(f)) return 'Rektal Köpük'
    if (/suspansiyon/.test(f)) return 'Rektal Süspansiyon'
    if (/cozelti/.test(f)) return 'Rektal Çözelti'
    return 'Supozituvar / Fitil'
  }

  if (/inhalasyon|inhaler|nebul|aerosol|turbuhaler|diskus|handihaler|ellipta|breezhaler|respimat/.test(f)) {
    if (/gaz/.test(f)) return 'İnhalasyon Gazı'
    if (/kapsul|toz|diskus|turbuhaler|ellipta|handihaler|breezhaler/.test(f)) return 'İnhalasyon Tozu'
    if (/nebul|cozelti|ampul|flakon/.test(f) && !/sprey|aerosol/.test(f)) return 'İnhalasyon / Nebülizasyon Çözeltisi'
    return 'Ölçülü Doz İnhaler (MDI)'
  }

  if (/gargara|agiz calkalama/.test(f)) return 'Gargara / Ağız Çalkalama Çözeltisi'
  if (/pastil|trose/.test(f)) return 'Pastil / Oral Troşe'
  if (/(oral|agiz|bogaz|oromukozal)\s+sprey|sprey.*(oral|agiz|bogaz)/.test(f)) return 'Oral / Ağız Spreyi'

  if (/periton|diyaliz|biofin torba/.test(f)) return 'İntraperitoneal Çözelti'
  if (/infuzyon|perfuzyon|setli|setsiz/.test(f)) return 'İnfüzyonluk Çözelti'
  if (/enjeksiyon|enjektabl|\bi\.?v\.?\b|\bi\.?m\.?\b|\bs\.?c\.?\b|subkutan|intramuskuler|intravenoz|ampul|flakon|hazir (enjektor|kalem|siringa)|prefilled/.test(f)) {
    if (!/oral|tablet|kapsul|surup|sirop|damla/.test(f)) return 'Enjeksiyonluk Çözelti'
  }

  if (/transdermal/.test(f)) return 'Transdermal Flaster / Bant'
  if (/flaster|yaki|bant/.test(f)) return 'Flaster / Bant'
  if (/sampuan/.test(f)) return 'Medikal Şampuan'
  if (/sabun/.test(f)) return 'İlaçlı Sıvı Sabun'
  if (/dis macunu/.test(f)) return 'Medikal Diş Macunu'
  if (/krem/.test(f)) return 'Topikal Krem'
  if (/merhem|pomad/.test(f)) return 'Merhem / Pomad'
  if (/losyon|emulsiyon/.test(f)) return 'Topikal Losyon'
  if (/(topikal|dermal|kutan)\s+sprey|sprey.*(topikal|dermal|kutan)/.test(f)) return 'Dermal / Topikal Sprey'
  if (/\bjel\b/.test(f) && !/oral|sase|yumusak kapsul/.test(f)) return 'Topikal Jel'
  if (/kopuk/.test(f)) return 'Köpük'
  if (/pudra|topikal toz/.test(f)) return 'Topikal Toz / Pudra'

  if (/tablet|kaplet|draje|komprime/.test(f)) {
    if (/dilalti|sublingual/.test(f)) return 'Dilaltı (Sublingual) Tablet'
    if (/bukkal/.test(f)) return 'Bukkal Tablet'
    if (/cigneme/.test(f)) return 'Çiğneme Tableti'
    if (/agizda dagilan|orodispers/.test(f)) return 'Ağızda Dağılan Tablet'
    if (/efervesan|suda cozunur/.test(f)) return 'Efervesan Tablet'
    if (/uzatilmis salim|kontrollu salim|modifiye salim|surekli salim|\bsr\b|\bxr\b|\bcr\b|\bmr\b|\bretard\b/.test(f)) {
      return 'Uzatılmış Salımlı Tablet'
    }
    if (/enterik/.test(f)) return 'Enterik Kaplı Tablet'
    return 'Oral Tablet'
  }
  if (/kapsul/.test(f)) {
    if (/uzatilmis salim|kontrollu salim|modifiye salim|\bsr\b|\bxr\b|\bmr\b|\bretard\b/.test(f)) {
      return 'Uzatılmış Salımlı Kapsül'
    }
    if (/enterik|mikropellet/.test(f)) return 'Enterik Kaplı Kapsül'
    return 'Oral Kapsül'
  }

  if (/suspansiyon/.test(f)) {
    if (/uzatilmis salim/.test(f)) return 'Uzatılmış Salımlı Oral Süspansiyon'
    return 'Oral Süspansiyon'
  }
  if (/surup|sirop/.test(f)) return 'Şurup'
  if (/eliksir|elixir/.test(f)) return 'Eliksir'
  if (/damla/.test(f)) return 'Oral Damla'
  if (/sase|granul|oral toz|efervesan toz/.test(f)) return 'Oral Saşe / Toz'
  if (/oral cozelti|oral solusyon|icme solusyonu/.test(f)) return 'Oral Çözelti'
  if (/sprey/.test(f)) return 'Sprey'
  if (/cozelti|solusyon/.test(f)) return 'Çözelti / Solüsyon'
  if (/toz/.test(f)) return 'Toz'
  if (/sakiz/.test(f)) return 'Medikal Sakız'

  return 'Çözelti / Solüsyon'
}

const FORM_SINIR_RE =
  /\s+\b(?:F[İI]LM|ENTER[İI]K|EFERVESAN|UZATILMI[ŞS]|KONTROLL[ÜU]|MOD[İI]F[İI]YE|A[ĞG]IZDA|Ç[İI][ĞG]NEME|CIGNEME|D[İI]LALTI|SUBL[İI]NGUAL|TABLET|KAPLET|DRAJE|KOMPR[İI]ME|YUMU[ŞS]AK|SERT|MIKROPELLET|M[İI]KROPELLET|KAPS[ÜU]L|KAPSUL|ORAL|S[ÜU]SPANS[İI]YON|SUSPANSIYON|[ŞS]URUP|SURUP|S[İI]ROP|SIROP|EL[İI]KS[İI]R|EL[İI]X[İI]R|DAMLA|AMPUL|FLAKON|ENJEKS[İI]YONLUK|ENJEKTABL|[İI]NF[ÜU]ZYONLUK|INFUZYONLUK|ÇÖZELT[İI]|COZELTI|SOL[ÜU]SYON|SOLUSYON|KREM|MERHEM|POMAD|LOSYON|EM[ÜU]LS[İI]YON|SPREY|GARGARA|PAST[İI]L|SUP+OZ[İI]TU[V]?AR|F[İI]T[İI]L|OV[ÜU]L|LAVMAN|ENEMA|TRANSDERMAL|FLASTER|[ŞS]AMPUAN|SA[ŞS]E|SASE|GRAN[ÜU]L|[İI]NHALASYON|INHALASYON|NEB[ÜU]L|AEROSOL|GÖZ|GOZ|KULAK|BURUN|NAZAL|VAJ[İI]NAL|REKTAL|TOP[İI]KAL|TOPIKAL|DERMAL)\b.*$/i

const KISA_BUYUK_EKLER = new Set([
  'SR', 'XR', 'CR', 'MR', 'XL', 'ER', 'LA', 'DS', 'IV', 'IM', 'SC', 'ODT', 'ES', 'BID', 'HCT', 'EC', 'LP',
])

export function cikartMarkaAdi(rawUrunAdi = '') {
  let ham = String(rawUrunAdi || '').trim()
  const satirdaTurkceHarfVar = /[İŞĞÜÖÇışğüöç]/.test(ham.split(/\s+/)[0] || '')

  ham = ham.replace(/^%\s*\d+(?:[.,]\d+)?\s+/, '')
  ham = ham.replace(/,.*$/, '')
  ham = ham.replace(
    /\s+(?:%\s*\d|\d+(?:[.,/+-]\d+)*(?:\s*\+\s*\d+(?:[.,/+-]\d+)*)*\s*(?:MG|MCG|µG|UG|G|GR|KG|ML|LT|L|IU|UI|Ü|U|MEQ|MMOL|MBQ|GBQ|TU|SU|IR|AU|DU|ANTI-XA|%)\b).*$/i,
    ''
  )
  ham = ham.replace(/\s*\([^)]*\)\s*$/g, '')
  ham = ham.replace(FORM_SINIR_RE, '')
  ham = ham.replace(/[®™]/g, '').replace(/\s+/g, ' ').trim()

  if (!ham) return { marka: '', turkceDiakritik: false }

  const kelimeler = ham.split(' ').map((kelime) => {
    const ustAscii = kelime.toUpperCase().replace(/İ/g, 'I')
    if (KISA_BUYUK_EKLER.has(ustAscii)) return ustAscii

    // Tireli kelimeleri parça parça biçimlendir (örn. A-FERİN -> A-Ferin)
    return kelime
      .split('-')
      .map((parca) => {
        if (!parca) return ''
        const pAsc = parca.toUpperCase().replace(/İ/g, 'I')
        if (KISA_BUYUK_EKLER.has(pAsc)) return pAsc
        const pTrVar = /[İŞĞÜÖÇışğüöç]/.test(parca)
        const kucuk = pTrVar ? parca.toLocaleLowerCase('tr-TR') : parca.toLowerCase()
        return kucuk.charAt(0).toLocaleUpperCase('tr-TR') + kucuk.slice(1)
      })
      .join('-')
  })

  return {
    marka: kelimeler.join(' '),
    turkceDiakritik: satirdaTurkceHarfVar,
  }
}

function tekBilesenTemizle(hamParca = '') {
  let s = String(hamParca || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!s) return ''

  const trVar = /[İŞĞÜÖÇışğüöç]/.test(s)
  s = (trVar ? s.toLocaleLowerCase('tr-TR') : s.toLowerCase()).trim()

  if (OZEL_ETKEN_SOZLUGU.has(s)) return OZEL_ETKEN_SOZLUGU.get(s)
  if (EN_TO_TR_MAP.has(s)) return EN_TO_TR_MAP.get(s)

  const kelimeler = s.split(/\s+/).filter(Boolean)
  if (kelimeler.length === 0) return ''

  const ilkMineralMi = MINERAL_BASLANGIC.has(kelimeler[0])

  // "potasyum klavulanat" gibi tuz başta olan özel durumlar
  if (kelimeler.length >= 2 && METAL_TUZLARI.has(kelimeler[0])) {
    const kalan = kelimeler.slice(1).join(' ')
    if (OZEL_ETKEN_SOZLUGU.has(kalan)) return OZEL_ETKEN_SOZLUGU.get(kalan)
    if (EN_TO_TR_MAP.has(kalan)) return EN_TO_TR_MAP.get(kalan)
  }

  const temizKelimeler = []
  for (let i = 0; i < kelimeler.length; i++) {
    const k = kelimeler[i]
    if (TUZ_SOZCUKLERI.has(k)) continue
    if (i > 0 && !ilkMineralMi && METAL_TUZLARI.has(k)) continue
    if (!ilkMineralMi && (k === 'sülfat' || k === 'sulfat' || k === 'sulfate' || k === 'nitrat' || k === 'nitrate')) {
      continue
    }
    temizKelimeler.push(k)
  }

  let sonuc = (temizKelimeler.length > 0 ? temizKelimeler : kelimeler).join(' ').trim()
  sonuc = sonuc
    .replace(/klavülan/g, 'klavulan')
    .replace(/sülbaktam/g, 'sulbaktam')
    .replace(/sülfametoksazol/g, 'sulfametoksazol')
    .replace(/hidroklorotiazid/g, 'hidroklorotiyazid')
    .replace(/\basid\b/g, 'asit')

  if (OZEL_ETKEN_SOZLUGU.has(sonuc)) return OZEL_ETKEN_SOZLUGU.get(sonuc)
  if (EN_TO_TR_MAP.has(sonuc)) return EN_TO_TR_MAP.get(sonuc)
  return sonuc
}

export function normalizeTitckEtkenMadde(rawEtken = '') {
  const ham = String(rawEtken || '').trim()
  if (!ham) return ''

  // İngilizce grup açıklamalarını ("other cold preparations", "hypertonic solutions") atla
  if (/\b(preparations|solutions|concentrates|combinations|agents|inhibitor)\b/i.test(ham)) {
    return ''
  }

  const parcalar = ham
    .split(/\s*(?:[+/;,]|(?:\bve\b|\bile\b|\band\b))\s*/i)
    .map(tekBilesenTemizle)
    .filter(Boolean)

  const tekil = []
  const gorulen = new Set()
  for (const p of parcalar) {
    const k = asciiKatla(p)
    if (!k || gorulen.has(k)) continue
    gorulen.add(k)
    tekil.push(p)
  }

  return tekil.join('-')
}

function unzipEntries(buf) {
  let eocdOffset = -1
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset === -1) throw new Error('Geçersiz XLSX/ZIP dosyası')

  const totalEntries = buf.readUInt16LE(eocdOffset + 10)
  const cdOffset = buf.readUInt32LE(eocdOffset + 16)
  const entries = new Map()
  let ptr = cdOffset

  for (let i = 0; i < totalEntries; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break
    const compression = buf.readUInt16LE(ptr + 10)
    const compSize = buf.readUInt32LE(ptr + 20)
    const nameLen = buf.readUInt16LE(ptr + 28)
    const extraLen = buf.readUInt16LE(ptr + 30)
    const commentLen = buf.readUInt16LE(ptr + 32)
    const localHeaderOffset = buf.readUInt32LE(ptr + 42)
    const name = buf.slice(ptr + 46, ptr + 46 + nameLen).toString('utf8')

    const localNameLen = buf.readUInt16LE(localHeaderOffset + 26)
    const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28)
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen
    entries.set(name, { compression, rawData: buf.slice(dataStart, dataStart + compSize) })
    ptr += 46 + nameLen + extraLen + commentLen
  }

  return {
    readText(name) {
      const entry = entries.get(name)
      if (!entry) return ''
      const out = entry.compression === 8 ? zlib.inflateRawSync(entry.rawData) : entry.rawData
      return out.toString('utf8')
    },
  }
}

function decodeXml(s = '') {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
}

export function parseXlsxFirstSheet(buffer) {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  const zip = unzipEntries(buf)
  const sharedXml = zip.readText('xl/sharedStrings.xml')
  const shared = []
  if (sharedXml) {
    for (const m of sharedXml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)) {
      shared.push(
        Array.from(m[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g), t => decodeXml(t[1])).join('')
      )
    }
  }

  const sheetXml = zip.readText('xl/worksheets/sheet1.xml')
  if (!sheetXml) throw new Error('XLSX içinde çalışma sayfası bulunamadı')

  const rows = []
  for (const rm of sheetXml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const arr = []
    for (const cm of rm[1].matchAll(/<c\b([^>]*)>([\s\S]*?)<\/c>/g)) {
      const attrs = cm[1]
      const body = cm[2]
      const ref = attrs.match(/\br="([A-Z]+)\d+"/)?.[1] || 'A'
      const type = attrs.match(/\bt="([^"]+)"/)?.[1] || ''
      let idx = 0
      for (let i = 0; i < ref.length; i++) idx = idx * 26 + (ref.charCodeAt(i) - 64)
      idx -= 1

      let val = ''
      if (type === 's') {
        const si = parseInt(body.match(/<v>(\d+)<\/v>/)?.[1] || '-1', 10)
        val = si >= 0 ? (shared[si] ?? '') : ''
      } else if (type === 'inlineStr') {
        val = Array.from(body.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g), t => decodeXml(t[1])).join('')
      } else {
        val = decodeXml(body.match(/<v>([\s\S]*?)<\/v>/)?.[1] || '')
      }
      arr[idx] = val
    }
    rows.push(arr)
  }
  return rows
}

export async function bulVeIndirGuncelTitckExcel() {
  const sayfaRes = await fetch(TITCK_RUHSATLI_MODUL_URL, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FAST-CPR/1.0)' },
    signal: AbortSignal.timeout(TITCK_ZAMAN_ASIMI_MS),
  })
  if (!sayfaRes.ok) {
    throw new Error(`TİTCK ruhsatlı ürünler sayfasına ulaşılamadı (HTTP ${sayfaRes.status})`)
  }
  const html = await sayfaRes.text()
  const eslesme = html.match(/href=["'](https?:\/\/(?:www\.)?titck\.gov\.tr\/[^"']*\.xlsx)["']/i)
  if (!eslesme?.[1]) {
    throw new Error('TİTCK sayfasında güncel Excel bağlantısı bulunamadı')
  }

  // www.titck.gov.tr TLS sertifikası kararlı çalışır
  const dosyaUrl = eslesme[1].replace(/^https?:\/\/titck\.gov\.tr\//i, 'https://www.titck.gov.tr/')
  const dosyaAdi = decodeURIComponent(dosyaUrl.split('/').pop() || 'titck_ruhsatli_urunler.xlsx')

  const dosyaRes = await fetch(dosyaUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FAST-CPR/1.0)' },
    signal: AbortSignal.timeout(TITCK_ZAMAN_ASIMI_MS),
  })
  if (!dosyaRes.ok) {
    throw new Error(`TİTCK Excel dosyası indirilemedi (HTTP ${dosyaRes.status})`)
  }

  const buffer = Buffer.from(await dosyaRes.arrayBuffer())
  return { buffer, dosyaUrl, dosyaAdi }
}

export function ayristirTitckExcelBuffer(buffer) {
  const rows = parseXlsxFirstSheet(buffer)
  if (rows.length < 3) {
    throw new Error('TİTCK Excel dosyasında yeterli satır bulunamadı')
  }

  // Başlık satırını doğrula (Row 1: SIRA NO, BARKOD, ÜRÜN ADI, ETKİN MADDE, ATC KODU, RUHSAT SAHİBİ...)
  let veriBaslangic = 2
  let colUrun = 2
  let colEtken = 3
  let colAtc = 4
  let colFirma = 5
  let colAski = 11

  for (let i = 0; i < Math.min(6, rows.length); i++) {
    const r = rows[i] || []
    const katli = r.map(h => asciiKatla(h))
    const uIdx = katli.findIndex(h => h.includes('urun adi') || h === 'ilac adi')
    const fIdx = katli.findIndex(h => h.includes('ruhsat sahibi') || h.includes('firma adi'))
    if (uIdx !== -1 && fIdx !== -1) {
      veriBaslangic = i + 1
      colUrun = uIdx
      colFirma = fIdx
      const eIdx = katli.findIndex(h => h.includes('etkin madde') || h.includes('etken madde'))
      const aIdx = katli.findIndex(h => h.includes('atc kodu'))
      const sIdx = katli.findIndex(h => h.includes('askida'))
      if (eIdx !== -1) colEtken = eIdx
      if (aIdx !== -1) colAtc = aIdx
      if (sIdx !== -1) colAski = sIdx
      break
    }
  }

  const firmalarMap = new Map()
  const urunlerMap = new Map()
  let aktifBarkodSatiri = 0
  let askidaAtlanan = 0

  for (let i = veriBaslangic; i < rows.length; i++) {
    const r = rows[i]
    if (!r) continue

    const rawUrunAdi = String(r[colUrun] || '').trim()
    const rawFirma = String(r[colFirma] || '').trim()
    if (!rawUrunAdi || !rawFirma) continue

    const aski = colAski >= 0 ? String(r[colAski] ?? '').trim() : '0'
    if (aski && aski !== '0') {
      askidaAtlanan++
      continue
    }

    const rawAtc = String(r[colAtc] || '').replace(/\s+/g, '').toUpperCase()
    const atc4Eslesme = rawAtc.match(/^([A-Z]\d{2}[A-Z]{1,2})/)
    const atcKodu4 = atc4Eslesme ? atc4Eslesme[1] : ''
    const atcKodu2 = atcKodu4 ? atcKodu4.slice(0, 3) : ''

    // CPR motoru 4. seviye ATC grubuna göre çalıştığı için ATC kodu olmayan hastane solüsyonlarını atla
    if (!atcKodu4) continue

    const { marka, turkceDiakritik } = cikartMarkaAdi(rawUrunAdi)
    if (!marka) continue

    aktifBarkodSatiri++
    const firmaKey = firmaNormAnahtari(rawFirma)
    if (!firmaKey) continue

    if (!firmalarMap.has(firmaKey)) {
      firmalarMap.set(firmaKey, {
        firmaKey,
        firma_adi: bicimleFirmaAdi(rawFirma),
        temel_kod: uretTemelFirmaKodu(rawFirma),
      })
    }

    const form = cozumleTitckFormu(rawUrunAdi)
    const etken = normalizeTitckEtkenMadde(r[colEtken])
    const markaKey = asciiKatla(marka)
    const urunKey = `${firmaKey}||${markaKey}||${form}`

    const mevcut = urunlerMap.get(urunKey)
    if (!mevcut) {
      urunlerMap.set(urunKey, {
        firmaKey,
        markaKey,
        urun_adi: marka,
        turkceDiakritik,
        etken_madde: etken,
        kullanim_sekli: form,
        atc_kodu: atcKodu2,
        atc_kodu_4: atcKodu4,
      })
    } else {
      // Türkçe karakterli marka yazımını (örn. MAJEZİK, ZİMAKS) ASCII yazıma tercih et
      if (turkceDiakritik && !mevcut.turkceDiakritik) {
        mevcut.urun_adi = marka
        mevcut.turkceDiakritik = true
      }
      if (!mevcut.etken_madde && etken) {
        mevcut.etken_madde = etken
      }
      if (mevcut.atc_kodu_4.length === 4 && atcKodu4.length === 5) {
        mevcut.atc_kodu_4 = atcKodu4
      }
    }
  }

  return {
    toplamSatir: rows.length - veriBaslangic,
    aktifBarkodSatiri,
    askidaAtlanan,
    firmalar: Array.from(firmalarMap.values()),
    urunler: Array.from(urunlerMap.values()),
  }
}

async function tumTabloyuCek(supabase, tablo, kolonlar) {
  const tumu = []
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    const { data, error } = await supabase
      .from(tablo)
      .select(kolonlar)
      .range(baslangic, baslangic + sayfaBoyutu - 1)
    if (error) throw error
    const parca = data || []
    tumu.push(...parca)
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }
  return tumu
}

export async function senkronizeTitckKatalogu({ supabase, buffer }) {
  const ayrisan = ayristirTitckExcelBuffer(buffer)

  // 1. Ek standart farmasötik formları güvenceye al
  await supabase
    .from('farmasotik_formlar')
    .upsert(EK_FARMASOTIK_FORMLAR, { onConflict: 'kod' })

  // 2. Eksik 2. ve 4. seviye ATC kodlarını tamamla (mevcut açıklamaları ezmeden)
  const mevcutAtcSatirlari = await tumTabloyuCek(supabase, 'atc_kodlari', 'kod')
  const mevcutAtcSet = new Set(mevcutAtcSatirlari.map(a => String(a.kod || '').trim().toUpperCase()))

  const eklenecekAtcMap = new Map()
  for (const u of ayrisan.urunler) {
    if (u.atc_kodu && !mevcutAtcSet.has(u.atc_kodu) && !eklenecekAtcMap.has(u.atc_kodu)) {
      eklenecekAtcMap.set(u.atc_kodu, {
        kod: u.atc_kodu,
        aciklama: `${u.atc_kodu} Terapötik Grubu`,
        seviye: 2,
        ust_kod: u.atc_kodu.slice(0, 1),
      })
    }
    if (u.atc_kodu_4 && !mevcutAtcSet.has(u.atc_kodu_4) && !eklenecekAtcMap.has(u.atc_kodu_4)) {
      eklenecekAtcMap.set(u.atc_kodu_4, {
        kod: u.atc_kodu_4,
        aciklama: `${u.atc_kodu_4} Alt Grubu`,
        seviye: 4,
        ust_kod: u.atc_kodu,
      })
    }
  }

  const eklenecekAtcler = Array.from(eklenecekAtcMap.values())
  for (let i = 0; i < eklenecekAtcler.length; i += 500) {
    const dilim = eklenecekAtcler.slice(i, i + 500)
    const { error } = await supabase.from('atc_kodlari').upsert(dilim, { onConflict: 'kod', ignoreDuplicates: true })
    if (error) throw error
  }

  // 3. Firmaları senkronize et (yeni firmalar aktif: false olarak eklenir; mevcut firmalara dokunulmaz)
  const mevcutFirmalar = await tumTabloyuCek(supabase, 'firmalar', 'id, firma_kodu, firma_adi, aktif')
  const firmaKeyToId = new Map()
  const kullanilanKodlar = new Set()

  for (const f of mevcutFirmalar) {
    kullanilanKodlar.add(String(f.firma_kodu || '').trim().toLowerCase())
    const fKey = firmaNormAnahtari(f.firma_adi)
    if (fKey && !firmaKeyToId.has(fKey)) {
      firmaKeyToId.set(fKey, f.id)
    }
  }

  const yeniFirmalar = []
  for (const tf of ayrisan.firmalar) {
    if (firmaKeyToId.has(tf.firmaKey)) continue
    let adayKod = tf.temel_kod
    let sayac = 2
    while (kullanilanKodlar.has(adayKod)) {
      adayKod = `${tf.temel_kod}${sayac}`
      sayac++
    }
    kullanilanKodlar.add(adayKod)
    yeniFirmalar.push({
      firmaKey: tf.firmaKey,
      firma_kodu: adayKod,
      firma_adi: tf.firma_adi,
      aktif: false,
    })
  }

  for (let i = 0; i < yeniFirmalar.length; i += 300) {
    const dilim = yeniFirmalar.slice(i, i + 300)
    const insertGovde = dilim.map(({ firma_kodu, firma_adi, aktif }) => ({ firma_kodu, firma_adi, aktif }))
    const { data: eklenenler, error } = await supabase
      .from('firmalar')
      .insert(insertGovde)
      .select('id, firma_adi')
    if (error) throw error
    for (const ek of eklenenler || []) {
      firmaKeyToId.set(firmaNormAnahtari(ek.firma_adi), ek.id)
    }
  }

  // 4. Mevcut ürünleri ve okunmuş KÜB verilerini yükle
  const mevcutUrunler = await tumTabloyuCek(
    supabase,
    'urunler',
    'id, firma_id, urun_adi, etken_madde, kullanim_sekli, atc_kodu, atc_kodu_4, ozellikler, kub_adresi, populasyon_uyarilari, aktif'
  )
  const mevcutEndikasyonlar = await tumTabloyuCek(
    supabase,
    'urun_endikasyonlar',
    'urun_id, sira, endikasyon, pozoloji'
  )
  const endikasyonByUrunId = new Map()
  for (const e of mevcutEndikasyonlar) {
    if (!endikasyonByUrunId.has(e.urun_id)) endikasyonByUrunId.set(e.urun_id, [])
    endikasyonByUrunId.get(e.urun_id).push({
      sira: e.sira,
      endikasyon: e.endikasyon,
      pozoloji: e.pozoloji,
    })
  }

  const firmaUrunMap = new Map() // `${firma_id}||${markaKey}||${form}` -> mevcut satır
  const sahipsizUrunMap = new Map() // `${markaKey}||${form}` -> firma_id null satır
  const hazirKubMap = new Map() // `${markaKey}||${form}` -> kub_adresi dolu referans satır

  for (const mu of mevcutUrunler) {
    const mKey = asciiKatla(mu.urun_adi)
    const form = String(mu.kullanim_sekli || '').trim()
    const ortakAnahtar = `${mKey}||${form}`

    if (mu.kub_adresi && Array.isArray(mu.ozellikler) && mu.ozellikler.length > 0 && !hazirKubMap.has(ortakAnahtar)) {
      hazirKubMap.set(ortakAnahtar, mu)
    }

    if (!mu.firma_id) {
      if (!sahipsizUrunMap.has(ortakAnahtar)) {
        sahipsizUrunMap.set(ortakAnahtar, mu)
      }
    } else {
      firmaUrunMap.set(`${mu.firma_id}||${ortakAnahtar}`, mu)
    }
  }

  let baglananSahipsizSayisi = 0
  let yeniEklenenUrunSayisi = 0
  let korunanMevcutUrunSayisi = 0
  const eklenecekUrunler = []
  const mirasEndikasyonHedefleri = [] // { anahtar, kaynakUrunId }

  for (const tu of ayrisan.urunler) {
    const firmaId = firmaKeyToId.get(tu.firmaKey)
    if (!firmaId) continue

    const ortakAnahtar = `${tu.markaKey}||${tu.kullanim_sekli}`
    const tamAnahtar = `${firmaId}||${ortakAnahtar}`

    // Zaten bu firmada kayıtlıysa dokunma (yöneticinin aktif/pasif tercihini ve KÜB verisini koru)
    const mevcutKayit = firmaUrunMap.get(tamAnahtar)
    if (mevcutKayit) {
      korunanMevcutUrunSayisi++
      if ((!mevcutKayit.etken_madde && tu.etken_madde) || (!mevcutKayit.atc_kodu_4 && tu.atc_kodu_4)) {
        await supabase
          .from('urunler')
          .update({
            etken_madde: mevcutKayit.etken_madde || tu.etken_madde,
            atc_kodu: mevcutKayit.atc_kodu || tu.atc_kodu,
            atc_kodu_4: mevcutKayit.atc_kodu_4 || tu.atc_kodu_4,
          })
          .eq('id', mevcutKayit.id)
      }
      continue
    }

    // Daha önce rakip olarak okunmuş sahipsiz (firma_id IS NULL) kayıt varsa doğrudan gerçek firmasına bağla
    const sahipsiz = sahipsizUrunMap.get(ortakAnahtar)
    if (sahipsiz) {
      sahipsizUrunMap.delete(ortakAnahtar)
      const { error } = await supabase
        .from('urunler')
        .update({
          firma_id: firmaId,
          urun_adi: tu.turkceDiakritik ? tu.urun_adi : (sahipsiz.urun_adi || tu.urun_adi),
          etken_madde: sahipsiz.etken_madde || tu.etken_madde,
          atc_kodu: sahipsiz.atc_kodu || tu.atc_kodu,
          atc_kodu_4: sahipsiz.atc_kodu_4 || tu.atc_kodu_4,
        })
        .eq('id', sahipsiz.id)
      if (error) throw error
      firmaUrunMap.set(tamAnahtar, { ...sahipsiz, firma_id: firmaId })
      baglananSahipsizSayisi++
      continue
    }

    // Test firmasında daha önce KÜB'ü doğrulanmış aynı ürün+form varsa KÜB bilgisini miras al (mükerrer API çağrısını önler)
    const hazirKub = hazirKubMap.get(ortakAnahtar)
    eklenecekUrunler.push({
      _tamAnahtar: tamAnahtar,
      _kaynakKubUrunId: hazirKub?.id || null,
      firma_id: firmaId,
      urun_adi: tu.urun_adi,
      etken_madde: hazirKub?.etken_madde || tu.etken_madde,
      kullanim_sekli: tu.kullanim_sekli,
      atc_kodu: tu.atc_kodu,
      atc_kodu_4: tu.atc_kodu_4,
      ozellikler: hazirKub?.ozellikler || [],
      kub_adresi: hazirKub?.kub_adresi || '',
      populasyon_uyarilari: hazirKub?.populasyon_uyarilari || {},
      aktif: true,
      kullanim_sekli_editable: false,
      pozoloji_editable: false,
      ozellikler_editable: false,
      avantaj_editable: false,
      fayda_editable: false,
    })
  }

  for (let i = 0; i < eklenecekUrunler.length; i += 400) {
    const dilim = eklenecekUrunler.slice(i, i + 400)
    const insertGovde = dilim.map((satir) => {
      const kopya = { ...satir }
      delete kopya._tamAnahtar
      delete kopya._kaynakKubUrunId
      return kopya
    })
    const { data: eklenenSatirlar, error } = await supabase
      .from('urunler')
      .insert(insertGovde)
      .select('id')
    if (error) throw error

    for (let j = 0; j < (eklenenSatirlar || []).length; j++) {
      const yeniId = eklenenSatirlar[j]?.id
      const kaynakId = dilim[j]?._kaynakKubUrunId
      if (yeniId && kaynakId && endikasyonByUrunId.has(kaynakId)) {
        for (const endSatir of endikasyonByUrunId.get(kaynakId)) {
          mirasEndikasyonHedefleri.push({
            urun_id: yeniId,
            sira: endSatir.sira,
            endikasyon: endSatir.endikasyon,
            pozoloji: endSatir.pozoloji,
          })
        }
      }
    }
    yeniEklenenUrunSayisi += (eklenenSatirlar || []).length
  }

  if (mirasEndikasyonHedefleri.length > 0) {
    const { error } = await supabase.from('urun_endikasyonlar').insert(mirasEndikasyonHedefleri)
    if (error) throw error
  }

  return {
    toplamTitckSatiri: ayrisan.toplamSatir,
    aktifBarkodSatiri: ayrisan.aktifBarkodSatiri,
    askidaAtlanan: ayrisan.askidaAtlanan,
    katalogFirmaSayisi: ayrisan.firmalar.length,
    yeniEklenenFirmaSayisi: yeniFirmalar.length,
    katalogTekilUrunSayisi: ayrisan.urunler.length,
    yeniEklenenUrunSayisi,
    baglananSahipsizSayisi,
    korunanMevcutUrunSayisi,
  }
}
