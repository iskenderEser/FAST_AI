import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'
import { asciiKatla, firmaNormAnahtari } from '../lib/titckKatalog.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..')
const DATA_PATH = path.join(ROOT, 'data', 'teg_katalog.json')
const ENV_PATH = path.join(ROOT, '.env.local')

const DRY_RUN = process.argv.includes('--dry-run')
const BATCH_SIZE = 250

const KURUMSAL_EK_KELIMELER = new Set([
  'ilac', 'ilaclari', 'saglik', 'urunleri', 'urun', 'medikal', 'kimya', 'kimyevi',
  'gida', 'tarim', 'bitkisel', 'kozmetik', 'dogal', 'besin', 'takviye', 'edici',
  'san', 'sanayi', 'sanayii', 'tic', 'ticaret', 've', 'as', 'anonim', 'sirketi',
  'ltd', 'sti', 'limited', 'ltdsti', 'ithalat', 'ihracat', 'ith', 'ihr',
  'pazarlama', 'paz', 'dagitim', 'satis', 'ecza', 'deposu', 'turkiye', 'turkey',
  'turk', 'holding', 'grup', 'group', 'pharma', 'pharmaceuticals', 'healthcare',
  'tuketici', 'sagligi', 'laboratuvarlari', 'laboratuarlari', 'laboratuar', 'uretim',
  'hizmetleri', 'danismanlik', 'teknolojileri',
])

// Çoklu TİTCK tüzel kişiliği olan gruplarda doğru ana şirketi seçmek için açık tercih haritası
const TERCIH_EDILEN_FIRMA_KODU = new Map([
  ['abdi ibrahim', ['abdiibrahim2', 'abdiibrahim']],
  ['eczacibasi ilac', ['eipeczacibasi']],
  ['bayer tuketici sagligi', ['bayer']],
  ['opella healthcare', ['opellahealthcare', 'sanofi']],
  ['ibrahim ethem', ['menarini2', 'menarini']],
  ['haleon gsk pfizer', ['haleontuketici', 'glaxosmithkline', 'pfizerpfe']],
  ['biota bitkisel ilac', ['biotabitkisel']],
  ['kocak farma ilac', ['kocakfarma', 'kocakfarma2']],
  ['biogen ilac', ['biogen2']],
  ['bio gen ilac', ['biogen']],
])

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

function cekirdekFirmaAnahtari(ad = '') {
  const sade = String(ad || '').replace(/\([^)]*\)/g, ' ')
  const kelimeler = asciiKatla(sade)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
  const cekirdek = kelimeler.filter(k => !KURUMSAL_EK_KELIMELER.has(k) && k.length >= 2)
  return cekirdek.slice(0, 2).join(' ')
}

export function firmaEslestiriciOlustur(firmalar = []) {
  const normMap = new Map()
  const kodMap = new Map()
  const cekirdekMap = new Map()

  for (const f of firmalar) {
    if (f.firma_kodu) kodMap.set(String(f.firma_kodu).toLowerCase(), f)
    const key = firmaNormAnahtari(f.firma_adi)
    if (key && (!normMap.has(key) || (f.aktif && !normMap.get(key).aktif))) {
      normMap.set(key, f)
    }
    const ck = cekirdekFirmaAnahtari(f.firma_adi)
    if (ck) {
      if (!cekirdekMap.has(ck)) cekirdekMap.set(ck, [])
      cekirdekMap.get(ck).push(f)
    }
  }

  return function eslestir(anaFirma) {
    const raw = String(anaFirma || '').trim()
    if (!raw) return null

    const sade = raw.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
    const sadeAscii = asciiKatla(sade).replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim()

    // 1) Çoklu tüzel kişilik açık tercih kuralı
    const tercihKodlari = TERCIH_EDILEN_FIRMA_KODU.get(sadeAscii)
    if (tercihKodlari) {
      for (const kod of tercihKodlari) {
        if (kodMap.has(kod)) return kodMap.get(kod)
      }
    }

    // 2) Tam normalleştirilmiş unvan eşleşmesi
    const key = firmaNormAnahtari(raw)
    if (key && normMap.has(key)) return normMap.get(key)
    const sadeKey = firmaNormAnahtari(sade)
    if (sadeKey && normMap.has(sadeKey)) return normMap.get(sadeKey)

    // 3) Kurumsal eklerden arındırılmış çekirdek marka/unvan eşleşmesi
    const ck = cekirdekFirmaAnahtari(sade)
    if (!ck || ck.length < 3) return null
    const adaylar = cekirdekMap.get(ck)
    if (!adaylar || adaylar.length === 0) return null
    return adaylar.find(a => a.aktif) || adaylar[0]
  }
}

