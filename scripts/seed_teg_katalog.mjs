import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'
import { firmaNormAnahtari } from '../lib/titckKatalog.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const ROOT = path.resolve(__dirname, '..')
const DATA_PATH = path.join(ROOT, 'data', 'teg_katalog_4653.json')
const ENV_PATH = path.join(ROOT, '.env.local')

const DRY_RUN = process.argv.includes('--dry-run')
const BATCH_SIZE = 250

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

function firmaEslestiriciOlustur(firmalar = []) {
  const normMap = new Map()
  for (const f of firmalar) {
    const key = firmaNormAnahtari(f.firma_adi)
    if (!key) continue
    if (!normMap.has(key) || (f.aktif && !normMap.get(key).aktif)) {
      normMap.set(key, f)
    }
  }
  return function eslestir(anaFirma) {
    const raw = String(anaFirma || '').trim()
    if (!raw) return null
    const key = firmaNormAnahtari(raw)
    if (key && normMap.has(key)) return normMap.get(key)
    // Parantez içi alt marka / holding adını temizleyerek ikincil deneme (örn. "Vefa İlaç (VeNatura)" -> "Vefa İlaç")
    const sade = raw.replace(/\([^)]*\)/g, '').trim()
    const sadeKey = firmaNormAnahtari(sade)
    if (sadeKey && normMap.has(sadeKey)) return normMap.get(sadeKey)
    return null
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

  console.log(`Katalog doğrulandı: ${katalog.length} benzersiz TEG ürün, ${firmaSet.size} ana firma, ${formDoluSayisi} form dolu, ${uyariSayisi} mevzuat uyarılı.`)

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

  // 1) Mevcut public.firmalar kayıtlarını salt-okunur çek ve eşleştir (public.firmalar.aktif alanına DOKUNULMAZ)
  const firmalar = []
  let bas = 0
  while (true) {
    const { data, error } = await supabase
      .from('firmalar')
      .select('id, firma_adi, aktif')
      .range(bas, bas + 999)
    if (error) throw error
    const parca = data || []
    firmalar.push(...parca)
    if (parca.length < 1000) break
    bas += 1000
  }
  const firmaEslestir = firmaEslestiriciOlustur(firmalar)

  // 2) Mevcut public.teg_urunler barkodlarını kontrol et (daha önce zenginleştirilmiş kayıtların içeriğini ve aktif durumunu koru)
  const mevcutBarkodMap = new Map()
  bas = 0
  while (true) {
    const { data, error } = await supabase
      .from('teg_urunler')
      .select('id, barkod, firma_id, aktif, bilesenler')
      .range(bas, bas + 999)
    if (error) throw error
    const parca = data || []
    for (const s of parca) mevcutBarkodMap.set(s.barkod, s)
    if (parca.length < 1000) break
    bas += 1000
  }

  const eklenecekler = []
  let korunanMevcut = 0
  let firmaEslesti = 0
  const eslesenCiftPortfoyFirmalar = new Set()

  for (const u of katalog) {
    const eslesenFirma = firmaEslestir(u.ana_firma)
    const firmaId = eslesenFirma?.id || null
    if (firmaId) {
      firmaEslesti++
      eslesenCiftPortfoyFirmalar.add(eslesenFirma.id)
    }

    if (mevcutBarkodMap.has(u.barkod)) {
      korunanMevcut++
      continue
    }

    eklenecekler.push({
      barkod: u.barkod,
      urun_adi: u.urun_adi,
      marka: u.marka || '',
      ana_firma: u.ana_firma || '',
      firma_id: firmaId,
      alt_kategori: u.alt_kategori || '',
      kategori_kaynagi: u.kategori_kaynagi || '',
      firma_kaynagi: u.firma_kaynagi || '',
      veri_kaynagi: u.veri_kaynagi || '',
      barkod_uyarisi: u.barkod_uyarisi || '',
      mevzuat_uyarisi: u.mevzuat_uyarisi || '',
      farmasotik_form: u.farmasotik_form || '',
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
    console.log(`Yüklendi: ${eklenenToplam} / ${eklenecekler.length}`)
  }

  // Eşleşen dual-portfolio firmalarda yalnızca teg_aktif bayrağını bilgilendirme amaçlı açmak yerine
  // admin onayına bırakıyoruz; bu script sadece teg_urunler.firma_id bağlantısını kurar.
  console.log('\n=== TEG KATALOG YÜKLEME ÖZETİ ===')
  console.log(`Yeni eklenen TEG ürünü          : ${eklenenToplam}`)
  console.log(`Önceden var olan (korunan)      : ${korunanMevcut}`)
  console.log(`Mevcut firmalarla eşleşen SKU   : ${firmaEslesti} (${eslesenCiftPortfoyFirmalar.size} firma)`)
  console.log(`public.firmalar.aktif / urunler : DEĞİŞTİRİLMEDİ`)
}

main().catch((err) => {
  console.error('TEG seed hatası:', err.message)
  process.exit(1)
})
