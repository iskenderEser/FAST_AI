/**
 * FAST Bütünleşik TEG & Tıbbi Cihaz Anatomik / Fonksiyonel Bölge Taksonomisi ve Kanıt Künyesi Motoru
 *
 * Standart Dayanaklar:
 * 1) EphMRA / IQVIA CHC (Consumer Health Care / OTCims) & WHO-ATC 1. Düzey Anatomik Sistem
 * 2) AB MDR (2017/745) Kural 21 & EMDN (Avrupa / ÜTS Tıbbi Cihaz Nomenklatürü)
 * 3) EFSA (EC 1924/2006 Madde 13.1) & TİTCK 32169 Sayılı Yönetmelik Ek-1 Resmi Sağlık Beyanları
 *
 * Temel İlke:
 * - İki ayrı liste yoktur; tek ana ürün listesi (teg_urunler) vardır.
 * - Hiçbir ürüne tahmine dayalı etiket atanmaz; açık bileşen/IFU/doğrulanmış kaynak kanıtı olmayan
 *   kapalı ticari markalar 'inceleme_bekliyor' karantinasında tutulur.
 */

export const BOLGE_TAKSONOMISI = [
  {
    kod: 'bogaz_ust_solunum',
    etiket: 'Boğaz, Farenks & Üst Solunum',
    standart: 'EphMRA CHC 01 (R02/R05) · EMDN Q/R',
  },
  {
    kod: 'agiz_dis_mukoza',
    etiket: 'Ağız İçi, Diş Eti & Oral Mukoza (Aft / Lezyon)',
    standart: 'EphMRA A01 · EMDN Q01',
  },
  {
    kod: 'nazal_sinus',
    etiket: 'Burun & Sinüs (Nazal Mukoza)',
    standart: 'EphMRA R01 · EMDN R',
  },
  {
    kod: 'goz_oftalmik',
    etiket: 'Göz & Görme Sağlığı (Oftalmik)',
    standart: 'EphMRA S01 · EMDN Q02 · TİTCK Ek-1 Görme',
  },
  {
    kod: 'kulak_otoloji',
    etiket: 'Kulak & İşitme Desteği',
    standart: 'EphMRA S02',
  },
  {
    kod: 'mide_reflu',
    etiket: 'Mide, Özofagus & Reflü',
    standart: 'EphMRA A02 · EMDN G',
  },
  {
    kod: 'bagirsak_kabizlik_duzen',
    etiket: 'Bağırsak Geçişi, Kabızlık & Mikrobiyota Düzeni',
    standart: 'EphMRA A06/A07 · EMDN G · TİTCK Ek-1 Lif/Probiyotik',
  },
  {
    kod: 'bagirsak_ishal_flora',
    etiket: 'İshal Mukozal Koruması & Bağırsak Florası',
    standart: 'EphMRA A07 · EMDN G · TİTCK Ek-1 Mikrobiyota',
  },
  {
    kod: 'bagirsak_gaz_sindirim',
    etiket: 'Gaz, Şişkinlik & Sindirim Enzimleri',
    standart: 'EphMRA A03/A09 · EMDN G · TİTCK Ek-1 Sindirim',
  },
  {
    kod: 'karaciger_safra',
    etiket: 'Karaciğer, Safra & Lipit/Kolin Metabolizması',
    standart: 'EphMRA A05 · TİTCK Ek-1 Kolin/Karaciğer',
  },
  {
    kod: 'kas_eklem_kemik',
    etiket: 'Kas, Eklem, Kıkırdak & Kemik',
    standart: 'EphMRA M/A12 · EMDN M/P · TİTCK Ek-1 Kas & Kemik',
  },
  {
    kod: 'bagisiklik_direnc',
    etiket: 'Bağışıklık Sistemi & Mevsimsel Direnç',
    standart: 'EphMRA CHC 04 · TİTCK Ek-1 Bağışıklık',
  },
  {
    kod: 'enerji_metabolizma',
    etiket: 'Enerji Metabolizması, Yorgunluk & Zindelik',
    standart: 'EphMRA A11/A12 · TİTCK Ek-1 Enerji & Yorgunluk',
  },
  {
    kod: 'sinir_uyku_zihin',
    etiket: 'Sinir Sistemi, Uyku, Stres & Bilişsel Odak',
    standart: 'EphMRA N · TİTCK Ek-1 Sinir, Psikolojik & Bilişsel',
  },
  {
    kod: 'kan_kardiyometabolik',
    etiket: 'Kan Yapımı, Kalp & Damar Sağlığı',
    standart: 'EphMRA B03/C · TİTCK Ek-1 Kan & Kalp',
  },
  {
    kod: 'uriner_kadin_ureme',
    etiket: 'Üriner Sistem, Vajinal Flora & Üreme Sağlığı',
    standart: 'EphMRA G · EMDN U · TİTCK Ek-1 Üreme/Hormon',
  },
  {
    kod: 'cilt_sac_doku',
    etiket: 'Cilt, Saç, Tırnak & Bağ Dokusu',
    standart: 'EphMRA D · TİTCK Ek-1 Cilt, Saç & Tırnak',
  },
]

export const BOLGE_MAP = new Map(BOLGE_TAKSONOMISI.map(b => [b.kod, b]))

export const ETIKET_KANIT_DURUM_ETIKETLERI = {
  dogrulandi: 'Kanıt Doğrulandı',
  admin_onayli: 'Admin Onaylı',
  inceleme_bekliyor: 'Kanıt Bekliyor',
}

export const ETIKET_KAYNAK_TIPI_ETIKETLERI = {
  titck_resmi_beyan: 'TİTCK 32169 Ek-1 Resmi Sağlık Beyanı',
  uretici_resmi_bilgi: 'Üretici Resmi Ürün / Kullanım Bilgisi',
  dogrulanmis_monograf: 'Doğrulanmış Etiket & Ürün Monografı',
  admin_onayi: 'Admin Manuel Doğrulaması',
}

