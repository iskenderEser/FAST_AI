import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

async function tumFirmaSayaclariniGetir() {
  const toplamMap = new Map()
  const aktifMap = new Map()
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    const { data, error } = await supabase
      .from('urunler')
      .select('firma_id, aktif')
      .not('firma_id', 'is', null)
      .range(baslangic, baslangic + sayfaBoyutu - 1)
    if (error) throw error
    const parca = data || []
    for (const satir of parca) {
      if (!satir.firma_id) continue
      toplamMap.set(satir.firma_id, (toplamMap.get(satir.firma_id) || 0) + 1)
      if (satir.aktif) {
        aktifMap.set(satir.firma_id, (aktifMap.get(satir.firma_id) || 0) + 1)
      }
    }
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }

  return { toplamMap, aktifMap }
}

async function tumTegFirmaSayaclariniGetir() {
  const tegToplamMap = new Map()
  const tegAktifMap = new Map()
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    const { data, error } = await supabase
      .from('teg_urunler')
      .select('firma_id, aktif')
      .not('firma_id', 'is', null)
      .range(baslangic, baslangic + sayfaBoyutu - 1)
    if (error) return { tegToplamMap, tegAktifMap }
    const parca = data || []
    for (const satir of parca) {
      if (!satir.firma_id) continue
      tegToplamMap.set(satir.firma_id, (tegToplamMap.get(satir.firma_id) || 0) + 1)
      if (satir.aktif) {
        tegAktifMap.set(satir.firma_id, (tegAktifMap.get(satir.firma_id) || 0) + 1)
      }
    }
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }

  return { tegToplamMap, tegAktifMap }
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const [{ data, error }, { toplamMap, aktifMap }, { tegToplamMap, tegAktifMap }] = await Promise.all([
      supabase
        .from('firmalar')
        .select('*')
        .order('aktif', { ascending: false })
        .order('firma_adi', { ascending: true }),
      tumFirmaSayaclariniGetir(),
      tumTegFirmaSayaclariniGetir(),
    ])

    if (error) throw error

    const zengin = (data || []).map(f => ({
      ...f,
      beseri_aktif: f.beseri_aktif !== false,
      teg_aktif: Boolean(f.teg_aktif),
      urun_sayisi: toplamMap.get(f.id) || 0,
      aktif_urun_sayisi: aktifMap.get(f.id) || 0,
      teg_urun_sayisi: tegToplamMap.get(f.id) || 0,
      teg_aktif_urun_sayisi: tegAktifMap.get(f.id) || 0,
    }))

    return NextResponse.json({ success: true, data: zengin })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { firma_kodu, firma_adi } = await request.json()
    const temizKod = String(firma_kodu || '').trim()
    const temizAd = String(firma_adi || '').trim()

    if (!temizKod || !temizAd) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .insert({ firma_kodu: temizKod, firma_adi: temizAd })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { id, aktif, beseri_aktif, teg_aktif, firma_kodu, firma_adi } = await request.json()

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const guncelle = {}
    if (typeof aktif === 'boolean') guncelle.aktif = aktif
    if (typeof beseri_aktif === 'boolean') guncelle.beseri_aktif = beseri_aktif
    if (typeof teg_aktif === 'boolean') guncelle.teg_aktif = teg_aktif
    if (typeof firma_kodu === 'string' && firma_kodu.trim()) guncelle.firma_kodu = firma_kodu.trim()
    if (typeof firma_adi === 'string' && firma_adi.trim()) guncelle.firma_adi = firma_adi.trim()

    if (Object.keys(guncelle).length === 0) {
      return NextResponse.json({ error: 'Güncellenecek alan belirtilmedi' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .update(guncelle)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
