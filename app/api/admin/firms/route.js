import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { kaydetAdminAudit } from '@/lib/adminAudit'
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

async function tumKullaniciSayaclariniGetir() {
  const kulMap = new Map()
  const { data } = await supabase
    .from('kullanicilar')
    .select('firma_id, rol, aktif')
    .not('firma_id', 'is', null)

  for (const k of data || []) {
    if (!k.firma_id || !k.aktif) continue
    if (!kulMap.has(k.firma_id)) kulMap.set(k.firma_id, { toplam: 0, saha: 0, yonetici: 0 })
    const s = kulMap.get(k.firma_id)
    s.toplam += 1
    if (k.rol === 'kullanici') s.saha += 1
    if (k.rol === 'yonetici') s.yonetici += 1
  }
  return kulMap
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const isAdmin = auth.user.rol === 'admin'
    const { searchParams } = new URL(request.url)
    const yapi = searchParams.get('yapi') // 'med' | 'teg' | null

    let firmaSorgu = supabase
      .from('firmalar')
      .select('*')
      .order('aktif', { ascending: false })
      .order('firma_adi', { ascending: true })

    if (!isAdmin) {
      firmaSorgu = firmaSorgu.eq('id', auth.user.firma_id)
    }

    const [{ data, error }, { toplamMap, aktifMap }, { tegToplamMap, tegAktifMap }, kulMap] = await Promise.all([
      firmaSorgu,
      tumFirmaSayaclariniGetir(),
      tumTegFirmaSayaclariniGetir(),
      tumKullaniciSayaclariniGetir(),
    ])

    if (error) throw error

    let zengin = (data || []).map(f => {
      const ilacSayisi = toplamMap.get(f.id) || 0
      const tegSayisi = tegToplamMap.get(f.id) || 0
      const beseriAktif = f.beseri_aktif !== false
      const tegAktif = Boolean(f.teg_aktif)
      const kul = kulMap.get(f.id) || { toplam: 0, saha: 0, yonetici: 0 }

      let kaynak = 'Admin tanımı'
      if (ilacSayisi > 0 && tegSayisi > 0) kaynak = 'Her iki katalog'
      else if (ilacSayisi > 0) kaynak = 'TİTCK kataloğu'
      else if (tegSayisi > 0) kaynak = 'TEG kataloğu'

      return {
        ...f,
        beseri_aktif: beseriAktif,
        teg_aktif: tegAktif,
        urun_sayisi: ilacSayisi,
        aktif_urun_sayisi: aktifMap.get(f.id) || 0,
        teg_urun_sayisi: tegSayisi,
        teg_aktif_urun_sayisi: tegAktifMap.get(f.id) || 0,
        saha_ekibi_sayisi: kul.saha,
        kullanici_sayisi: kul.toplam,
        kaynak,
      }
    })

    if (yapi === 'med') {
      zengin = zengin.filter(f => f.beseri_aktif)
    } else if (yapi === 'teg') {
      zengin = zengin.filter(f => f.teg_aktif)
    }

    return NextResponse.json({ success: true, data: zengin })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const {
      firma_kodu,
      firma_adi,
      beseri_aktif = true,
      teg_aktif = false,
      aktif = false,
    } = await request.json()

    const temizKod = String(firma_kodu || '').trim()
    const temizAd = String(firma_adi || '').trim()

    if (!temizAd || (!beseri_aktif && !teg_aktif)) {
      return NextResponse.json({ error: 'Firma unvanı ve en az bir faaliyet alanı gereklidir.' }, { status: 400 })
    }
    if (!temizKod) {
      return NextResponse.json({ error: 'Tekil firma giriş kodu gereklidir.' }, { status: 400 })
    }

    const { data: cakisiyor } = await supabase
      .from('firmalar')
      .select('id, firma_adi')
      .ilike('firma_kodu', temizKod)
      .maybeSingle()

    if (cakisiyor) {
      return NextResponse.json({ error: `Bu giriş kodu zaten "${cakisiyor.firma_adi}" firmasına ait.` }, { status: 409 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .insert({
        firma_kodu: temizKod,
        firma_adi: temizAd,
        beseri_aktif: Boolean(beseri_aktif),
        teg_aktif: Boolean(teg_aktif),
        aktif: Boolean(aktif),
      })
      .select()
      .single()

    if (error) throw error

    if (beseri_aktif) {
      await kaydetAdminAudit({
        baslik: 'Yeni firma tanımlandı',
        detay: `${temizAd} · ${aktif ? 'Anlaşmalı' : 'Pasif / referans'}`,
        yapi: 'med',
        ikon: 'building',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.id,
      })
    }
    if (teg_aktif) {
      await kaydetAdminAudit({
        baslik: 'Yeni firma tanımlandı',
        detay: `${temizAd} · ${aktif ? 'Anlaşmalı' : 'Pasif / referans'}`,
        yapi: 'teg',
        ikon: 'building',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.id,
      })
    }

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
    if (typeof firma_kodu === 'string' && firma_kodu.trim()) {
      const temizKod = firma_kodu.trim()
      const { data: cakisiyor } = await supabase
        .from('firmalar')
        .select('id, firma_adi')
        .ilike('firma_kodu', temizKod)
        .neq('id', id)
        .maybeSingle()

      if (cakisiyor) {
        return NextResponse.json({ error: `Bu giriş kodu "${cakisiyor.firma_adi}" firmasına ait.` }, { status: 409 })
      }
      guncelle.firma_kodu = temizKod
    }
    if (typeof firma_adi === 'string' && firma_adi.trim()) guncelle.firma_adi = firma_adi.trim()

    if (Object.keys(guncelle).length === 0) {
      return NextResponse.json({ error: 'Güncellenecek alan belirtilmedi' }, { status: 400 })
    }

    if (guncelle.beseri_aktif === false && guncelle.teg_aktif === false) {
      return NextResponse.json({ error: 'En az bir faaliyet alanı seçilmelidir.' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .update(guncelle)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    const detay = `${data.firma_adi} · ${data.aktif ? 'Anlaşmalı' : 'Pasif / referans'}`
    if (data.beseri_aktif !== false) {
      await kaydetAdminAudit({
        baslik: 'Firma bilgileri ve sözleşme güncellendi',
        detay,
        yapi: 'med',
        ikon: 'building',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.id,
      })
    }
    if (data.teg_aktif) {
      await kaydetAdminAudit({
        baslik: 'Firma bilgileri ve sözleşme güncellendi',
        detay,
        yapi: 'teg',
        ikon: 'building',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.id,
      })
    }

    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