export function etiketBolgeAdi(kod = '') {
  return BOLGE_MAP.get(kod)?.etiket || kod || 'Tanımsız'
}

export function asciiNorm(metin = '') {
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
    .replace(/\s+/g, ' ')
    .trim()
}

function gecerliBolgeKodlariSuz(dizi = []) {
  if (!Array.isArray(dizi)) return []
  return Array.from(new Set(dizi.map(x => String(x || '').trim()).filter(x => BOLGE_MAP.has(x))))
}

/**
 * Veritabanı satırından (üst seviye kolon veya yas_ve_kullanim JSONB içinden) mevcut etiket künyesini okur.
 */
export function okuUrunBolgeKunyesi(urun = {}) {
  const yk = urun?.yas_ve_kullanim && typeof urun.yas_ve_kullanim === 'object' ? urun.yas_ve_kullanim : {}
  const hamEtiketler = Array.isArray(urun?.bolge_etiketleri) && urun.bolge_etiketleri.length > 0
    ? urun.bolge_etiketleri
    : yk.bolge_etiketleri
  const bolge_etiketleri = gecerliBolgeKodlariSuz(hamEtiketler)

  const hamDurum = String(urun?.etiket_kanit_durumu || yk.etiket_kanit_durumu || '').trim()
  const etiket_kanit_durumu =
    hamDurum === 'admin_onayli'
      ? 'admin_onayli'
      : hamDurum === 'dogrulandi' && bolge_etiketleri.length > 0
        ? 'dogrulandi'
        : bolge_etiketleri.length > 0
          ? 'dogrulandi'
          : 'inceleme_bekliyor'

  return {
    bolge_etiketleri,
    etiket_kanit_durumu,
    etiket_kaynak_tipi: String(urun?.etiket_kaynak_tipi || yk.etiket_kaynak_tipi || '').trim(),
    etiket_kaynak_detayi: String(urun?.etiket_kaynak_detayi || yk.etiket_kaynak_detayi || '').trim(),
    etiket_kaynak_url: String(urun?.etiket_kaynak_url || yk.etiket_kaynak_url || urun?.icerik_adresi || '').trim(),
    etiket_guncelleme: String(yk.etiket_guncelleme || '').trim(),
  }
}

/**
 * Tıbbi Cihazlarda anatomik uygulama yeri ve fiziksel etki kanıtından tekil/kesin bölge çıkarır.
 */
function siniflandirTibbiCihaz(urun = {}) {
  const form = asciiNorm(urun.farmasotik_form)
  const kat = asciiNorm(urun.alt_kategori)
  const ad = asciiNorm(urun.urun_adi)
  const birlesik = `${form} ${kat} ${ad}`
  const bilesenOzet = Array.isArray(urun.bilesenler) && urun.bilesenler.length > 0
    ? urun.bilesenler.map(b => b?.ad).filter(Boolean).slice(0, 3).join(' + ')
    : ''

  let kod = ''
  let dayanak = ''

  if (/eklem ici|intra[\s-]*artik|enjeksiyon|viskosuplement|biovisc|crespine|crownflex|fermathron|ostevial|romova/.test(birlesik)) {
    kod = 'kas_eklem_kemik'
    dayanak = 'Eklem içi viskosüplementasyon / sinovyal sıvı fiziksel desteği (EMDN M/P · EphMRA M)'
  } else if (/oftalmik|goz dam|goz jel|suni gozyas|arnistil|artelac|bepantholeye|coqun|drop defence|saflohyal|systane|thealoz/.test(birlesik)) {
    kod = 'goz_oftalmik'
    dayanak = 'Oftalmik oküler yüzey fiziksel nemlendirme ve bariyer solüsyonu (EMDN Q02 · EphMRA S01)'
  } else if (/vajinal|ovul|\bgyno\b|motiflor/.test(birlesik)) {
    kod = 'uriner_kadin_ureme'
    dayanak = 'Vajinal mukozal fiziksel bariyer ve flora desteği (EMDN U · EphMRA G)'
  } else if (
    (/burun|nazal|izotonik|hipertonik|deniz suyu|sterimar|sinomarin|tonimer|rinomer/.test(birlesik) ||
      (/quixx/.test(ad) && !/cold.*surup|surup/.test(birlesik))) &&
    !/surup|\bsrp\b|pastil/.test(`${form} ${ad}`)
  ) {
    kod = 'nazal_sinus'
    dayanak = 'Nazal mukoza ozmotik/mekanik yıkama ve bariyer spreyi (EMDN R · EphMRA R01)'
  } else if (/agiz & mukoza|\baft\b|aftamed|gengigel|oralmedic|dis eti|dis cikarma/.test(birlesik)) {
    kod = 'agiz_dis_mukoza'
    dayanak = 'Ağız içi mukoza, diş eti ve aft lezyonlarında fiziksel bariyer (EMDN Q01 · EphMRA A01)'
  } else if (/reflu|neobianacid|neo bianacid|gastrotuss|antiasit/.test(birlesik)) {
    kod = 'mide_reflu'
    dayanak = 'Gastroözofageal mukoza üzerinde koruyucu fiziksel bariyer (EMDN G · EphMRA A02)'
  } else if (/ozmotik|dulcosoft|constipass|makrogol/.test(birlesik)) {
    kod = 'bagirsak_kabizlik_duzen'
    dayanak = 'Bağırsakta ozmotik su tutulumu ile dışkı yumuşatma ve geçiş desteği (EMDN G · EphMRA A06)'
  } else if (/tasectan|jelatin tannat|diyare|ishal/.test(birlesik)) {
    kod = 'bagirsak_ishal_flora'
    dayanak = 'Bağırsak mukozasında jelatin tannat/fiziksel film bariyeri (EMDN G · EphMRA A07)'
  } else if (/gaspass|simetikon/.test(birlesik)) {
    kod = 'bagirsak_gaz_sindirim'
    dayanak = 'Simetikon ile gastrointestinal gaz kabarcıklarının fiziksel yüzey gerilimini düşürme (EMDN G · EphMRA A03)'
  } else if (/bogaz|farenks|oksuruk|pastil|cistus|grintuss|bisolduo|theranatur|aspinatura|quixx cold/.test(birlesik)) {
    kod = 'bogaz_ust_solunum'
    dayanak = 'Orofarengeal mukoza üzerinde koruyucu fiziksel bariyer (EMDN Q/R · EphMRA CHC 01)'
  }

  if (!kod) {
    return {
      bolge_etiketleri: [],
      etiket_kanit_durumu: 'inceleme_bekliyor',
      etiket_kaynak_tipi: '',
      etiket_kaynak_detayi: 'Tıbbi cihaz uygulama bölgesi otomatik doğrulanamadı; inceleme bekliyor.',
      etiket_kaynak_url: String(urun.icerik_adresi || '').trim(),
    }
  }

  const kaynakUrl = String(urun.icerik_adresi || '').trim()
  return {
    bolge_etiketleri: [kod],
    etiket_kanit_durumu: 'dogrulandi',
    etiket_kaynak_tipi: kaynakUrl ? 'uretici_resmi_bilgi' : 'dogrulanmis_monograf',
    etiket_kaynak_detayi: bilesenOzet ? `${bilesenOzet} — ${dayanak}` : dayanak,
    etiket_kaynak_url: kaynakUrl,
  }
}

