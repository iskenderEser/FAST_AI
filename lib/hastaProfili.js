export const VARSAYILAN_HASTA_PROFILI = {
  yas_grubu: 'eriskin',
  cinsiyet: 'genel',
  ozel_durum: 'yok',
}

export const YAS_GRUBU_SECENEKLERI = [
  { id: 'cocuk', label: 'Çocuk (0–17)', kisa: 'Çocuk' },
  { id: 'eriskin', label: 'Erişkin (18–64)', kisa: 'Erişkin' },
  { id: 'ileri_yas', label: 'İleri Yaş (65+)', kisa: 'İleri Yaş' },
]

export const CINSIYET_SECENEKLERI = [
  { id: 'genel', label: 'Fark etmez' },
  { id: 'kadin', label: 'Kadın' },
  { id: 'erkek', label: 'Erkek' },
]

export const OZEL_DURUM_SECENEKLERI = [
  { id: 'yok', label: 'Yok' },
  { id: 'bobrek', label: 'Böbrek yetmezliği' },
  { id: 'karaciger', label: 'Karaciğer yetmezliği' },
  { id: 'gebelik', label: 'Gebelik / Emzirme' },
]

const YAS_IDS = new Set(YAS_GRUBU_SECENEKLERI.map(x => x.id))
const CINSIYET_IDS = new Set(CINSIYET_SECENEKLERI.map(x => x.id))
const OZEL_IDS = new Set(OZEL_DURUM_SECENEKLERI.map(x => x.id))

export function normalizeHastaProfili(ham = null) {
  const yas_grubu = YAS_IDS.has(ham?.yas_grubu) ? ham.yas_grubu : VARSAYILAN_HASTA_PROFILI.yas_grubu
  let cinsiyet = CINSIYET_IDS.has(ham?.cinsiyet) ? ham.cinsiyet : VARSAYILAN_HASTA_PROFILI.cinsiyet
  let ozel_durum = OZEL_IDS.has(ham?.ozel_durum) ? ham.ozel_durum : VARSAYILAN_HASTA_PROFILI.ozel_durum

  // Fizyolojik olarak tutarsız kombinasyonları temizle
  if (ozel_durum === 'gebelik' && (cinsiyet === 'erkek' || yas_grubu === 'cocuk' || yas_grubu === 'ileri_yas')) {
    ozel_durum = 'yok'
  }
  if (ozel_durum === 'gebelik' && cinsiyet === 'genel') {
    cinsiyet = 'kadin'
  }

  return { yas_grubu, cinsiyet, ozel_durum }
}

export function olusturPopulasyonNorm(ham = null) {
  const p = normalizeHastaProfili(ham)
  const parcalar = [p.yas_grubu]
  if (p.cinsiyet !== 'genel') parcalar.push(p.cinsiyet)
  if (p.ozel_durum !== 'yok') parcalar.push(p.ozel_durum)
  return parcalar.join('_')
}

export function normEndikasyonAnahtari(endikasyon = '') {
  return String(endikasyon || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/[.,;:]+$/g, '')
    .replace(/\s+/g, ' ')
}

export function olusturBaglamAnahtari(urunId, hamProfil = null, endikasyon = '') {
  if (!urunId) return ''
  return `${urunId}::${olusturPopulasyonNorm(hamProfil)}::${normEndikasyonAnahtari(endikasyon)}`
}

export function olusturHastaProfiliEtiketi(ham = null) {
  const p = normalizeHastaProfili(ham)
  const yasObj = YAS_GRUBU_SECENEKLERI.find(x => x.id === p.yas_grubu)
  const cinsiyetObj = CINSIYET_SECENEKLERI.find(x => x.id === p.cinsiyet)
  const ozelObj = OZEL_DURUM_SECENEKLERI.find(x => x.id === p.ozel_durum)

  const parcalar = [yasObj?.kisa || 'Erişkin']
  if (p.cinsiyet !== 'genel' && cinsiyetObj) parcalar.push(cinsiyetObj.label)
  if (p.ozel_durum !== 'yok' && ozelObj) parcalar.push(ozelObj.label)
  return parcalar.join(' · ')
}

