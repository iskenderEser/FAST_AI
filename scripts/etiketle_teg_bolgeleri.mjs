import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'
import { uretKanitliBolgeEtiketi, okuUrunBolgeKunyesi } from '../lib/tegBolgeTaksonomisi.js'
import { cozumleUrunSinifi } from '../lib/tibbiCihazHelper.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..')
const ENV_PATH = path.join(ROOT, '.env.local')

function loadEnvLocal() {
  if (!fs.existsSync(ENV_PATH)) return
  const raw = fs.readFileSync(ENV_PATH, 'utf8')
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let val = trimmed.slice(eq + 1).trim()
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1)
    }
    if (!process.env[key]) process.env[key] = val
  }
}

const CISTUS_RESMI_KULLANIM_AMACLARI = [
  'Oral ve farenks mukozası üzerinde fiziksel (mekanik) bariyer oluşturmak suretiyle viral ve bakteriyel kaynaklı enfeksiyöz ve inflamatuar solunum yolu hastalıklarının önlenmesinde kullanılır.',
  'Farenks ve ağız mukozasındaki doğal savunma ve bariyer fonksiyonunu virüs ve bakteri enfeksiyonlarına karşı fiziksel engel oluşturarak desteklemek amacıyla kullanılır.',
  'Boğazda ilk kaşıntı ve tahriş belirtileri ortaya çıktığı andan itibaren fiziksel mukozal koruma amacıyla kullanılır.',
  'İçerdiği Arap zamkı kompleksiyle boğaz kaşıntısı ve kuru öksürüğün hafifletilmesinde kullanılır.',
]