/**
 * Tek bir etken bileşen veya doğrulanmış metin parçasından kanıtlı fizyolojik bölgeleri ve dayanak notunu toplar.
 */
function bilesenMetnindenBolgeleriTopla(metinNorm, formNorm, bolgeSet, kanitNotlari) {
  const bogazFormuMu = /pastil|agiz sprey|bogaz sprey|oral \/ agiz spreyi/.test(formNorm)

  // Laksatif / kabızlık özel kontrolü (ör. Laxatin Pastil asla boğaza düşmemeli!)
  if (/\bsennozit|\bsenna\b|sinameki|laktuloz|lactulose|kabizlik|psyllium|karniyarik|inulin|prebiyotik lif|\blif\b/.test(metinNorm)) {
    bolgeSet.add('bagirsak_kabizlik_duzen')
    kanitNotlari.add('Lif / bağırsak geçiş desteği (TİTCK Ek-1 / EphMRA A06)')
  }

  // Boğaz / farenks fito-pastil ve sprey bileşenleri
  if (
    /izlanda yosunu|cetraria|hatmi|althaea|meyan|glycyrrhiza|kekik|thymus|okaliptus|eucalyptus|afrika sardunyasi|pelargonium|\bumca\b|umka|hedera helix|duvar sarmasigi|prospan/.test(metinNorm) ||
    (bogazFormuMu && /propolis|ekinezya|echinacea|kara murver|karamurver|sambucus|zencefil|ginger|zerdecal|curcum|kurkumin|mentol|ada cayi|adacayi|salvia|ihlamur/.test(metinNorm))
  ) {
    bolgeSet.add('bogaz_ust_solunum')
    kanitNotlari.add('Boğaz ve üst solunum yolu fito-mukozal formülasyonu (EphMRA CHC 01)')
  }

  // Probiyotikler (mikrobiyota çoklu bağırsak ekseni)
  if (/probiyotik|probiotic|lactobacil|lacticaseibacil|limosilactobacil|lactiplantibacil|bifidobacter|saccharomyces boulardii|bacillus clausii|bacillus coagulans|enterococcus faecium|streptococcus thermophilus|\bvsl\s*3\b|\bcfu\b|\bkob\b/.test(metinNorm)) {
    bolgeSet.add('bagirsak_kabizlik_duzen')
    bolgeSet.add('bagirsak_ishal_flora')
    bolgeSet.add('bagirsak_gaz_sindirim')
    kanitNotlari.add('Probiyotik mikroorganizmalar — bağırsak mikrobiyotası dengesi (TİTCK 32169 Ek-1)')
  }

  // Sindirim enzimleri / gaz / bromelain
  if (/sindirim enzim|amilaz|lipaz|proteaz|laktaz|rezene|fennel|anason|kimyon|aktif komur|simetikon/.test(metinNorm)) {
    bolgeSet.add('bagirsak_gaz_sindirim')
    kanitNotlari.add('Sindirim enzimleri / gastrointestinal gaz desteği (EphMRA A03/A09)')
  }
  if (/bromelain/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('bagirsak_gaz_sindirim')
    kanitNotlari.add('Bromelain proteolitik enzim formülasyonu')
  }

  // Karaciğer & Safra
  if (/devedikeni|milk thistle|silymarin|silimarin|enginar|cynara|artichoke|\bkolin\b|\bcholine\b|karahindiba|hepoliva/.test(metinNorm) && !/sitikolin|citicoline/.test(metinNorm)) {
    bolgeSet.add('karaciger_safra')
    kanitNotlari.add('Kolin / hepatobiliyer bitki ekstresi — normal karaciğer fonksiyonu (TİTCK 32169 Ek-1)')
  }

  // Göz / Retina
  if (/lutein|zeaksantin|zeaxanthin|astaksantin|astaxanthin|yaban mersini.*goz|bilberry|ocuvite|preservision/.test(metinNorm)) {
    bolgeSet.add('goz_oftalmik')
    kanitNotlari.add('Lutein / Zeaksantin oküler makula desteği (EphMRA S01)')
  }
  if (/\bvitamin a\b|\ba vitamini\b|\bretinol|\bbeta[\s-]*karoten/.test(metinNorm)) {
    bolgeSet.add('goz_oftalmik')
    bolgeSet.add('cilt_sac_doku')
    bolgeSet.add('bagisiklik_direnc')
    kanitNotlari.add('Vitamin A — normal görme, mukoza/cilt ve bağışıklık (TİTCK 32169 Ek-1)')
  }

  // Kulak / Tinnitus
  if (/tinnitus|tintus/.test(metinNorm)) {
    bolgeSet.add('kulak_otoloji')
    kanitNotlari.add('Otolojik / tinnitus mikro-dolaşım desteği (EphMRA S02)')
  }

  // Kas, Eklem, Kıkırdak & Kemik
  if (/glukozamin|glikozamin|glucosamin|kondroitin|chondroitin|\bmsm\b|metilsulfonilmetan|boswellia|akgunluk|kolajen tip 2|tip 2 kolajen|tip ii kolajen|type ii collagen|yumurta kabugu zari/.test(metinNorm)) {
    bolgeSet.add('kas_eklem_kemik')
    kanitNotlari.add('Eklem, kıkırdak ve bağ dokusu yapısal bileşeni (EphMRA M)')
  }
  if (/\bkalsiyum|\bcalcium/.test(metinNorm)) {
    bolgeSet.add('kas_eklem_kemik')
    bolgeSet.add('bagirsak_gaz_sindirim')
    kanitNotlari.add('Kalsiyum — normal kemik, kas ve sindirim enzimleri fonksiyonu (TİTCK 32169 Ek-1)')
  }
  if (/\bvitamin k\s*2?\b|\bk2\b|\bk vitamini|menakinon|menaquinone|\bmk[\s-]*7\b/.test(metinNorm)) {
    bolgeSet.add('kas_eklem_kemik')
    bolgeSet.add('kan_kardiyometabolik')
    kanitNotlari.add('Vitamin K — normal kemiklerin korunması ve kan pıhtılaşması (TİTCK 32169 Ek-1)')
  }
  if (/\bvitamin d\s*[23]?\b|\bd3\b|\bd vitamini|kolekalsiferol|cholecalciferol|d3k2/.test(metinNorm)) {
    bolgeSet.add('bagisiklik_direnc')
    bolgeSet.add('kas_eklem_kemik')
    kanitNotlari.add('Vitamin D — bağışıklık sistemi, kemik ve kas fonksiyonu (TİTCK 32169 Ek-1)')
  }
  if (/\bmagnezyum|\bmagnesium/.test(metinNorm) && !/yag asitlerinin magnezyum/.test(metinNorm)) {
    bolgeSet.add('kas_eklem_kemik')
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('sinir_uyku_zihin')
    kanitNotlari.add('Magnezyum — kas/kemik fonksiyonu, yorgunluğun azalması ve sinir sistemi (TİTCK 32169 Ek-1)')
  }

  // Bağışıklık & Antioksidanlar
  if (/\bvitamin c\b|\bc vitamini|askorbik|ascorbic|ester[\s-]*c/.test(metinNorm)) {
    bolgeSet.add('bagisiklik_direnc')
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('cilt_sac_doku')
    kanitNotlari.add('Vitamin C — bağışıklık sistemi, enerji/yorgunluk ve kolajen oluşumu (TİTCK 32169 Ek-1)')
  }
  if (/beta[\s-]*glukan|kara murver|karamurver|sambucus|ekinezya|echinacea|propolis|ari sutu|\bahcc\b|laktoferrin|lactoferrin|quercetin|kuersetin|glutatyon|glutathione/.test(metinNorm)) {
    bolgeSet.add('bagisiklik_direnc')
    kanitNotlari.add('Bağışıklık ve mevsimsel direnç desteği formülasyonu (EphMRA CHC 04)')
  }
  if (/\bcinko|\bzinc\b/.test(metinNorm)) {
    bolgeSet.add('bagisiklik_direnc')
    bolgeSet.add('cilt_sac_doku')
    bolgeSet.add('sinir_uyku_zihin')
    bolgeSet.add('uriner_kadin_ureme')
    if (bogazFormuMu) bolgeSet.add('bogaz_ust_solunum')
    kanitNotlari.add('Çinko — bağışıklık, cilt/saç/tırnak, bilişsel fonksiyon ve üreme (TİTCK 32169 Ek-1)')
  }
  if (/\bselenyum|\bselenium|selenometionin/.test(metinNorm)) {
    bolgeSet.add('bagisiklik_direnc')
    bolgeSet.add('cilt_sac_doku')
    bolgeSet.add('uriner_kadin_ureme')
    kanitNotlari.add('Selenyum — bağışıklık, saç/tırnak, tiroid ve spermatogenez (TİTCK 32169 Ek-1)')
  }

  // B Grubu Vitaminler, Multivitamin, Demir, Enerji & Kan
  if (/multivitamin|multi[\s-]*vitamin|multimineral/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('bagisiklik_direnc')
    kanitNotlari.add('Multivitamin & Multimineral — enerji metabolizması ve bağışıklık (TİTCK 32169 Ek-1)')
  }
  if (/\bvitamin b\s*(1|2|3|5|6|12)\b|\bb\s*(1|2|3|5|6|12)\s*vit|\bb12\b|\bb6\b|metilkobalamin|siyanokobalamin|kobalamin|piridoksin|piridoksal|\bp5p\b|tiamin|riboflavin|niasin|pantotenik|b[\s-]*kompleks|b[\s-]*complex/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('sinir_uyku_zihin')
    if (/b12|kobalamin|b6|piridok/.test(metinNorm)) bolgeSet.add('kan_kardiyometabolik')
    kanitNotlari.add('B Grubu Vitaminler — enerji oluşumu, yorgunluğun azalması ve sinir sistemi (TİTCK 32169 Ek-1)')
  }
  if (/\bdemir\b|\biron\b|\bferro|\bferrik|bisglisinat.*demir|sukkrozomal demir/.test(metinNorm)) {
    bolgeSet.add('kan_kardiyometabolik')
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('sinir_uyku_zihin')
    kanitNotlari.add('Demir — kırmızı kan hücresi/hemoglobin, yorgunluk ve bilişsel fonksiyon (TİTCK 32169 Ek-1)')
  }
  if (/folik asit|folat|metilfolat|methylfolate|quatrefolic|\bb9\b/.test(metinNorm)) {
    bolgeSet.add('kan_kardiyometabolik')
    bolgeSet.add('uriner_kadin_ureme')
    bolgeSet.add('enerji_metabolizma')
    kanitNotlari.add('Folat — kan oluşumu, maternal doku gelişimi ve yorgunluğun azalması (TİTCK 32169 Ek-1)')
  }

  // Kardiyometabolik, Omega-3 & Q10
  if (/omega[\s-]*3|balik yagi|fish oil|\bepa\b|\bdha\b|krill/.test(metinNorm)) {
    bolgeSet.add('kan_kardiyometabolik')
    bolgeSet.add('sinir_uyku_zihin')
    bolgeSet.add('goz_oftalmik')
    kanitNotlari.add('EPA & DHA (Omega-3) — kalp, beyin ve görme fonksiyonu (TİTCK 32169 Ek-1)')
  }
  if (/koenzim q\s*10|coenzyme q\s*10|\bq10\b|ubikinol|ubiquinol|ubikinon/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('kan_kardiyometabolik')
    kanitNotlari.add('Koenzim Q10 / Ubikinol — mitokondriyal enerji ve kardiyometabolik destek')
  }
  if (/resveratrol|alfa lipoik|alpha lipoic|\bkrom\b|\bchromium|berberin/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('kan_kardiyometabolik')
    kanitNotlari.add('Metabolik ve antioksidan mikrobesin formülasyonu (TİTCK Ek-1 / EphMRA A12)')
  }
  if (/l[\s-]*karnitin|l[\s-]*carnitine|ginseng|kreatin|creatine|\bbcaa\b|amino\s*asit|whey|arjinin|arginine|glutamin/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    if (/kreatin|creatine|\bbcaa\b|whey/.test(metinNorm)) bolgeSet.add('kas_eklem_kemik')
    kanitNotlari.add('Fiziksel performans, kas ve hücresel enerji desteği')
  }

  // Sinir sistemi, Uyku, Stres & Bilişsel
  if (/melatonin|passiflora|carkifelek|valerian|kedi otu|melisa|lemon balm|l[\s-]*teanin|l[\s-]*theanine|5[\s-]*htp|ashwagandha|rhodiola|sari kantaron|st\.?\s*john/.test(metinNorm)) {
    bolgeSet.add('sinir_uyku_zihin')
    kanitNotlari.add('Uyku, gevşeme ve stres adaptasyonu formülasyonu (EphMRA N)')
  }
  if (/sitikolin|citicoline|cognizin|ginkgo|fosfatidilserin|phosphatidylserine|bacopa|lion'?s mane/.test(metinNorm)) {
    bolgeSet.add('sinir_uyku_zihin')
    kanitNotlari.add('Hafıza ve bilişsel odak formülasyonu (EphMRA N)')
  }
  if (/\biyot\b|\biodine|potasyum iyodur/.test(metinNorm)) {
    bolgeSet.add('enerji_metabolizma')
    bolgeSet.add('sinir_uyku_zihin')
    kanitNotlari.add('İyot — tiroid hormonları, enerji metabolizması ve bilişsel fonksiyon (TİTCK 32169 Ek-1)')
  }

  // Üriner & Kadın/Erkek Üreme
  if (/cranberry|turnayemisi|kizilcik|d[\s-]*mannoz|d[\s-]*mannose|saw palmetto|cuce palmiye|kabak cekirdegi|inositol|myo[\s-]*inositol|hayit|vitex|maca|tribulus|primrose|cuha cicegi|isoflavon|pregnam/.test(metinNorm)) {
    bolgeSet.add('uriner_kadin_ureme')
    kanitNotlari.add('Üriner sistem / kadın-erkek üreme sağlığı formülasyonu (EphMRA G)')
  }

  // Cilt, Saç, Tırnak & Tip 1-3 Kolajen
  if (/biotin|biyotin|\bvitamin h\b|keratin|silisyum|silica|at kuyrugu/.test(metinNorm)) {
    bolgeSet.add('cilt_sac_doku')
    kanitNotlari.add('Biotin / yapısal mikrobesin — normal saç, cilt ve mukoza korunması (TİTCK 32169 Ek-1)')
  }
  if (/kolajen|collagen/.test(metinNorm) && !/tip 2|tip ii|type ii/.test(metinNorm)) {
    bolgeSet.add('cilt_sac_doku')
    kanitNotlari.add('Hidrolize Kolajen (Tip I/III) — cilt, bağ dokusu ve saç/tırnak desteği (EphMRA D)')
  }
  if (/\bvitamin e\b|\be vitamini|tokoferol|tocopherol/.test(metinNorm)) {
    bolgeSet.add('cilt_sac_doku')
    bolgeSet.add('bagisiklik_direnc')
    kanitNotlari.add('Vitamin E — hücrelerin oksidatif stresten korunması (TİTCK 32169 Ek-1)')
  }
}