export function olusturPubmedPopulasyonFiltresi(ham = null) {
  const p = normalizeHastaProfili(ham)
  const parcalar = []

  if (p.yas_grubu === 'cocuk') {
    parcalar.push(
      'AND ("child"[MeSH Terms] OR "pediatric"[Title/Abstract] OR "paediatric"[Title/Abstract] OR "children"[Title/Abstract] OR "infant"[Title/Abstract] OR "adolescent"[Title/Abstract])'
    )
  } else if (p.yas_grubu === 'ileri_yas') {
    parcalar.push(
      'AND ("aged"[MeSH Terms] OR "elderly"[Title/Abstract] OR "older adults"[Title/Abstract] OR "geriatric"[Title/Abstract]) NOT ("in children"[Title] OR "pediatric"[Title] OR "paediatric"[Title] OR "infants"[Title])'
    )
  } else {
    parcalar.push(
      'AND ("adult"[MeSH Terms] OR "adults"[Title/Abstract]) NOT ("in children"[Title] OR "pediatric"[Title] OR "paediatric"[Title] OR "infants"[Title])'
    )
  }

  if (p.ozel_durum === 'gebelik') {
    parcalar.push(
      'AND ("pregnancy"[MeSH Terms] OR "pregnant"[Title/Abstract] OR "lactation"[MeSH Terms] OR "breastfeeding"[Title/Abstract])'
    )
  } else if (p.ozel_durum === 'bobrek') {
    parcalar.push(
      'AND ("renal insufficiency"[MeSH Terms] OR "renal impairment"[Title/Abstract] OR "kidney disease"[Title/Abstract] OR "chronic kidney disease"[Title/Abstract])'
    )
  } else if (p.ozel_durum === 'karaciger') {
    parcalar.push(
      'AND ("liver diseases"[MeSH Terms] OR "hepatic impairment"[Title/Abstract] OR "hepatic insufficiency"[Title/Abstract] OR "cirrhosis"[Title/Abstract] OR "liver failure"[Title/Abstract])'
    )
  }

  return parcalar.join(' ')
}

export function olusturAmbossPopulasyonKurali(ham = null) {
  const p = normalizeHastaProfili(ham)
  const kurallar = []

  if (p.yas_grubu === 'cocuk') {
    kurallar.push('Çalışma popülasyonu pediatrik/çocuk yaş grubunu (0–17 yaş) kapsamalıdır; yalnızca erişkin çalışmalarını REDDET.')
  } else if (p.yas_grubu === 'ileri_yas') {
    kurallar.push('Doğrudan ileri yaş / geriatrik (65+ yaş) çalışmaları varsa önceliklendir; yoksa 65+ yaş grubunu dışlamayan ve MeSH etiketlerinde "Aged" / "Aged, 80 and over" bulunan veya genel erişkin popülasyonda yürütülen çalışmaları KABUL ET. Yalnızca çocuk/pediatrik çalışmaları veya 65 yaş üstünü açıkça dışlayan (ör. 18-60 yaş) çalışmaları REDDET.')
  } else {
    kurallar.push('Çalışma popülasyonu erişkin hastaları (18+ yaş) kapsamalıdır; çocuk/pediatrik ("in children", "pediatric", pediatri dergileri) çalışmalarını KESİNLİKLE REDDET.')
  }

  if (p.cinsiyet === 'kadin') {
    kurallar.push('Cinsiyet "Kadın" seçildi: yalnızca erkeklerde yapılmış çalışmaları REDDET; kadınlara özgü veya kadınları kapsayan çalışmaları önceliklendir.')
  } else if (p.cinsiyet === 'erkek') {
    kurallar.push('Cinsiyet "Erkek" seçildi: yalnızca kadınlarda yapılmış çalışmaları REDDET; erkeklere özgü veya erkekleri kapsayan çalışmaları önceliklendir.')
  }

  if (p.ozel_durum === 'gebelik') {
    kurallar.push('Özel durum "Gebelik / Emzirme" seçildi: gebelik veya laktasyon güvenliğini/etkinliğini değerlendiren çalışmaları seç; gebe/emzirenleri dışlayan çalışmaları REDDET.')
  } else if (p.ozel_durum === 'bobrek') {
    kurallar.push('Özel durum "Böbrek yetmezliği" seçildi: böbrek yetmezliği veya kronik böbrek hastalığı olan hastaları kapsayan çalışmaları seç; böbrek fonksiyon bozukluğunu dışlayan çalışmaları REDDET.')
  } else if (p.ozel_durum === 'karaciger') {
    kurallar.push('Özel durum "Karaciğer yetmezliği" seçildi: karaciğer yetmezliği veya kronik karaciğer hastalığı olan hastaları kapsayan çalışmaları seç; karaciğer yetmezliğini dışlayan çalışmaları REDDET.')
  }

  return kurallar.join(' ')
}