async function main() {
  loadEnvLocal()

  if (!fs.existsSync(DATA_PATH)) {
    throw new Error(`Katalog JSON dosyası bulunamadı: ${DATA_PATH}`)
  }
  const katalog = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'))
  if (!Array.isArray(katalog) || katalog.length === 0) {
    throw new Error('Katalog JSON boş veya geçersiz.')
  }

  const barkodSet = new Set()
  const firmaSet = new Set()
  let uyariSayisi = 0
  let formDoluSayisi = 0
  for (const u of katalog) {
    if (!u.barkod) throw new Error(`Barkodsuz kayıt tespit edildi: ${u.urun_adi}`)
    if (barkodSet.has(u.barkod)) throw new Error(`Mükerrer barkod tespit edildi: ${u.barkod}`)
    barkodSet.add(u.barkod)
    if (u.ana_firma) firmaSet.add(u.ana_firma)
    if (u.mevzuat_uyarisi) uyariSayisi++
    if (u.farmasotik_form) formDoluSayisi++
  }

  console.log(
    `Katalog doğrulandı: ${katalog.length} benzersiz TEG ürün, ${firmaSet.size} ana firma, ${formDoluSayisi} form dolu, ${uyariSayisi} mevzuat uyarılı.`
  )

  if (DRY_RUN) {
    console.log('--dry-run modu: Veritabanına yazma yapılmadı.')
    return
  }

  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_SERVICE_KEY
  if (!supabaseUrl || !supabaseKey) {
    throw new Error('SUPABASE_URL veya SUPABASE_SERVICE_KEY tanımlı değil (.env.local kontrol edin).')
  }

  const supabase = createClient(supabaseUrl, supabaseKey)

  // 1) Mevcut public.firmalar kayıtlarını oku (public.firmalar.aktif ve public.urunler DEĞİŞTİRİLMEZ)
  const firmalar = []
  let bas = 0
  while (true) {
    const { data, error } = await supabase
      .from('firmalar')
      .select('id, firma_kodu, firma_adi, aktif')
      .range(bas, bas + 999)
    if (error) throw error
    const parca = data || []
    firmalar.push(...parca)
    if (parca.length < 1000) break
    bas += 1000
  }
  const firmaEslestir = firmaEslestiriciOlustur(firmalar)

  // 2) Mevcut public.teg_urunler kayıtlarını oku
  const mevcutBarkodMap = new Map()
  bas = 0
  while (true) {
    const { data, error } = await supabase
      .from('teg_urunler')
      .select('id, barkod, urun_adi, marka, ana_firma, alt_kategori, firma_id, farmasotik_form, mevzuat_uyarisi, yas_ve_kullanim, aktif, bilesenler')
      .range(bas, bas + 999)
    if (error) throw error
    const parca = data || []
    for (const s of parca) mevcutBarkodMap.set(s.barkod, s)
    if (parca.length < 1000) break
    bas += 1000
  }

  // 3) Katalogdan çıkarılmış (TEG dışı / elenen) ve henüz içerik yüklenmemiş eski satırları temizle
  const silinecekIdler = []
  for (const [bc, mevcut] of mevcutBarkodMap.entries()) {
    if (String(bc || '').startsWith('TEST-')) continue
    const icerikVar = Array.isArray(mevcut.bilesenler) && mevcut.bilesenler.length > 0
    if (!barkodSet.has(bc) && !icerikVar) {
      silinecekIdler.push(mevcut.id)
    }
  }
  if (silinecekIdler.length > 0) {
    const { error: delErr } = await supabase.from('teg_urunler').delete().in('id', silinecekIdler)
    if (delErr) throw delErr
    console.log(`Katalogdan çıkarılan TEG dışı / promosyon satır silindi: ${silinecekIdler.length}`)
  }

  const eklenecekler = []
  const guncellenecekler = []
  let degismedenKorunan = 0
  let firmaEslesti = 0
  const eslesenCiftPortfoyFirmalar = new Set()

  for (const u of katalog) {
    const eslesenFirma = firmaEslestir(u.ana_firma)
    const hedefFirmaId = eslesenFirma?.id || null
    if (hedefFirmaId) {
      firmaEslesti++
      eslesenCiftPortfoyFirmalar.add(hedefFirmaId)
    }

    const isTc = u.urun_sinifi === 'tibbi_cihaz'
    const mevcut = mevcutBarkodMap.get(u.barkod)
    if (mevcut) {
      const sonFirmaId = mevcut.firma_id || hedefFirmaId
      const sonForm = mevcut.farmasotik_form || u.farmasotik_form || ''
      const sonAnaFirma = u.ana_firma || mevcut.ana_firma || ''
      const sonMarka = u.marka || mevcut.marka || ''
      const sonKategori = u.alt_kategori || mevcut.alt_kategori || ''
      const sonUyari = u.mevzuat_uyarisi || mevcut.mevzuat_uyarisi || ''
      const mevcutYk = mevcut.yas_ve_kullanim && typeof mevcut.yas_ve_kullanim === 'object' ? mevcut.yas_ve_kullanim : {}
      const mevcutTcMi = mevcutYk.urun_sinifi === 'tibbi_cihaz'

      const degisti =
        sonFirmaId !== mevcut.firma_id ||
        sonForm !== (mevcut.farmasotik_form || '') ||
        sonAnaFirma !== (mevcut.ana_firma || '') ||
        sonMarka !== (mevcut.marka || '') ||
        sonKategori !== (mevcut.alt_kategori || '') ||
        sonUyari !== (mevcut.mevzuat_uyarisi || '') ||
        (isTc && !mevcutTcMi)

      if (degisti) {
        guncellenecekler.push({
          id: mevcut.id,
          urun_adi: u.urun_adi || mevcut.urun_adi,
          ana_firma: sonAnaFirma,
          marka: sonMarka,
          alt_kategori: sonKategori,
          firma_id: sonFirmaId,
          farmasotik_form: sonForm,
          mevzuat_uyarisi: sonUyari,
          ...(isTc ? { yas_ve_kullanim: { ...mevcutYk, urun_sinifi: 'tibbi_cihaz' } } : {}),
        })
      } else {
        degismedenKorunan++
      }
      continue
    }

    eklenecekler.push({
      barkod: u.barkod,
      urun_adi: u.urun_adi,
      marka: u.marka || '',
      ana_firma: u.ana_firma || '',
      firma_id: hedefFirmaId,
      alt_kategori: u.alt_kategori || '',
      kategori_kaynagi: u.kategori_kaynagi || '',
      firma_kaynagi: u.firma_kaynagi || '',
      veri_kaynagi: u.veri_kaynagi || '',
      barkod_uyarisi: u.barkod_uyarisi || '',
      mevzuat_uyarisi: u.mevzuat_uyarisi || '',
      farmasotik_form: u.farmasotik_form || '',
      yas_ve_kullanim: isTc ? { urun_sinifi: 'tibbi_cihaz' } : {},
      aktif: true,
    })
  }

  let eklenenToplam = 0
  for (let i = 0; i < eklenecekler.length; i += BATCH_SIZE) {
    const dilim = eklenecekler.slice(i, i + BATCH_SIZE)
    const { error } = await supabase
      .from('teg_urunler')
      .upsert(dilim, { onConflict: 'barkod', ignoreDuplicates: true })
    if (error) throw error
    eklenenToplam += dilim.length
  }

  // Mevcut satırlarda (aktif ve bilesenler alanlarına dokunmadan) temiz ana_firma, form ve firma_id senkronizasyonu
  let guncellenenToplam = 0
  const CONCURRENCY = 20
  for (let i = 0; i < guncellenecekler.length; i += CONCURRENCY) {
    const parca = guncellenecekler.slice(i, i + CONCURRENCY)
    await Promise.all(
      parca.map(async (g) => {
        const { error } = await supabase
          .from('teg_urunler')
          .update({
            urun_adi: g.urun_adi,
            ana_firma: g.ana_firma,
            marka: g.marka,
            alt_kategori: g.alt_kategori,
            firma_id: g.firma_id,
            farmasotik_form: g.farmasotik_form,
            mevzuat_uyarisi: g.mevzuat_uyarisi,
            ...(g.yas_ve_kullanim ? { yas_ve_kullanim: g.yas_ve_kullanim } : {}),
            updated_at: new Date().toISOString(),
          })
          .eq('id', g.id)
        if (error) throw error
      })
    )
    guncellenenToplam += parca.length
    if (guncellenenToplam % 400 === 0 || guncellenenToplam === guncellenecekler.length) {
      console.log(`Güncellendi: ${guncellenenToplam} / ${guncellenecekler.length}`)
    }
  }

  console.log('\n=== TEG KATALOG SENKRONİZASYON ÖZETİ ===')
  console.log(`Katalog toplam temiz TEG        : ${katalog.length}`)
  console.log(`Yeni eklenen TEG ürünü          : ${eklenenToplam}`)
  console.log(`Temizlenen / güncellenen mevcut : ${guncellenenToplam}`)
  console.log(`Silinen TEG dışı / promo satır  : ${silinecekIdler.length}`)
  console.log(`Değişmeden korunan mevcut       : ${degismedenKorunan}`)
  console.log(`TİTCK firmalarıyla eşleşen SKU  : ${firmaEslesti} (${eslesenCiftPortfoyFirmalar.size} firma)`)
  console.log(`public.firmalar.aktif / urunler : DEĞİŞTİRİLMEDİ`)
}

if (process.argv[1] === __filename) {
  main().catch((err) => {
    console.error('TEG seed hatası:', err.message)
    process.exit(1)
  })
}