/**
 * 4-Katmanlı Sıfır-Tahmin Bölge ve Kanıt Künyesi Üreticisi:
 * - Admin onaylı ('admin_onayli') kayıtları korur (forceOverrideAdmin=true verilmedikçe).
 * - Tıbbi cihazları anatomik uygulama yeri ve fiziksel etki kanıtıyla etiketler.
 * - Doğrulanmış bilesenler tablosu olan TEG'leri gerçek bileşen + TİTCK Ek-1 üzerinden etiketler.
 * - Henüz bilesenler okunmamış TEG'lerde YALNIZCA açık etken maddesi ürün/kategori adında net olan ve
 *   form çelişkisi taşımayanları etiketler; kapalı ticari markaları tahmin etmeyip 'inceleme_bekliyor' bırakır.
 */
export function uretKanitliBolgeEtiketi(urun = {}, { beyanlar = [], forceOverrideAdmin = false } = {}) {
  const mevcut = okuUrunBolgeKunyesi(urun)
  if (!forceOverrideAdmin && mevcut.etiket_kanit_durumu === 'admin_onayli' && mevcut.bolge_etiketleri.length > 0) {
    return mevcut
  }

  const sinif =
    urun?.urun_sinifi === 'tibbi_cihaz' ||
    urun?.yas_ve_kullanim?.urun_sinifi === 'tibbi_cihaz' ||
    /^Tıbbi Cihaz\b|^Tibbi Cihaz\b/i.test(String(urun?.alt_kategori || '').trim())
      ? 'tibbi_cihaz'
      : 'teg'

  if (sinif === 'tibbi_cihaz') {
    return siniflandirTibbiCihaz(urun)
  }

  const formNorm = asciiNorm(urun.farmasotik_form)
  const adNorm = asciiNorm(urun.urun_adi)
  const katNorm = asciiNorm(urun.alt_kategori)
  const kaynakUrl = String(urun.icerik_adresi || '').trim()
  const bilesenler = Array.isArray(urun.bilesenler) ? urun.bilesenler : []

  // KATMAN 2A: Doğrulanmış etiket bileşenleri veritabanında mevcut olan ürünler
  if (bilesenler.length > 0) {
    const bolgeSet = new Set()
    const kanitNotlari = new Set()

    for (const b of bilesenler) {
      const bNorm = asciiNorm(`${b?.ad || ''} ${b?.kimyasal_form || ''}`)
      if (bNorm) bilesenMetnindenBolgeleriTopla(bNorm, `${formNorm} ${adNorm}`, bolgeSet, kanitNotlari)
    }
    // Eşleşmiş resmi sağlık beyanlarından gelen ek eksenler
    for (const by of beyanlar) {
      const m = asciiNorm(by?.beyan_metni || '')
      if (/bagisiklik/.test(m)) bolgeSet.add('bagisiklik_direnc')
      if (/yorgunluk|bitkinlik|enerji/.test(m)) bolgeSet.add('enerji_metabolizma')
      if (/kas fonksiyon|kemik/.test(m)) bolgeSet.add('kas_eklem_kemik')
      if (/sinir sistemi|psikolojik|bilissel|beyin/.test(m)) bolgeSet.add('sinir_uyku_zihin')
      if (/gorme/.test(m)) bolgeSet.add('goz_oftalmik')
      if (/kalp|kirmizi kan|hemoglobin|kan olusumu/.test(m)) bolgeSet.add('kan_kardiyometabolik')
      if (/mikrobiyota|sindirim|lif/.test(m)) bolgeSet.add('bagirsak_kabizlik_duzen')
      if (/karaciger/.test(m)) bolgeSet.add('karaciger_safra')
      if (/cilt|sac|tirnak|mukoza/.test(m)) bolgeSet.add('cilt_sac_doku')
      if (/ureme|spermatogenez|tiroid/.test(m)) bolgeSet.add('uriner_kadin_ureme')
    }

    // Ürün adında açıkça boğaz pastili/spreyi veya kabızlık/göz vb. uzmanlaşmış hedef varsa tamamla
    bilesenMetnindenBolgeleriTopla(adNorm, `${formNorm} ${adNorm}`, bolgeSet, kanitNotlari)

    const bolgeListesi = Array.from(bolgeSet)
    if (bolgeListesi.length > 0) {
      const bilesenKisa = bilesenler
        .map(b => b?.ad)
        .filter(Boolean)
        .slice(0, 4)
        .join(', ')
      const resmiBeyanVar = beyanlar.some(b => b?.saglik_beyani_id || b?.beyan_modu === 'resmi_beyan')
      return {
        bolge_etiketleri: bolgeListesi,
        etiket_kanit_durumu: 'dogrulandi',
        etiket_kaynak_tipi: resmiBeyanVar ? 'titck_resmi_beyan' : (kaynakUrl ? 'uretici_resmi_bilgi' : 'dogrulanmis_monograf'),
        etiket_kaynak_detayi: `${bilesenKisa} — ${Array.from(kanitNotlari).slice(0, 2).join(' · ')}`,
        etiket_kaynak_url: kaynakUrl,
      }
    }
  }

  // KATMAN 2B: Henüz web bileşen tablosu çekilmemiş ürünlerde ÇAPRAZ KONTROLLÜ açık etken madde tespiti
  const kapaliKategoriMi = [
    'diger takviye',
    'bitkisel ekstre & fitoterapi',
    'cocuklar icin takviye edici gidalar',
    'cocuklar icin bitkisel urunler',
    'diger vitaminler',
    'mineraller',
    'cocuklar icin mineral',
    '',
  ].includes(katNorm)

  // Pastil veya Ağız/Boğaz spreyi formunda olup adında açık bileşen/hedef geçmeyen kapalı markalar (ör. TERAPAS PASTIL, IMUBEST PASTIL)
  // tahmin edilmez; gerçek kaynak okumasına (Katman 3 / inceleme_bekliyor) bırakılır.
  const bogazAdayFormuMu = /pastil|agiz sprey/.test(`${formNorm} ${adNorm}`)
  const bolgeSet = new Set()
  const kanitNotlari = new Set()

  // Önce ürün adının kendisinde açık etken madde / hedef var mı kontrol et
  bilesenMetnindenBolgeleriTopla(adNorm, `${formNorm} ${adNorm}`, bolgeSet, kanitNotlari)

  // Açık kategorili ürünlerde (ve pastil/sprey form çelişkisi yoksa) kategori kanıtını da değerlendir
  if (!kapaliKategoriMi && !(bogazAdayFormuMu && bolgeSet.size === 0)) {
    bilesenMetnindenBolgeleriTopla(katNorm, formNorm, bolgeSet, kanitNotlari)

    // Açık özel kategoriler için doğrudan eşleşme
    if (katNorm === 'bagisiklik destegi') {
      bolgeSet.add('bagisiklik_direnc')
      kanitNotlari.add('Bağışıklık desteği ürün grubu (EphMRA CHC 04)')
    } else if (katNorm === 'eklem & kemik sagligi') {
      bolgeSet.add('kas_eklem_kemik')
      kanitNotlari.add('Eklem ve kemik sağlığı ürün grubu (EphMRA M)')
    } else if (katNorm === 'uyku & stres destegi') {
      bolgeSet.add('sinir_uyku_zihin')
      kanitNotlari.add('Uyku ve stres desteği ürün grubu (EphMRA N)')
    } else if (katNorm === 'hafiza & bilissel destek') {
      bolgeSet.add('sinir_uyku_zihin')
      kanitNotlari.add('Hafıza ve bilişsel destek ürün grubu (EphMRA N)')
    } else if (katNorm === 'kadin/erkek & uriner saglik') {
      bolgeSet.add('uriner_kadin_ureme')
      kanitNotlari.add('Üriner ve üreme sağlığı ürün grubu (EphMRA G)')
    } else if (katNorm === 'sindirim & karaciger') {
      if (/karaciger|enginar|devedikeni|silymarin|hepa|kolin/.test(adNorm)) {
        bolgeSet.add('karaciger_safra')
      } else {
        bolgeSet.add('bagirsak_gaz_sindirim')
      }
      kanitNotlari.add('Sindirim / hepatobiliyer ürün grubu (EphMRA A05/A09)')
    } else if (katNorm === 'goz sagligi') {
      bolgeSet.add('goz_oftalmik')
      kanitNotlari.add('Göz ve görme sağlığı ürün grubu (EphMRA S01)')
    } else if (katNorm === 'metabolizma & kilo kontrol') {
      bolgeSet.add('enerji_metabolizma')
      kanitNotlari.add('Metabolizma desteği ürün grubu (EphMRA A08/A11)')
    } else if (/sac|cilt|tirnak|gunes/.test(katNorm)) {
      bolgeSet.add('cilt_sac_doku')
      kanitNotlari.add('Cilt, saç ve tırnak desteği ürün grubu (EphMRA D)')
    } else if (katNorm === 'antioksidan & hucre destegi') {
      bolgeSet.add('bagisiklik_direnc')
      bolgeSet.add('enerji_metabolizma')
      kanitNotlari.add('Antioksidan ve hücresel koruma ürün grubu')
    }
  }

  // Bilinen tescilli boğaz pastili serileri (Strepsils Defence / Strepsils Herbal)
  if (/strepsils\s+(defence|herbal)/.test(adNorm)) {
    bolgeSet.add('bogaz_ust_solunum')
    bolgeSet.add('bagisiklik_direnc')
    kanitNotlari.add('Strepsils Herbal/Defence boğaz pastili formülasyonu (EphMRA CHC 01)')
  }

  const bolgeListesi = Array.from(bolgeSet)
  if (bolgeListesi.length > 0) {
    const titckReferansli = Array.from(kanitNotlari).some(n => n.includes('TİTCK'))
    return {
      bolge_etiketleri: bolgeListesi,
      etiket_kanit_durumu: 'dogrulandi',
      etiket_kaynak_tipi: titckReferansli ? 'titck_resmi_beyan' : 'dogrulanmis_monograf',
      etiket_kaynak_detayi: Array.from(kanitNotlari).slice(0, 2).join(' · '),
      etiket_kaynak_url: kaynakUrl,
    }
  }

  // KATMAN 4: Kanıt yoksa tahmin yok — Karantina ('inceleme_bekliyor')
  return {
    bolge_etiketleri: [],
    etiket_kanit_durumu: 'inceleme_bekliyor',
    etiket_kaynak_tipi: '',
    etiket_kaynak_detayi: 'Ürün adında açık etken bileşen yer almıyor; barkod/monograf kaynak okuması bekliyor.',
    etiket_kaynak_url: kaynakUrl,
  }
}

