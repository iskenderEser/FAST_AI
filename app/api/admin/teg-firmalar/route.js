import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'

const BILINMEYEN_ETIKET = '(Firma Bilinmiyor)'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const firmaMap = new Map()
    const sistemFirmalar = []

    const { data: fData, error: fErr } = await supabase
      .from('firmalar')
      .select('id, firma_adi, firma_kodu, aktif, beseri_aktif, teg_aktif')
      .order('aktif', { ascending: false })
      .order('firma_adi', { ascending: true })

    if (fErr) throw fErr
    for (const f of fData || []) {
      firmaMap.set(f.id, f)
      sistemFirmalar.push({
        id: f.id,
        firma_adi: f.firma_adi,
        firma_kodu: f.firma_kodu,
        aktif: Boolean(f.aktif),
        beseri_aktif: f.beseri_aktif !== false,
        teg_aktif: Boolean(f.teg_aktif),
      })
    }

    const ozetMap = new Map()
    const sayfaBoyutu = 1000
    let baslangic = 0

    while (true) {
      const { data, error } = await supabase
        .from('teg_urunler')
        .select('ana_firma, firma_id, aktif, mevzuat_uyarisi, bilesenler')
        .range(baslangic, baslangic + sayfaBoyutu - 1)

      if (error) throw error
      const parca = data || []
      for (const s of parca) {
        const key = String(s.ana_firma || '').trim() || BILINMEYEN_ETIKET
        let kayit = ozetMap.get(key)
        if (!kayit) {
          kayit = {
            ana_firma: key,
            toplam_sku: 0,
            aktif_sku: 0,
            uyarili_sku: 0,
            icerik_hazir_sku: 0,
            bagli_firma_id_sayac: new Map(),
          }
          ozetMap.set(key, kayit)
        }
        kayit.toplam_sku += 1
        if (s.aktif) kayit.aktif_sku += 1
        if (s.mevzuat_uyarisi) kayit.uyarili_sku += 1
        if (Array.isArray(s.bilesenler) && s.bilesenler.length > 0) kayit.icerik_hazir_sku += 1
        if (s.firma_id) {
          kayit.bagli_firma_id_sayac.set(s.firma_id, (kayit.bagli_firma_id_sayac.get(s.firma_id) || 0) + 1)
        }
      }
      if (parca.length < sayfaBoyutu) break
      baslangic += sayfaBoyutu
    }

    const tegFirmalar = Array.from(ozetMap.values())
      .map(item => {
        let bagliId = null
        let maxCount = 0
        for (const [fid, cnt] of item.bagli_firma_id_sayac.entries()) {
          if (cnt > maxCount) {
            maxCount = cnt
            bagliId = fid
          }
        }
        const bagliFirma = bagliId ? firmaMap.get(bagliId) : null
        return {
          ana_firma: item.ana_firma,
          toplam_sku: item.toplam_sku,
          aktif_sku: item.aktif_sku,
          uyarili_sku: item.uyarili_sku,
          icerik_hazir_sku: item.icerik_hazir_sku,
          bagli_firma_id: bagliId,
          bagli_firma_adi: bagliFirma?.firma_adi || '',
          bagli_firma_kodu: bagliFirma?.firma_kodu || '',
          bagli_firma_aktif: Boolean(bagliFirma?.aktif),
          bagli_firma_teg_aktif: Boolean(bagliFirma?.teg_aktif),
        }
      })
      .sort((a, b) => {
        if (Boolean(a.bagli_firma_id) !== Boolean(b.bagli_firma_id)) {
          return a.bagli_firma_id ? -1 : 1
        }
        if (b.toplam_sku !== a.toplam_sku) return b.toplam_sku - a.toplam_sku
        return a.ana_firma.localeCompare(b.ana_firma, 'tr-TR')
      })

    const toplamSku = tegFirmalar.reduce((acc, f) => acc + f.toplam_sku, 0)
    const bagliSku = tegFirmalar.reduce((acc, f) => acc + (f.bagli_firma_id ? f.toplam_sku : 0), 0)

    return NextResponse.json({
      success: true,
      teg_firmalar: tegFirmalar,
      sistem_firmalar: sistemFirmalar,
      ozet: {
        toplam_firma: tegFirmalar.length,
        toplam_sku: toplamSku,
        bagli_sku: bagliSku,
      },
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { ana_firma, firma_id, teg_aktif_et = true } = await request.json()
    const temizAnaFirma = String(ana_firma || '').trim()

    if (!temizAnaFirma || temizAnaFirma === BILINMEYEN_ETIKET) {
      return NextResponse.json({ success: false, error: 'Geçerli bir TEG ana firması seçilmelidir.' }, { status: 400 })
    }

    const hedefFirmaId = firma_id ? String(firma_id).trim() : null

    if (hedefFirmaId) {
      const { data: mevcutFirma, error: fErr } = await supabase
        .from('firmalar')
        .select('id, firma_adi')
        .eq('id', hedefFirmaId)
        .single()

      if (fErr || !mevcutFirma) {
        return NextResponse.json({ success: false, error: 'Hedef firma bulunamadı.' }, { status: 404 })
      }
    }

    const { data: guncellenen, error: updErr } = await supabase
      .from('teg_urunler')
      .update({
        firma_id: hedefFirmaId,
        updated_at: new Date().toISOString(),
      })
      .eq('ana_firma', temizAnaFirma)
      .select('id')

    if (updErr) throw updErr

    if (hedefFirmaId && teg_aktif_et) {
      const { error: flagErr } = await supabase
        .from('firmalar')
        .update({ teg_aktif: true })
        .eq('id', hedefFirmaId)
      if (flagErr) throw flagErr
    }

    return NextResponse.json({
      success: true,
      guncellenen_sku_sayisi: (guncellenen || []).length,
      firma_id: hedefFirmaId,
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