async function main() {
  loadEnvLocal()
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) throw new Error('SUPABASE_URL veya SUPABASE_SERVICE_KEY eksik.')

  const sb = createClient(url, key, { auth: { persistSession: false } })

  const webLimitArg = process.argv.find(a => a.startsWith('--web-batch='))
  const webBatchLimit = webLimitArg ? Math.max(0, parseInt(webLimitArg.split('=')[1], 10) || 0) : 0
  const onlyPastilWeb = process.argv.includes('--pastil-first')

  // 1) Cistus Antivirus Pastil (Genveon + Test Firma klonu) 4 resmi kullanım amacı ve resmi kaynak URL güncellemesi
  const { data: cistusRows, error: cErr } = await sb
    .from('teg_urunler')
    .select('id, barkod, urun_adi, yas_ve_kullanim, icerik_adresi')
    .ilike('urun_adi', 'Cistus Antivirus Pastil%')
  if (cErr) throw cErr

  for (const cr of cistusRows || []) {
    const pozoloji =
      cr.yas_ve_kullanim?.gunluk_doz ||
      'Yetişkinlerde günde 3 ila 6 defa 1 pastil, 12 yaş üzeri çocuklarda günde 3 defa 1 pastil, 6 yaş üzeri çocuklarda günde 1 defa 1 pastil ağızda yavaşça emilerek kullanılır.'
    await sb.from('teg_urun_beyanlari').delete().eq('teg_urun_id', cr.id)
    await sb.from('teg_urun_beyanlari').insert(
      CISTUS_RESMI_KULLANIM_AMACLARI.map((metin, idx) => ({
        teg_urun_id: cr.id,
        sira: idx + 1,
        saglik_beyani_id: null,
        beyan_metni: metin,
        pozoloji,
      }))
    )
    if (!cr.icerik_adresi) {
      await sb.from('teg_urunler').update({ icerik_adresi: 'https://cistus.com.tr/' }).eq('id', cr.id)
    }
  }
  console.log(`Cistus resmi 4 kullanım amacı güncellendi (${(cistusRows || []).length} SKU).`)

  // 2) Tüm teg_urunler ve mevcut teg_urun_beyanlari kayıtlarını oku
  const tumUrunler = []
  let bas = 0
  const boyut = 1000
  while (true) {
    const { data, error } = await sb
      .from('teg_urunler')
      .select('id, barkod, urun_adi, marka, ana_firma, alt_kategori, farmasotik_form, icerik_adresi, bilesenler, ozellikler, yas_ve_kullanim, mevzuat_uyarisi, aktif')
      .order('id', { ascending: true })
      .range(bas, bas + boyut - 1)
    if (error) throw error
    const parca = data || []
    tumUrunler.push(...parca)
    if (parca.length < boyut) break
    bas += boyut
  }

  const beyanByUrun = new Map()
  bas = 0
  while (true) {
    const { data, error } = await sb
      .from('teg_urun_beyanlari')
      .select('teg_urun_id, saglik_beyani_id, beyan_metni')
      .order('id', { ascending: true })
      .range(bas, bas + boyut - 1)
    if (error) throw error
    const parca = data || []
    for (const b of parca) {
      if (!beyanByUrun.has(b.teg_urun_id)) beyanByUrun.set(b.teg_urun_id, [])
      beyanByUrun.get(b.teg_urun_id).push(b)
    }
    if (parca.length < boyut) break
    bas += boyut
  }

  // 3) İsteğe bağlı Katman 3 canlı URL doğrulamalı okuma (--web-batch=N)
  if (webBatchLimit > 0) {
    const [{ tegIcerikOku }, { eslestirMevzuatVeBeyanlar }] = await Promise.all([
      import('../lib/tegIcerikClient.js'),
      import('../lib/tegIcerikDoldur.js'),
    ])
    const [{ data: saglikBeyanlari }, { data: kisitliMaddeler }] = await Promise.all([
      sb.from('teg_saglik_beyanlari').select('*').eq('aktif', true),
      sb.from('teg_kisitli_maddeler').select('*').eq('aktif', true),
    ])

    const adaylar = tumUrunler.filter(u => {
      if (!u.aktif || /^TEST-/i.test(u.barkod)) return false
      if (Array.isArray(u.bilesenler) && u.bilesenler.length > 0) return false
      const ilk = uretKanitliBolgeEtiketi(u, { beyanlar: beyanByUrun.get(u.id) || [] })
      return ilk.etiket_kanit_durumu === 'inceleme_bekliyor'
    })

    if (onlyPastilWeb) {
      adaylar.sort((a, b) => {
        const pA = /pastil|sprey|tantunatura|phytorelief|terapas|imubest|kidmins/i.test(`${a.urun_adi} ${a.farmasotik_form}`) ? 0 : 1
        const pB = /pastil|sprey|tantunatura|phytorelief|terapas|imubest|kidmins/i.test(`${b.urun_adi} ${b.farmasotik_form}`) ? 0 : 1
        return pA - pB
      })
    }

    const secilenler = adaylar.slice(0, webBatchLimit)
    console.log(`Katman 3 canlı URL doğrulamalı okuma başlıyor (${secilenler.length} ürün)...`)
    const eszamanli = 4
    let basarili = 0

    for (let i = 0; i < secilenler.length; i += eszamanli) {
      const dilim = secilenler.slice(i, i + eszamanli)
      await Promise.all(
        dilim.map(async u => {
          try {
            const sinif = cozumleUrunSinifi(u)
            const okunan = await tegIcerikOku({
              barkod: u.barkod,
              urun_adi: u.urun_adi,
              marka: u.marka,
              ana_firma: u.ana_firma,
              farmasotik_form: u.farmasotik_form,
              urun_sinifi: sinif,
            })
            if (!okunan || !Array.isArray(okunan.bilesenler) || okunan.bilesenler.length === 0) return

            u.bilesenler = okunan.bilesenler
            u.ozellikler = okunan.ozellikler || []
            u.icerik_adresi = okunan.kaynak
            u.farmasotik_form = u.farmasotik_form || okunan.form || ''

            const { eslesenBeyanlar, mevzuatKontrolleri, ekMevzuatUyarisi } = eslestirMevzuatVeBeyanlar({
              bilesenler: okunan.bilesenler,
              saglikBeyanlari: saglikBeyanlari || [],
              kisitliMaddeler: kisitliMaddeler || [],
              gunlukDoz: okunan.yas_ve_kullanim?.gunluk_doz || '',
            })

            u.yas_ve_kullanim = {
              ...(u.yas_ve_kullanim || {}),
              ...(okunan.yas_ve_kullanim || {}),
              mevzuat_kontrolleri: mevzuatKontrolleri,
            }
            if (ekMevzuatUyarisi && !u.mevzuat_uyarisi) {
              u.mevzuat_uyarisi = ekMevzuatUyarisi
            }

            await sb
              .from('teg_urunler')
              .update({
                farmasotik_form: u.farmasotik_form,
                icerik_adresi: u.icerik_adresi,
                bilesenler: u.bilesenler,
                ozellikler: u.ozellikler,
                yas_ve_kullanim: u.yas_ve_kullanim,
                mevzuat_uyarisi: u.mevzuat_uyarisi,
                updated_at: new Date().toISOString(),
              })
              .eq('id', u.id)

            if (eslesenBeyanlar.length > 0) {
              await sb.from('teg_urun_beyanlari').delete().eq('teg_urun_id', u.id)
              const bSatirlar = eslesenBeyanlar.map((b, idx) => ({
                teg_urun_id: u.id,
                sira: idx + 1,
                saglik_beyani_id: b.saglik_beyani_id,
                beyan_metni: b.beyan_metni,
                pozoloji: b.pozoloji,
              }))
              await sb.from('teg_urun_beyanlari').insert(bSatirlar)
              beyanByUrun.set(u.id, bSatirlar)
            }
            basarili += 1
            console.log(`  [OK] ${u.urun_adi} -> ${okunan.kaynak}`)
          } catch (e) {
            console.warn(`  [ATLANDI] ${u.urun_adi}: ${e.message}`)
          }
        })
      )
    }
    console.log(`Katman 3 tamamlandı: ${basarili}/${secilenler.length} ürün gerçek URL ile doğrulandı.`)
  }

  // 4) Tüm ürünlerin kanıtlı bölge künyesini hesapla ve yas_ve_kullanim içine yaz
  const simdiIso = new Date().toISOString()
  let dogrulandiSayisi = 0
  let adminOnayliSayisi = 0
  let bekleyenSayisi = 0
  let guncellenenSayisi = 0

  const guncellenecekler = []
  for (const u of tumUrunler) {
    const mevcutKunye = okuUrunBolgeKunyesi(u)
    if (mevcutKunye.etiket_kanit_durumu === 'admin_onayli' && mevcutKunye.bolge_etiketleri.length > 0) {
      adminOnayliSayisi += 1
      continue
    }

    const yeniKunye = uretKanitliBolgeEtiketi(u, { beyanlar: beyanByUrun.get(u.id) || [] })
    if (yeniKunye.etiket_kanit_durumu === 'dogrulandi') dogrulandiSayisi += 1
    else bekleyenSayisi += 1

    const ayniMi =
      JSON.stringify(mevcutKunye.bolge_etiketleri) === JSON.stringify(yeniKunye.bolge_etiketleri) &&
      mevcutKunye.etiket_kanit_durumu === yeniKunye.etiket_kanit_durumu &&
      mevcutKunye.etiket_kaynak_tipi === yeniKunye.etiket_kaynak_tipi &&
      mevcutKunye.etiket_kaynak_detayi === yeniKunye.etiket_kaynak_detayi &&
      mevcutKunye.etiket_kaynak_url === yeniKunye.etiket_kaynak_url

    if (ayniMi && u.yas_ve_kullanim?.etiket_kanit_durumu) continue

    const yeniYasVeKullanim = {
      ...(u.yas_ve_kullanim && typeof u.yas_ve_kullanim === 'object' ? u.yas_ve_kullanim : {}),
      bolge_etiketleri: yeniKunye.bolge_etiketleri,
      etiket_kanit_durumu: yeniKunye.etiket_kanit_durumu,
      etiket_kaynak_tipi: yeniKunye.etiket_kaynak_tipi,
      etiket_kaynak_detayi: yeniKunye.etiket_kaynak_detayi,
      etiket_kaynak_url: yeniKunye.etiket_kaynak_url,
      etiket_guncelleme: simdiIso,
    }

    guncellenecekler.push({ id: u.id, yas_ve_kullanim: yeniYasVeKullanim })
  }

  const parcaBoyutu = 50
  for (let i = 0; i < guncellenecekler.length; i += parcaBoyutu) {
    const parca = guncellenecekler.slice(i, i + parcaBoyutu)
    await Promise.all(
      parca.map(async item => {
        const { error } = await sb
          .from('teg_urunler')
          .update({ yas_ve_kullanim: item.yas_ve_kullanim })
          .eq('id', item.id)
        if (error) throw error
      })
    )
    guncellenenSayisi += parca.length
    if (guncellenenSayisi % 500 === 0 || guncellenenSayisi === guncellenecekler.length) {
      console.log(`  Güncellenen: ${guncellenenSayisi}/${guncellenecekler.length}`)
    }
  }

  console.log('Özet:', {
    toplam: tumUrunler.length,
    dogrulandi: dogrulandiSayisi,
    admin_onayli: adminOnayliSayisi,
    inceleme_bekliyor: bekleyenSayisi,
    yazilan: guncellenenSayisi,
  })
}

main().catch(err => {
  console.error('HATA:', err)
  process.exit(1)
})
