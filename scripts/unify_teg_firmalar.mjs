import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createClient } from '@supabase/supabase-js'
import { asciiKatla } from '../lib/titckKatalog.js'
import { firmaEslestiriciOlustur } from './seed_teg_katalog.mjs'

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

function uretTemelFirmaKodu(ad = '') {
  const sade = String(ad || '').replace(/\([^)]*\)/g, ' ')
  const kelimeler = asciiKatla(sade)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .filter(k => !['ilac', 'ilaclari', 'san', 'sanayi', 'tic', 'ticaret', 've', 'as', 'ltd', 'sti', 'gida', 'saglik', 'urunleri'].includes(k))

  const ham = (kelimeler.slice(0, 2).join('') || asciiKatla(sade).replace(/[^a-z0-9]/g, '')).slice(0, 18)
  return ham.length >= 3 ? ham : `tegfirma`
}

async function tumSatirlariCek(supabase, tablo, kolonlar) {
  const tumu = []
  const boyut = 1000
  let bas = 0
  while (true) {
    const { data, error } = await supabase
      .from(tablo)
      .select(kolonlar)
      .range(bas, bas + boyut - 1)
    if (error) throw error
    const parca = data || []
    tumu.push(...parca)
    if (parca.length < boyut) break
    bas += boyut
  }
  return tumu
}