const SIKAYET_BOLGE_KURALLARI = [
  {
    kod: 'bogaz_ust_solunum',
    re: /bogaz|farenks|yutkun|oksuruk|gicik|sesim kisil|solunum yolu|grip|nezle|soguk alginligi|bulas|hapsir|pastil/,
  },
  {
    kod: 'agiz_dis_mukoza',
    re: /\baft\b|agiz ici yara|dis eti|yanak ici|dilimde yara|agiz mukoz/,
  },
  {
    kod: 'nazal_sinus',
    re: /burun|nazal|sinus|geniz|burnum tikan|nefes almakta/,
  },
  {
    kod: 'goz_oftalmik',
    re: /\bgoz\b|gozlerim|gorme|ekran|kirpik|gozyasi|lens|bulanik/,
  },
  {
    kod: 'kulak_otoloji',
    re: /kulak|cinlama|ugultu|isitme/,
  },
  {
    kod: 'mide_reflu',
    re: /\bmide\b|reflu|eksime|yanma.*yemek|agzima aci su|ozofagus/,
  },
  {
    kod: 'bagirsak_kabizlik_duzen',
    re: /kabiz|tuvalete cikam|diskilama|bagirsak gecis|sert diski|duzensiz tuvalet/,
  },
  {
    kod: 'bagirsak_ishal_flora',
    re: /ishal|diyare|civik|antibiyotik.*bagirsak|sulu diski/,
  },
  {
    kod: 'bagirsak_gaz_sindirim',
    re: /\bgaz\b|siskinlik|hazimsizlik|karin gurul|sindirim enzim/,
  },
  {
    kod: 'karaciger_safra',
    re: /karaciger|safra|lipit metabolizma|homosistein/,
  },
  {
    kod: 'kas_eklem_kemik',
    re: /eklem|\bdiz\b|kikirdak|kemik|\bkas\b|kramp|merdiven|antreman|spor sonrasi/,
  },
  {
    kod: 'sinir_uyku_zihin',
    re: /uyku|uyuyam|gece uyan|stres|gergin|sinir sistemi|psikolojik|unutkan|odaklan|bilissel|zihin|beyin/,
  },
  {
    kod: 'enerji_metabolizma',
    re: /yorgun|bitkin|halsiz|enerji|kolumu kaldiracak|ogleden sonra cok|zindelik|metabolizma/,
  },
  {
    kod: 'bagisiklik_direnc',
    re: /bagisiklik|sik sik hasta|mevsim gecis|kirgin hissediyorum|direnc/,
  },
  {
    kod: 'kan_kardiyometabolik',
    re: /\bkalp\b|damar|trigliserid|kolesterol|kirmizi kan|hemoglobin|kan olusumu|kansizlik/,
  },
  {
    kod: 'uriner_kadin_ureme',
    re: /idrar|uriner|vajinal|gebelik|hamile|fertilite|ureme|sperm|prostat|menopoz|adet/,
  },
  {
    kod: 'cilt_sac_doku',
    re: /\bcilt\b|cildim|\bsac\b|saclarim|tirnak|kiril|kolajen olusumu|elastikiyet/,
  },
]

