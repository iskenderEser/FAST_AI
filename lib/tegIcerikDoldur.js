import { supabase } from './supabase.js'
import { tegIcerikOku, tegBilesenNorm } from './tegIcerikClient.js'
import { cozumleUrunSinifi } from './tibbiCihazHelper.js'
import { uretKanitliBolgeEtiketi, okuUrunBolgeKunyesi } from './tegBolgeTaksonomisi.js'

const TEG_ALANLARI =
  'id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, kategori_kaynagi, firma_kaynagi, veri_kaynagi, barkod_uyarisi, mevzuat_uyarisi, farmasotik_form, icerik_adresi, bilesenler, ozellikler, yas_ve_kullanim, aktif, updated_at'

const suruyorId = new Map()

function tegIcerikHazirMi(urun) {
  return Array.isArray(urun?.bilesenler) && urun.bilesenler.length > 0
}

function birimDonustur(miktar, kaynakBirim, hedefBirim) {
  if (miktar === null || miktar === undefined || !Number.isFinite(Number(miktar))) return null
  const val = Number(miktar)
  const kb = String(kaynakBirim || '').toLowerCase().replace('mcg', 'µg').replace('ug', 'µg').trim()
  const hb = String(hedefBirim || '').toLowerCase().replace('mcg', 'µg').replace('ug', 'µg').trim()

  if (!kb || !hb || kb === hb) return val
  if (kb === 'iu' && hb === 'µg') return Number((val * 0.025).toFixed(3)) // Vitamin D: 1 IU = 0.025 µg
  if (kb === 'mg' && hb === 'µg') return val * 1000
  if (kb === 'µg' && hb === 'mg') return val / 1000
  if (kb === 'g' && hb === 'mg') return val * 1000
  if (kb === 'mg' && hb === 'g') return val / 1000
  return null
}

function probiyotikCfuHesapla(miktar, birim = '') {
  if (miktar === null || miktar === undefined || !Number.isFinite(Number(miktar))) return null
  const val = Number(miktar)
  const b = String(birim || '').toLocaleLowerCase('tr-TR')
  if (/milyar|billion|10\^9|x10\s*9/.test(b)) return val * 1e9
  if (/milyon|million|10\^6|x10\s*6/.test(b)) return val * 1e6
  // Etikette "10" yazılıp birim sadece "CFU/kob" bırakılmışsa gerçek sayı; >=1e6 ise doğrudan CFU
  if (val >= 1e6) return val
  return null
}

export function olusturTibbiCihazVarsayilanAmac(urun = {}) {
  const bilesenAdlari = (Array.isArray(urun.bilesenler) ? urun.bilesenler : [])
    .map(b => String(b?.ad || '').trim())
    .filter(Boolean)
    .slice(0, 2)
  const bilesenOzet = bilesenAdlari.length > 0 ? bilesenAdlari.join(' ve ') : (urun.marka || 'Fiziksel bariyer')
  const mekanizma = String(urun.yas_ve_kullanim?.etki_mekanizmasi || '').trim()
  const pozoloji = urun.yas_ve_kullanim?.gunluk_doz || 'Kullanım kılavuzunda belirtilen günlük doz esas alınır.'

  const metin = mekanizma
    ? `${bilesenOzet} içeriğiyle fiziksel/mekanik koruma ve semptom yatıştırma desteği (${mekanizma.replace(/\.$/, '')})`
    : `${bilesenOzet} içeriğiyle hedef uygulama bölgesinde fiziksel/mekanik bariyer ve koruma desteği`

  return [
    {
      id: 'ifu_1',
      sira: 1,
      saglik_beyani_id: null,
      beyan_metni: metin,
      beyan_modu: 'ifu_kullanim_amaci',
      pozoloji,
    },
  ]
}

