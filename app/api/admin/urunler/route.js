import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { formatEtkenMaddeKubTr } from '@/lib/etkenMaddeUtils'

function isMissingColumnError(err) {
  const msg = String(err?.message || '')
  return err?.code === '42703' || err?.code === 'PGRST204' || /etken_madde|endikasyonlar/i.test(msg)
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const {
      firma_id,
      urun_adi,
      etken_madde,
      endikasyonlar,
      atc_kodu,
      kullanim_sekli,
      pozoloji,
      ozellikler,
      aktif
    } = await request.json()

    const hedefFirmaId = auth.user.rol === 'admin' ? firma_id : (firma_id || auth.user.firma_id)

    if (!urun_adi || !atc_kodu || !hedefFirmaId) {
      return NextResponse.json({ error: 'Ürün adı, ATC kodu ve firma zorunlu' }, { status: 400 })
    }

    if (auth.user.rol === 'yonetici' && hedefFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmaya ürün ekleyemezsiniz' }, { status: 403 })
    }

    const normalizedEtken = formatEtkenMaddeKubTr(etken_madde || '')
    const normalizedEndikasyonlar = Array.isArray(endikasyonlar)
      ? endikasyonlar.map((s) => String(s || '').trim()).filter(Boolean)
      : []

    const basePayload = {
      firma_id: hedefFirmaId,
      urun_adi,
      atc_kodu,
      kullanim_sekli:          kullanim_sekli || '',
      pozoloji:                pozoloji       || [],
      ozellikler:              ozellikler     || [],
      kullanim_sekli_editable: false,
      pozoloji_editable:       false,
      ozellikler_editable:     false,
      avantaj_editable:        false,
      fayda_editable:          false,
      aktif:                   aktif !== undefined ? aktif : true,
    }

    let { data, error } = await supabase
      .from('urunler')
      .insert({
        ...basePayload,
        etken_madde: normalizedEtken,
        endikasyonlar: normalizedEndikasyonlar,
      })
      .select()
      .single()

    if (error && isMissingColumnError(error)) {
      const retry = await supabase.from('urunler').insert(basePayload).select().single()
      data = retry.data
      error = retry.error
    }

    if (error) throw error
    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre: id' }, { status: 400 })
    }

    const { data: mevcutUrun } = await supabase
      .from('urunler')
      .select('id, firma_id')
      .eq('id', id)
      .single()

    if (!mevcutUrun) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol === 'yonetici' && mevcutUrun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürününü düzenleyemezsiniz' }, { status: 403 })
    }

    const {
      firma_id,
      urun_adi,
      etken_madde,
      endikasyonlar,
      atc_kodu,
      kullanim_sekli,
      pozoloji,
      ozellikler,
      aktif
    } = await request.json()

    const updateData = {
      kullanim_sekli_editable: false,
      pozoloji_editable:       false,
      ozellikler_editable:     false,
    }
    if (auth.user.rol === 'admin' && firma_id)  updateData.firma_id = firma_id
    if (urun_adi       !== undefined) updateData.urun_adi       = urun_adi
    if (atc_kodu       !== undefined) updateData.atc_kodu       = atc_kodu
    if (kullanim_sekli !== undefined) updateData.kullanim_sekli = kullanim_sekli
    if (pozoloji       !== undefined) updateData.pozoloji       = pozoloji
    if (ozellikler     !== undefined) updateData.ozellikler     = ozellikler
    if (aktif          !== undefined) updateData.aktif          = aktif

    const extendedUpdateData = { ...updateData }
    if (etken_madde !== undefined) {
      extendedUpdateData.etken_madde = formatEtkenMaddeKubTr(etken_madde)
    }
    if (endikasyonlar !== undefined) {
      extendedUpdateData.endikasyonlar = Array.isArray(endikasyonlar)
        ? endikasyonlar.map((s) => String(s || '').trim()).filter(Boolean)
        : []
    }

    let { data, error } = await supabase
      .from('urunler')
      .update(extendedUpdateData)
      .eq('id', id)
      .select()
      .single()

    if (error && isMissingColumnError(error)) {
      const retry = await supabase.from('urunler').update(updateData).eq('id', id).select().single()
      data = retry.data
      error = retry.error
    }

    if (error) throw error
    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
