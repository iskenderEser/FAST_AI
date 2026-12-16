import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const istekKullaniciId = searchParams.get('kullanici_id')

    if (auth.user.rol !== 'admin' && istekKullaniciId && istekKullaniciId !== auth.user.kullanici_id) {
      return NextResponse.json({ success: false, error: 'Başka bir kullanıcının arşivine erişemezsiniz' }, { status: 403 })
    }

    const kullanici_id = auth.user.rol === 'admin' ? (istekKullaniciId || auth.user.kullanici_id) : auth.user.kullanici_id

    if (!kullanici_id) {
      return NextResponse.json({ error: 'Kullanıcı bilgisi gerekli' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('pdf_stock')
      .select('*')
      .eq('kullanici_id', kullanici_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}