/**
 * Resmi TİTCK Ek-1/Ek-2 sağlık beyanı bulunmayan saf formülasyon ürünleri (örn. %100 Saf Kolajen,
 * Saf Koenzim Q10, Saf Propolis/Kurkumin/Kara Mürver/Ginkgo, Saf Glukozamin, Amino Asit) için
 * sahte sağlık beyanı UYDURMADAN mevzuata uygun formülasyon tanıtım odağı üretir.
 */
export function olusturFormulasyonOdagiSecenekleri(urun = {}) {
  const bilesenAdlari = (Array.isArray(urun.bilesenler) ? urun.bilesenler : [])
    .map(b => String(b?.ad || '').trim())
    .filter(Boolean)
    .slice(0, 3)

  const kat = String(urun.alt_kategori || '').trim()
  const bilesenOzet = bilesenAdlari.length > 0 ? bilesenAdlari.join(' + ') : (urun.marka || 'Takviye')
  const pozoloji = urun.yas_ve_kullanim?.gunluk_doz || 'Etiket üzerinde belirtilen günlük alım dozu esas alınır.'

  const secenekler = []
  if (/kolajen/i.test(`${kat} ${bilesenOzet}`)) {
    secenekler.push('Sağlık beyansız saf kolajen peptit formülasyonu ve günlük beslenme rutini desteği')
  } else if (/koenzim|q10|ubikinol|antioksidan|glutatyon|alfa lipoik|resveratrol/i.test(`${kat} ${bilesenOzet}`)) {
    secenekler.push(`Sağlık beyansız ${bilesenOzet} formülasyonu ve günlük takviye rutini desteği`)
  } else if (/eklem|glukozamin|kondroitin|msm|boswellia/i.test(`${kat} ${bilesenOzet}`)) {
    secenekler.push(`Sağlık beyansız ${bilesenOzet} formülasyonu ve yetişkin günlük takviye desteği`)
  } else if (/bitkisel|fitoterapi|bagisiklik|propolis|sambuc|murver|kurkumin|ginkgo|ginseng|bromelain/i.test(`${kat} ${bilesenOzet}`)) {
    secenekler.push(`Sağlık beyansız standardize ${bilesenOzet} formülasyonu ve günlük takviye desteği`)
  } else if (/sporcu|amino|protein|whey|bcaa|karnitin|arjinin|glutamin/i.test(`${kat} ${bilesenOzet}`)) {
    secenekler.push(`Sağlık beyansız ${bilesenOzet} sporcu/amino asit formülasyonu ve günlük beslenme desteği`)
  } else {
    secenekler.push(`Sağlık beyansız ${bilesenOzet} etiket formülasyonu ve günlük takviye desteği`)
  }

  return secenekler.map((metin, idx) => ({
    id: `form_${idx + 1}`,
    sira: idx + 1,
    saglik_beyani_id: null,
    beyan_metni: metin,
    beyan_modu: 'formulasyon_odagi',
    pozoloji,
  }))
}

/**
 * Okunan bileşenleri DB'deki resmi teg_saglik_beyanlari ve teg_kisitli_maddeler ile deterministik eşleştirir.
 */
