import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'

const ONBELLEK_SURESI_MS = 5 * 60 * 1000
let katalogOnbellek = { zaman: 0, veri: null }
let katalogYukleniyor = null

async function tumKataloguOku() {
  const tumu = []
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    const { data, error } = await supabase
      .from('urunler')
      .select('id, urun_adi, etken_madde, kullanim_sekli, atc_kodu_4, firma_id')
      .order('urun_adi', { ascending: true })
      .order('id', { ascending: true })
      .range(baslangic, baslangic + sayfaBoyutu - 1)

    if (error) throw error
    const parca = data || []
    tumu.push(...parca)
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }

  // Aynı marka + farmasötik form birden fazla firmada (örn. test firması + gerçek TİTCK firması) varsa tekilleştir
  const tekilMap = new Map()
  for (const u of tumu) {
    const ad = String(u.urun_adi || '').trim()
    const form = String(u.kullanim_sekli || '').trim()
    if (!ad || !form) continue
    const anahtar = `${ad.toLocaleLowerCase('tr-TR').replace(/ı/g, 'i')}||${form}`
    const mevcut = tekilMap.get(anahtar)
    if (!mevcut || (!mevcut.etken_madde && u.etken_madde)) {
      tekilMap.set(anahtar, {
        id: u.id,
        urun_adi: ad,
        etken_madde: u.etken_madde || '',
        kullanim_sekli: form,
        atc_kodu_4: u.atc_kodu_4 || '',
        firma_id: u.firma_id || null,
      })
    }
  }

  return Array.from(tekilMap.values())
}

export function sifirlaKatalogOnbellegi() {
  katalogOnbellek = { zaman: 0, veri: null }
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const simdi = Date.now()
    if (katalogOnbellek.veri && simdi - katalogOnbellek.zaman < ONBELLEK_SURESI_MS) {
      return NextResponse.json({ success: true, katalog: katalogOnbellek.veri })
    }

    if (!katalogYukleniyor) {
      katalogYukleniyor = tumKataloguOku()
        .then(veri => {
          katalogOnbellek = { zaman: Date.now(), veri }
          return veri
        })
        .finally(() => {
          katalogYukleniyor = null
        })
    }

    const katalog = await katalogYukleniyor
    return NextResponse.json({ success: true, katalog })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
