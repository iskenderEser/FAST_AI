import fs from 'fs'
import path from 'path'
import { createClient } from '@supabase/supabase-js'
import { bulVeIndirGuncelTitckExcel, senkronizeTitckKatalogu } from '../lib/titckKatalog.js'

function yukleEnv(dosyaYolu) {
  if (!fs.existsSync(dosyaYolu)) return
  const icerik = fs.readFileSync(dosyaYolu, 'utf8')
  for (const satir of icerik.split('\n')) {
    const temiz = satir.trim()
    if (!temiz || temiz.startsWith('#') || !temiz.includes('=')) continue
    const idx = temiz.indexOf('=')
    const anahtar = temiz.slice(0, idx).trim()
    const deger = temiz.slice(idx + 1).trim().replace(/^["']|["']$/g, '')
    if (!process.env[anahtar]) process.env[anahtar] = deger
  }
}

yukleEnv(path.resolve(process.cwd(), '.env.local'))

const supabaseUrl = process.env.SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('SUPABASE_URL ve SUPABASE_SERVICE_KEY tanımlı olmalıdır.')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)
const yerelDosya = process.argv[2] ? path.resolve(process.cwd(), process.argv[2]) : ''

let buffer
let dosyaAdi

if (yerelDosya && fs.existsSync(yerelDosya)) {
  buffer = fs.readFileSync(yerelDosya)
  dosyaAdi = path.basename(yerelDosya)
  console.log(`Yerel TİTCK dosyası okunuyor: ${dosyaAdi} (${buffer.length} bayt)`)
} else {
  console.log('TİTCK resmi sayfasından güncel Ruhsatlı Beşeri Tıbbi Ürünler Listesi indiriliyor...')
  const indirilen = await bulVeIndirGuncelTitckExcel()
  buffer = indirilen.buffer
  dosyaAdi = indirilen.dosyaAdi
  console.log(`İndirildi: ${dosyaAdi} (${buffer.length} bayt)`)
}

const sonuc = await senkronizeTitckKatalogu({ supabase, buffer })
console.log('TİTCK katalog senkronizasyonu tamamlandı:')
console.log(JSON.stringify({ dosyaAdi, ...sonuc }, null, 2))