export function eslestirMevzuatVeBeyanlar({ bilesenler = [], saglikBeyanlari = [], kisitliMaddeler = [], gunlukDoz = '' }) {
  const normSet = new Set()
  const bilesenByNorm = new Map()

  for (const b of bilesenler) {
    const norm = b.bilesen_norm || tegBilesenNorm(b.ad, b.kimyasal_form)
    if (!norm) continue
    normSet.add(norm)
    if (!bilesenByNorm.has(norm)) bilesenByNorm.set(norm, [])
    bilesenByNorm.get(norm).push(b)
  }

  // Eğer hem EPA hem DHA ayrı ayrı gelmişse "epa-dha" kalp beyanını da aç
  if (normSet.has('epa') && normSet.has('dha')) {
    normSet.add('epa-dha')
  }

  const kmMap = new Map()
  for (const km of kisitliMaddeler) {
    if (km.aktif) kmMap.set(km.bilesen_norm, km)
  }

  // 1) TİTCK resmi sağlık beyanları (her beyan ayrı satır; birleştirilmez + nicel eşikler doğrulanır)
  const eslesenBeyanlar = []
  const gorulenMetin = new Set()
  for (const sb of saglikBeyanlari) {
    if (!sb.aktif) continue
    if (!normSet.has(sb.bilesen_norm)) continue
    if (gorulenMetin.has(sb.beyan_metni)) continue

    const ilgiliBilesenler =
      sb.bilesen_norm === 'epa-dha'
        ? [
            ...(bilesenByNorm.get('epa-dha') || []),
            ...(bilesenByNorm.get('epa') || []),
            ...(bilesenByNorm.get('dha') || []),
          ]
        : (bilesenByNorm.get(sb.bilesen_norm) || [])

    // A) %15 BRD kaynak koşulu (etikette %BRD yazmıyorsa bileşenin mg/µg miktarından BRD hesaplanır)
    if (sb.min_brd_yuzde) {
      const kmRef = kmMap.get(sb.bilesen_norm)
      const hesaplananBrdler = ilgiliBilesenler
        .map(b => {
          if (typeof b.brd_yuzde === 'number' && Number.isFinite(b.brd_yuzde)) return b.brd_yuzde
          if (kmRef?.brd_4_ustu && kmRef?.brd_birim && b.miktar !== null && b.miktar !== undefined) {
            const m = birimDonustur(b.miktar, b.birim, kmRef.brd_birim)
            if (m !== null && Number(kmRef.brd_4_ustu) > 0) {
              return (m / Number(kmRef.brd_4_ustu)) * 100
            }
          }
          return null
        })
        .filter(v => v !== null)

      if (hesaplananBrdler.length > 0 && Math.max(...hesaplananBrdler) < Number(sb.min_brd_yuzde)) {
        continue
      }
    }

    // B) Özel nicel miktar koşulları (EPA+DHA >= 250 mg, DHA >= 250 mg, Kolin >= 82.5 mg, Kreatin >= 3000 mg, Probiyotik >= 10^8 CFU)
    const miktarNotu = String(sb.min_miktar_notu || '')
    const minMgMatch = miktarNotu.match(/min_mg:(\d+(?:\.\d+)?)/)
    if (minMgMatch) {
      const hedefMg = Number(minMgMatch[1])
      const mgDegerler = ilgiliBilesenler
        .map(b => birimDonustur(b.miktar, b.birim || 'mg', 'mg'))
        .filter(v => v !== null)
      if (mgDegerler.length > 0) {
        const toplamMg = sb.bilesen_norm === 'epa-dha'
          ? mgDegerler.reduce((a, c) => a + c, 0)
          : Math.max(...mgDegerler)
        if (toplamMg < hedefMg) continue
      }
    }

    const minCfuMatch = miktarNotu.match(/min_cfu:(\d+)/)
    if (minCfuMatch) {
      const hedefCfu = Number(minCfuMatch[1])
      const cfuDegerler = ilgiliBilesenler
        .map(b => probiyotikCfuHesapla(b.miktar, b.birim))
        .filter(v => v !== null)
      if (cfuDegerler.length > 0 && Math.max(...cfuDegerler) < hedefCfu) {
        continue
      }
    }

    gorulenMetin.add(sb.beyan_metni)
    eslesenBeyanlar.push({
      saglik_beyani_id: sb.id,
      beyan_metni: sb.beyan_metni,
      beyan_modu: 'resmi_beyan',
      pozoloji: gunlukDoz || 'Etiket üzerinde belirtilen günlük alım dozu esas alınır.',
    })
  }

  // 2) Tarım Bakanlığı günlük üst limitler ve özel statü uyarıları
  const mevzuatKontrolleri = []
  const bulunanUyarilar = []

  for (const norm of normSet) {
    const km = kmMap.get(norm)
    if (!km) continue

    const ilgili = bilesenByNorm.get(norm) || []
    const ilkBilesen = ilgili[0]
    const donusenMiktar =
      ilkBilesen && km.limit_birim
        ? birimDonustur(ilkBilesen.miktar, ilkBilesen.birim, km.limit_birim)
        : null

    let asimNotu = ''
    if (donusenMiktar !== null && km.max_11_ustu !== null && donusenMiktar > Number(km.max_11_ustu)) {
      asimNotu = `Günlük porsiyon (${donusenMiktar} ${km.limit_birim}) 11+ yaş TEG üst limitini (${km.max_11_ustu} ${km.limit_birim}) aşıyor.`
    } else if (donusenMiktar !== null && km.max_4_10_yas !== null && donusenMiktar > Number(km.max_4_10_yas)) {
      asimNotu = `4–10 yaş üst limiti (${km.max_4_10_yas} ${km.limit_birim}) aşıldığı için 11 yaş ve üzeri için değerlendirilir.`
    }

    if (km.durum === 'teg_kapsam_disi' && km.uyari_metni) {
      bulunanUyarilar.push(km.uyari_metni)
    } else if (km.durum === 'kosullu' && km.uyari_metni && km.yas_alt_siniri && km.yas_alt_siniri >= 18) {
      bulunanUyarilar.push(km.uyari_metni)
    }

    if (km.durum !== 'izinli' || asimNotu || km.yas_alt_siniri > 4) {
      mevzuatKontrolleri.push({
        bilesen: km.bilesen_adi,
        durum: km.durum,
        yas_alt_siniri: km.yas_alt_siniri,
        max_4_10_yas: km.max_4_10_yas,
        max_11_ustu: km.max_11_ustu,
        limit_birim: km.limit_birim,
        uyari: asimNotu || km.uyari_metni || '',
      })
    }
  }

  return {
    eslesenBeyanlar,
    mevzuatKontrolleri,
    ekMevzuatUyarisi: Array.from(new Set(bulunanUyarilar)).join(' | '),
  }
}