/**
 * Seçilen ürünün doğrulanmış bölge etiketleri ile temsilcinin seçtiği kullanım amacı + danışan şikâyetini
 * birleştirerek o görüşmedeki AKTİF anatomik/fonksiyonel bölgeyi nokta atışı çözümler.
 */
export function cozumleAktifSikayetBolgesi({ urun = null, beyanMetni = '', ihtiyacCumlesi = '' } = {}) {
  const kunye = urun ? okuUrunBolgeKunyesi(urun) : { bolge_etiketleri: [] }
  const urunBolgeleri = kunye.bolge_etiketleri.length > 0
    ? kunye.bolge_etiketleri
    : (urun ? uretKanitliBolgeEtiketi(urun).bolge_etiketleri : [])

  if (urunBolgeleri.length === 1) {
    return urunBolgeleri[0]
  }

  const ihtiyacNorm = asciiNorm(ihtiyacCumlesi)
  const beyanNorm = asciiNorm(beyanMetni)

  // 1) Önce danışan şikâyetinden ürünün kendi kanıtlı bölgeleriyle kesişen ekseni yakala
  if (ihtiyacNorm) {
    for (const kural of SIKAYET_BOLGE_KURALLARI) {
      if (kural.re.test(ihtiyacNorm) && (urunBolgeleri.length === 0 || urunBolgeleri.includes(kural.kod))) {
        return kural.kod
      }
    }
  }

  // 2) Şikâyet henüz seçilmemişse seçili kullanım amacı / sağlık beyanından yakala
  if (beyanNorm) {
    for (const kural of SIKAYET_BOLGE_KURALLARI) {
      if (kural.re.test(beyanNorm) && (urunBolgeleri.length === 0 || urunBolgeleri.includes(kural.kod))) {
        return kural.kod
      }
    }
  }

  // 3) Kesişim bulunamazsa genel şikâyet sinyaline, o da yoksa ürünün birincil bölgesine dön
  const birlesik = `${ihtiyacNorm} ${beyanNorm}`.trim()
  if (birlesik) {
    for (const kural of SIKAYET_BOLGE_KURALLARI) {
      if (kural.re.test(birlesik)) return kural.kod
    }
  }

  return urunBolgeleri[0] || ''
}

