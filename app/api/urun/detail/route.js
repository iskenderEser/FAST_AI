import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre: id' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('urunler')
      .select('id, firma_id, atc_kodu, urun_adi, kullanim_sekli, pozoloji, ozellikler, kullanim_sekli_editable, pozoloji_editable, ozellikler_editable, avantaj_editable, fayda_editable')
      .eq('id', id)
      .eq('aktif', true)
      .single()

    if (error) throw error

    if (auth.user.rol !== 'admin' && data.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    const { firma_id: _firmaId, ...urun } = data

    return NextResponse.json({ success: true, urun })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}