export function olusturSikayetProfilTalimati(ham = null) {
  const p = normalizeHastaProfili(ham)
  const satirlar = []

  if (p.yas_grubu === 'cocuk') {
    satirlar.push('Yaş grubu: Çocuk (0–17 yaş). Şikâyetleri çocuğun yaşına uygun poliklinik yakınmaları olarak, ebeveynin doktora anlattığı günlük dille yaz.')
  } else if (p.yas_grubu === 'ileri_yas') {
    satirlar.push('Yaş grubu: İleri yaş (65+ yaş). Şikâyetleri ileri yaş hastasının günlük yaşamına uygun gerçekçi yakınmalar olarak yaz.')
  } else {
    satirlar.push('Yaş grubu: Erişkin (18–64 yaş).')
  }

  if (p.cinsiyet === 'kadin') {
    satirlar.push('Cinsiyet: Kadın. Onaylı endikasyonlar içinde kadınlara özgü başlıklar (ör. adet/dismenore kaynaklı ağrı, jinekolojik/üriner yakınma) varsa, ilk sıralarda mutlaka bu yakınmalara yer ver; tıbbi terim (ör. "dismenore") yerine günlük hasta dili ("adet ağrısı", "regl sancısı", "kasık ağrısı") kullan. Kalan maddeleri kadın hastada sık görülen diğer onaylı endikasyonlara dengeli dağıt.')
  } else if (p.cinsiyet === 'erkek') {
    satirlar.push('Cinsiyet: Erkek. Onaylı endikasyonlar içinde erkeklere özgü başlıklar varsa, ilk sıralarda mutlaka bu yakınmalara yer ver; kalan maddeleri erkek hastada sık görülen diğer onaylı endikasyonlara dengeli dağıt.')
  }

  if (p.ozel_durum === 'gebelik') {
    satirlar.push('Özel durum: Gebelik / emzirme döneminde olan hasta. Onaylı endikasyonları bu döneme uygun günlük hasta diliyle ve dengeli dağıt.')
  } else if (p.ozel_durum === 'bobrek') {
    satirlar.push('Özel durum: Böbrek yetmezliği olan hasta. Şikâyetleri bu özel duruma uygun ve onaylı endikasyonlara dengeli dağıt.')
  } else if (p.ozel_durum === 'karaciger') {
    satirlar.push('Özel durum: Karaciğer yetmezliği olan hasta. Şikâyetleri bu özel duruma uygun ve onaylı endikasyonlara dengeli dağıt.')
  }

  return satirlar.join(' ')
}

/**
 * Seçili hasta profiline göre ürünün KÜB popülasyon uyarılarını döndürür.
 * @returns {Array<{ key: string, kriterEtiketi: string, mesaj: string }>}
 */
export function bulProfilUyarilari(populasyonUyarilari, ham = null) {
  if (!populasyonUyarilari || typeof populasyonUyarilari !== 'object') return []
  const p = normalizeHastaProfili(ham)
  const bulunan = []

  if (p.yas_grubu === 'cocuk' && populasyonUyarilari.cocuk) {
    bulunan.push({
      key: 'cocuk',
      kriterEtiketi: 'Çocuk (0–17)',
      mesaj: String(populasyonUyarilari.cocuk).trim(),
    })
  } else if (p.yas_grubu === 'ileri_yas' && populasyonUyarilari.ileri_yas) {
    bulunan.push({
      key: 'ileri_yas',
      kriterEtiketi: 'İleri Yaş (65+)',
      mesaj: String(populasyonUyarilari.ileri_yas).trim(),
    })
  }

  if (p.ozel_durum !== 'yok' && populasyonUyarilari[p.ozel_durum]) {
    const ozelObj = OZEL_DURUM_SECENEKLERI.find(x => x.id === p.ozel_durum)
    bulunan.push({
      key: p.ozel_durum,
      kriterEtiketi: ozelObj?.label || p.ozel_durum,
      mesaj: String(populasyonUyarilari[p.ozel_durum]).trim(),
    })
  }

  return bulunan.filter(u => u.mesaj)
}

const ENGEL_KALIBI = /kontrendike|kullanılmamalı|önerilmez|önerilmemektedir/i
const COCUK_ALT_GRUP_KALIBI = /\b(\d+)\s*(?:-\s*\d+\s*)?(ay|kg|yaş|yıl)(?:ın|in|un|ün|lık|lik|lıktan|likten|dan|den|ta|te|tan|ten|ındaki|ındakilerde|ında|ından|'?(?:ın|in|un|ün|dan|den))?\s*(?:altı|altında|altındaki|küçük|küçüklerde|aşmayan)/gi

function kismiCocukSiniriMi(mesaj) {
  const eslesmeler = Array.from(String(mesaj || '').matchAll(COCUK_ALT_GRUP_KALIBI))
  if (eslesmeler.length === 0) return false
  for (const [, sayiStr, birimRaw] of eslesmeler) {
    const sayi = Number(sayiStr)
    const birim = birimRaw.toLocaleLowerCase('tr-TR')
    if ((birim === 'yaş' || birim === 'yıl') && sayi >= 18) return false
  }
  return true
}

/**
 * Seçili profil için KÜB'de grubun tamamını kapsayan açık tanıtım engeli
 * (kontrendike / kullanılmamalı / önerilmez) varsa ilk engelleyici uyarıyı döndürür.
 * Alt yaş veya kilo sınırı veren (ör. 6 ay altı, 12 yaş altı, 25 kg altı)
 * çocuk uyarıları ile "dikkatli kullanılmalıdır" notları engellemez; KÜB uyarısı olarak aktarılır.
 */
export function bulEngelleyiciProfilUyarisi(populasyonUyarilari, ham = null) {
  const uyarilar = bulProfilUyarilari(populasyonUyarilari, ham)
  return (
    uyarilar.find(u => {
      if (!ENGEL_KALIBI.test(u.mesaj)) return false
      if (u.key === 'cocuk' && kismiCocukSiniriMi(u.mesaj)) return false
      return true
    }) || null
  )
}
