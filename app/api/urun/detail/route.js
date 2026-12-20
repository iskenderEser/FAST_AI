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
      .select('*')
      .eq('id', id)
      .eq('aktif', true)
      .single()

    if (error) throw error

    if (auth.user.rol !== 'admin' && data.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    return NextResponse.json({
      success: true,
      urun: {
        ...data,
        etken_madde: data.etken_madde || '',
        endikasyonlar: Array.isArray(data.endikasyonlar) ? data.endikasyonlar : [],
      },
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