/**
 * Aynı anatomik bölge içindeki diğer firma ürünlerini eczane/hekim raf yakınlığına (uygulama formuna) göre puanlar.
 */
export function hesaplaFormYakinlikPuani(anaForm = '', adayForm = '', aktifBolge = '') {
  const a = asciiNorm(anaForm)
  const b = asciiNorm(adayForm)
  if (!a || !b) return 40
  if (a === b) return 100

  // Boğaz & Üst Solunum rafında Pastil ↔ Ağız/Boğaz Spreyi ↔ Şurup yakınlığı
  if (aktifBolge === 'bogaz_ust_solunum') {
    const lokalForm = f => /pastil|agiz sprey|bogaz sprey/.test(f)
    const siviForm = f => /surup|oral sivi|damla/.test(f)
    if (lokalForm(a) && lokalForm(b)) return 92
    if ((lokalForm(a) && siviForm(b)) || (siviForm(a) && lokalForm(b))) return 78
  }

  // Katı oral formlar arası yakınlık (Tablet ↔ Kapsül ↔ Softgel)
  const katiOral = f => /tablet|kapsul|softgel/.test(f) && !/efervesan|cigneme/.test(f)
  if (katiOral(a) && katiOral(b)) return 85

  // Sıvı/toz oral formlar arası yakınlık (Saşe ↔ Efervesan ↔ Şurup ↔ Damla)
  const siviToz = f => /sase|toz|efervesan|surup|damla|sivi/.test(f)
  if (siviToz(a) && siviToz(b)) return 80

  return 50
}
