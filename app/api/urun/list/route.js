import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const istekFirmaId = searchParams.get('firma_id')

    if (auth.user.rol !== 'admin' && istekFirmaId && istekFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürünlerine erişemezsiniz' }, { status: 403 })
    }

    const firma_id = auth.user.rol === 'admin' ? istekFirmaId : auth.user.firma_id

    let query = supabase
      .from('urunler')
      .select('*')
      .eq('aktif', true)
      .order('urun_adi', { ascending: true })

    if (firma_id) {
      query = query.eq('firma_id', firma_id)
    }

    const { data, error } = await query
    if (error) throw error

    const urunler = (data || []).map((u) => ({
      id: u.id,
      atc_kodu: u.atc_kodu,
      urun_adi: u.urun_adi,
      etken_madde: u.etken_madde || '',
      endikasyonlar: Array.isArray(u.endikasyonlar) ? u.endikasyonlar : [],
      kullanim_sekli: u.kullanim_sekli,
      firma_id: u.firma_id,
    }))

    return NextResponse.json({ success: true, urunler })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