async function main() {
  loadEnvLocal()
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_KEY
  if (!url || !key) throw new Error('SUPABASE_URL veya SUPABASE_SERVICE_KEY eksik.')

  const supabase = createClient(url, key)

  const [mevcutFirmalar, tegSatirlari, ilacSatirlari] = await Promise.all([
    tumSatirlariCek(supabase, 'firmalar', 'id, firma_kodu, firma_adi, aktif, beseri_aktif, teg_aktif'),
    tumSatirlariCek(supabase, 'teg_urunler', 'id, barkod, ana_firma, firma_id'),
    tumSatirlariCek(supabase, 'urunler', 'id, firma_id'),
  ])

  const ilacSayacByFirma = new Map()
  for (const u of ilacSatirlari) {
    if (u.firma_id) ilacSayacByFirma.set(u.firma_id, (ilacSayacByFirma.get(u.firma_id) || 0) + 1)
  }

  const eslestir = firmaEslestiriciOlustur(mevcutFirmalar)
  const kullanilanKodlar = new Set(
    mevcutFirmalar.map(f => String(f.firma_kodu || '').trim().toLowerCase()).filter(Boolean)
  )

  // 1) Henüz firmalar tablosunda karşılığı olmayan saf TEG ana firmalarını topla
  const benzersizAnaFirmalar = Array.from(
    new Set(tegSatirlari.map(t => String(t.ana_firma || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'tr-TR'))

  const anaFirmaToId = new Map()
  const eklenecekFirmalar = []

  for (const anaFirma of benzersizAnaFirmalar) {
    const eslesen = eslestir(anaFirma)
    if (eslesen) {
      anaFirmaToId.set(anaFirma, eslesen.id)
      continue
    }

    const temel = uretTemelFirmaKodu(anaFirma)
    let adayKod = temel
    let sayac = 2
    while (kullanilanKodlar.has(adayKod)) {
      adayKod = `${temel}${sayac}`
      sayac += 1
    }
    kullanilanKodlar.add(adayKod)

    eklenecekFirmalar.push({
      _anaFirma: anaFirma,
      firma_kodu: adayKod,
      firma_adi: anaFirma,
      aktif: false,
      beseri_aktif: false,
      teg_aktif: true,
    })
  }

  console.log(`Toplam TEG ana firması: ${benzersizAnaFirmalar.length}`)
  console.log(`Mevcut firmalarla eşleşen: ${anaFirmaToId.size}, yeni eklenecek saf TEG firması: ${eklenecekFirmalar.length}`)

  for (let i = 0; i < eklenecekFirmalar.length; i += 200) {
    const dilim = eklenecekFirmalar.slice(i, i + 200)
    const govde = dilim.map(({ firma_kodu, firma_adi, aktif, beseri_aktif, teg_aktif }) => ({
      firma_kodu,
      firma_adi,
      aktif,
      beseri_aktif,
      teg_aktif,
    }))
    const { data: eklenen, error } = await supabase
      .from('firmalar')
      .insert(govde)
      .select('id, firma_adi')
    if (error) throw error
    for (const row of eklenen || []) {
      anaFirmaToId.set(row.firma_adi, row.id)
    }
  }

  // 2) teg_urunler satırlarını ilgili firma_id'ye bağla
  const guncellenecekGruplar = new Map() // firmaId -> [tegUrunId...]
  for (const t of tegSatirlari) {
    if (String(t.barkod || '').startsWith('TEST-')) continue
    const ana = String(t.ana_firma || '').trim()
    if (!ana) continue
    const hedefId = anaFirmaToId.get(ana)
    if (!hedefId || t.firma_id === hedefId) continue
    if (!guncellenecekGruplar.has(hedefId)) guncellenecekGruplar.set(hedefId, [])
    guncellenecekGruplar.get(hedefId).push(t.id)
  }

  let baglananSku = 0
  for (const [hedefId, idListesi] of guncellenecekGruplar.entries()) {
    for (let i = 0; i < idListesi.length; i += 300) {
      const dilim = idListesi.slice(i, i + 300)
      const { error } = await supabase
        .from('teg_urunler')
        .update({ firma_id: hedefId })
        .in('id', dilim)
      if (error) throw error
      baglananSku += dilim.length
    }
  }

  // 3) Hem ilaç hem TEG ürünü olan mevcut firmalarda teg_aktif=true ve beseri_aktif durumunu gerçek katalogla hizala
  const guncelTegSatirlari = await tumSatirlariCek(supabase, 'teg_urunler', 'id, firma_id')
  const tegSayacByFirma = new Map()
  for (const t of guncelTegSatirlari) {
    if (t.firma_id) tegSayacByFirma.set(t.firma_id, (tegSayacByFirma.get(t.firma_id) || 0) + 1)
  }

  const tumFirmalarSon = await tumSatirlariCek(supabase, 'firmalar', 'id, firma_kodu, firma_adi, aktif, beseri_aktif, teg_aktif')
  let bayrakGuncellenen = 0
  for (const f of tumFirmalarSon) {
    const ilacAdet = ilacSayacByFirma.get(f.id) || 0
    const tegAdet = tegSayacByFirma.get(f.id) || 0
    // Aktif (anlaşmalı) özel test firmalarının mevcut yetkilerine dokunma; ancak TEG ürünü bağlı olan tüm firmalarda teg_aktif=true olsun
    const olmasiGerekenTeg = Boolean(f.teg_aktif) || tegAdet > 0
    const olmasiGerekenBeseri = f.aktif
      ? f.beseri_aktif !== false
      : (ilacAdet > 0 ? true : (tegAdet > 0 ? false : f.beseri_aktif !== false))

    if (Boolean(f.teg_aktif) !== olmasiGerekenTeg || (f.beseri_aktif !== false) !== olmasiGerekenBeseri) {
      const { error } = await supabase
        .from('firmalar')
        .update({
          beseri_aktif: olmasiGerekenBeseri,
          teg_aktif: olmasiGerekenTeg,
        })
        .eq('id', f.id)
      if (error) throw error
      bayrakGuncellenen += 1
    }
  }

  const bagliToplam = guncelTegSatirlari.filter(t => Boolean(t.firma_id)).length
  console.log(`Tamamlandı: ${eklenecekFirmalar.length} yeni TEG firması eklendi, ${baglananSku} SKU yeni bağlandı, ${bayrakGuncellenen} firma portföy bayrağı güncellendi.`)
  console.log(`Toplam bağlı TEG SKU: ${bagliToplam} / ${guncelTegSatirlari.length}`)
}

main().catch(err => {
  console.error('HATA:', err.message)
  process.exit(1)
})