async function getirTegBeyanlari(tegUrunId) {
  const { data, error } = await supabase
    .from('teg_urun_beyanlari')
    .select('id, sira, saglik_beyani_id, beyan_metni, pozoloji')
    .eq('teg_urun_id', tegUrunId)
    .order('sira', { ascending: true })
  if (error) return []
  return data || []
}

async function calistirTegOkuma(urun, { yenidenOku = false } = {}) {
  const sinif = cozumleUrunSinifi(urun)
  let okunan = null
  let kardesBeyanlar = []

  // Test klonu (TEST-<barkod>) veya aynı barkodun asıl katalog kaydı daha önce okunmuşsa 0 token ile miras al
  if (!yenidenOku && urun.barkod) {
    const safBarkod = String(urun.barkod).replace(/^TEST-/i, '').trim()
    const kardesBarkod = /^TEST-/i.test(urun.barkod) ? safBarkod : `TEST-${safBarkod}`
    const { data: kardes } = await supabase
      .from('teg_urunler')
      .select('id, bilesenler, ozellikler, yas_ve_kullanim, icerik_adresi, farmasotik_form')
      .eq('barkod', kardesBarkod)
      .maybeSingle()

    if (kardes && Array.isArray(kardes.bilesenler) && kardes.bilesenler.length > 0) {
      kardesBeyanlar = await getirTegBeyanlari(kardes.id)
      okunan = {
        kaynak: kardes.icerik_adresi || '',
        form: kardes.farmasotik_form || urun.farmasotik_form || '',
        etki_mekanizmasi: kardes.yas_ve_kullanim?.etki_mekanizmasi || '',
        kullanim_amaclari: kardesBeyanlar.map(b => b.beyan_metni).filter(Boolean),
        bilesenler: kardes.bilesenler,
        ozellikler: Array.isArray(kardes.ozellikler) ? kardes.ozellikler : [],
        yas_ve_kullanim: kardes.yas_ve_kullanim || {},
      }
    }
  }

  if (!okunan) {
    okunan = await tegIcerikOku({
      barkod: urun.barkod,
      urun_adi: urun.urun_adi,
      marka: urun.marka,
      ana_firma: urun.ana_firma,
      farmasotik_form: urun.farmasotik_form,
      urun_sinifi: sinif,
      yenidenOku,
    })
  }

  if (!okunan) {
    const mevcutBeyanlar = await getirTegBeyanlari(urun.id)
    return {
      bulundu: false,
      kaynak: 'bulunamadi',
      urun: {
        ...urun,
        urun_sinifi: sinif,
        etki_mekanizmasi: urun.yas_ve_kullanim?.etki_mekanizmasi || '',
        beyanlar: mevcutBeyanlar.map(b => ({
          ...b,
          beyan_modu: sinif === 'tibbi_cihaz' ? 'ifu_kullanim_amaci' : 'resmi_beyan',
        })),
        icerik_hazir: tegIcerikHazirMi(urun),
        icerik_bulunamadi: true,
      },
    }
  }

  // A) TIBBİ CİHAZ (IFU & Fiziksel/Mekanik Bariyer Modu)
  if (sinif === 'tibbi_cihaz') {
    const gunlukDoz = okunan.yas_ve_kullanim?.gunluk_doz || ''
    const etkiMekanizmasi = okunan.etki_mekanizmasi || urun.yas_ve_kullanim?.etki_mekanizmasi || ''
    const mevcutKunye = okuUrunBolgeKunyesi(urun)
    const adayUrunTc = {
      ...urun,
      farmasotik_form: urun.farmasotik_form || okunan.form || '',
      icerik_adresi: okunan.kaynak,
      bilesenler: okunan.bilesenler,
    }
    const tcKunye =
      mevcutKunye.etiket_kanit_durumu === 'admin_onayli' && mevcutKunye.bolge_etiketleri.length > 0
        ? mevcutKunye
        : uretKanitliBolgeEtiketi(adayUrunTc)

    const guncelAlanlar = {
      farmasotik_form: urun.farmasotik_form || okunan.form || '',
      icerik_adresi: okunan.kaynak,
      bilesenler: okunan.bilesenler,
      ozellikler: okunan.ozellikler,
      yas_ve_kullanim: {
        ...(urun.yas_ve_kullanim || {}),
        ...okunan.yas_ve_kullanim,
        urun_sinifi: 'tibbi_cihaz',
        etki_mekanizmasi: etkiMekanizmasi,
        mevzuat_kontrolleri: [],
        bolge_etiketleri: tcKunye.bolge_etiketleri,
        etiket_kanit_durumu: tcKunye.etiket_kanit_durumu,
        etiket_kaynak_tipi: tcKunye.etiket_kaynak_tipi,
        etiket_kaynak_detayi: tcKunye.etiket_kaynak_detayi,
        etiket_kaynak_url: tcKunye.etiket_kaynak_url || okunan.kaynak || '',
        etiket_guncelleme: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    }

    const { data: guncellenen, error: tcUpErr } = await supabase
      .from('teg_urunler')
      .update(guncelAlanlar)
      .eq('id', urun.id)
      .select(TEG_ALANLARI)
      .single()
    if (tcUpErr) throw tcUpErr

    const amacListesi = Array.isArray(okunan.kullanim_amaclari) && okunan.kullanim_amaclari.length > 0
      ? okunan.kullanim_amaclari
      : olusturTibbiCihazVarsayilanAmac(guncellenen).map(x => x.beyan_metni)

    await supabase.from('teg_urun_beyanlari').delete().eq('teg_urun_id', urun.id)
    if (amacListesi.length > 0) {
      const tcSatirlar = amacListesi.slice(0, 6).map((metin, idx) => ({
        teg_urun_id: urun.id,
        sira: idx + 1,
        saglik_beyani_id: null,
        beyan_metni: metin,
        pozoloji: gunlukDoz || 'Kullanım kılavuzunda belirtilen günlük doz esas alınır.',
      }))
      const { error: tcInsErr } = await supabase.from('teg_urun_beyanlari').insert(tcSatirlar)
      if (tcInsErr) throw tcInsErr
    }

    const dbAmaclar = await getirTegBeyanlari(urun.id)
    const sonAmaclar = dbAmaclar.length > 0
      ? dbAmaclar.map(b => ({ ...b, beyan_modu: 'ifu_kullanim_amaci' }))
      : olusturTibbiCihazVarsayilanAmac(guncellenen)

    return {
      bulundu: true,
      kaynak: 'web',
      urun: {
        ...guncellenen,
        urun_sinifi: 'tibbi_cihaz',
        etki_mekanizmasi: etkiMekanizmasi,
        beyanlar: sonAmaclar,
        resmi_beyan_sayisi: dbAmaclar.length,
        icerik_hazir: true,
        bilesen_sayisi: Array.isArray(guncellenen.bilesenler) ? guncellenen.bilesenler.length : 0,
        ozellik_sayisi: Array.isArray(guncellenen.ozellikler) ? guncellenen.ozellikler.length : 0,
      },
    }
  }

  // B) TAKVİYE EDİCİ GIDA (%BRD & TİTCK Ek-1/Ek-2 Sağlık Beyanı Modu)

  const [{ data: saglikBeyanlari }, { data: kisitliMaddeler }] = await Promise.all([
    supabase.from('teg_saglik_beyanlari').select('*').eq('aktif', true),
    supabase.from('teg_kisitli_maddeler').select('*').eq('aktif', true),
  ])

  const { eslesenBeyanlar, mevzuatKontrolleri, ekMevzuatUyarisi } = eslestirMevzuatVeBeyanlar({
    bilesenler: okunan.bilesenler,
    saglikBeyanlari: saglikBeyanlari || [],
    kisitliMaddeler: kisitliMaddeler || [],
    gunlukDoz: okunan.yas_ve_kullanim?.gunluk_doz || '',
  })

  const birlesikUyarilar = [urun.mevzuat_uyarisi, ekMevzuatUyarisi]
    .filter(Boolean)
    .flatMap(s => String(s).split('|').map(x => x.trim()).filter(Boolean))
  const tekilUyarilar = Array.from(new Set(birlesikUyarilar)).join(' | ')

  const mevcutKunye = okuUrunBolgeKunyesi(urun)
  const adayUrunTeg = {
    ...urun,
    farmasotik_form: urun.farmasotik_form || okunan.form || '',
    icerik_adresi: okunan.kaynak,
    bilesenler: okunan.bilesenler,
  }
  const tegKunye =
    mevcutKunye.etiket_kanit_durumu === 'admin_onayli' && mevcutKunye.bolge_etiketleri.length > 0
      ? mevcutKunye
      : uretKanitliBolgeEtiketi(adayUrunTeg, { beyanlar: eslesenBeyanlar })

  const guncelAlanlar = {
    farmasotik_form: urun.farmasotik_form || okunan.form || '',
    icerik_adresi: okunan.kaynak,
    bilesenler: okunan.bilesenler,
    ozellikler: okunan.ozellikler,
    yas_ve_kullanim: {
      ...(urun.yas_ve_kullanim || {}),
      ...okunan.yas_ve_kullanim,
      mevzuat_kontrolleri: mevzuatKontrolleri,
      bolge_etiketleri: tegKunye.bolge_etiketleri,
      etiket_kanit_durumu: tegKunye.etiket_kanit_durumu,
      etiket_kaynak_tipi: tegKunye.etiket_kaynak_tipi,
      etiket_kaynak_detayi: tegKunye.etiket_kaynak_detayi,
      etiket_kaynak_url: tegKunye.etiket_kaynak_url || okunan.kaynak || '',
      etiket_guncelleme: new Date().toISOString(),
    },
    mevzuat_uyarisi: tekilUyarilar,
    updated_at: new Date().toISOString(),
  }

  const { data: guncellenen, error } = await supabase
    .from('teg_urunler')
    .update(guncelAlanlar)
    .eq('id', urun.id)
    .select(TEG_ALANLARI)
    .single()
  if (error) throw error

  // Resmi beyan eşleşmelerini yenile
  await supabase.from('teg_urun_beyanlari').delete().eq('teg_urun_id', urun.id)
  if (eslesenBeyanlar.length > 0) {
    const satirlar = eslesenBeyanlar.map((b, idx) => ({
      teg_urun_id: urun.id,
      sira: idx + 1,
      saglik_beyani_id: b.saglik_beyani_id,
      beyan_metni: b.beyan_metni,
      pozoloji: b.pozoloji,
    }))
    const { error: insErr } = await supabase.from('teg_urun_beyanlari').insert(satirlar)
    if (insErr) throw insErr
  }

  const beyanlar = await getirTegBeyanlari(urun.id)
  const sonBeyanlar = beyanlar.length > 0
    ? beyanlar.map(b => ({ ...b, beyan_modu: 'resmi_beyan' }))
    : olusturFormulasyonOdagiSecenekleri(guncellenen)
  return {
    bulundu: true,
    kaynak: 'web',
    urun: {
      ...guncellenen,
      urun_sinifi: 'teg',
      etki_mekanizmasi: '',
      beyanlar: sonBeyanlar,
      resmi_beyan_sayisi: beyanlar.length,
      icerik_hazir: true,
      bilesen_sayisi: Array.isArray(guncellenen.bilesenler) ? guncellenen.bilesenler.length : 0,
      ozellik_sayisi: Array.isArray(guncellenen.ozellikler) ? guncellenen.ozellikler.length : 0,
    },
  }
}

/**
 * ID'ye göre TEG veya Tıbbi Cihaz ürününün içerik/IFU kartını getirir; DB'de boşsa bir kez açık kaynaktan okuyup kalıcı kaydeder.
 */
export async function tegUrunIcerikDoldur(tegUrunId, { yenidenOku = false, yalnizOku = false } = {}) {
  if (!tegUrunId) return null

  const { data: urun, error } = await supabase
    .from('teg_urunler')
    .select(TEG_ALANLARI)
    .eq('id', tegUrunId)
    .single()

  if (error || !urun) return null

  const sinif = cozumleUrunSinifi(urun)
  const mevcutBeyanlar = await getirTegBeyanlari(urun.id)
  const hazir = tegIcerikHazirMi(urun)

  if (yalnizOku || (hazir && !yenidenOku)) {
    const beyanModu = sinif === 'tibbi_cihaz' ? 'ifu_kullanim_amaci' : 'resmi_beyan'
    const sonBeyanlar = mevcutBeyanlar.length > 0
      ? mevcutBeyanlar.map(b => ({ ...b, beyan_modu: beyanModu }))
      : (hazir
          ? (sinif === 'tibbi_cihaz'
              ? olusturTibbiCihazVarsayilanAmac(urun)
              : olusturFormulasyonOdagiSecenekleri(urun))
          : [])
    return {
      bulundu: hazir,
      kaynak: 'db',
      urun: {
        ...urun,
        urun_sinifi: sinif,
        etki_mekanizmasi: urun.yas_ve_kullanim?.etki_mekanizmasi || '',
        beyanlar: sonBeyanlar,
        resmi_beyan_sayisi: mevcutBeyanlar.length,
        icerik_hazir: hazir,
      },
    }
  }

  const kilitAnahtari = String(urun.id)
  if (suruyorId.has(kilitAnahtari)) return suruyorId.get(kilitAnahtari)

  const islem = calistirTegOkuma(urun, { yenidenOku }).finally(() => {
    suruyorId.delete(kilitAnahtari)
  })
  suruyorId.set(kilitAnahtari, islem)
  return islem
}
