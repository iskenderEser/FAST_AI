import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { feedback_id, nedenler } = await request.json()

    if (!feedback_id) {
      return NextResponse.json({ error: 'Feedback ID gerekli' }, { status: 400 })
    }

    if (!nedenler || !Array.isArray(nedenler) || nedenler.length === 0) {
      return NextResponse.json({ error: 'En az 1 neden gerekli' }, { status: 400 })
    }

    if (nedenler.length > 3) {
      return NextResponse.json({ error: 'En fazla 3 neden seçilebilir' }, { status: 400 })
    }

    const { data: fbKaydi } = await supabase
      .from('cpr_feedback')
      .select('id, kullanici_id')
      .eq('id', feedback_id)
      .single()

    if (!fbKaydi) {
      return NextResponse.json({ error: 'Kayıt bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && fbKaydi.kullanici_id !== auth.user.kullanici_id) {
      return NextResponse.json({ success: false, error: 'Bu kaydı güncelleme yetkiniz yok' }, { status: 403 })
    }

    const { error } = await supabase
      .from('cpr_feedback')
      .update({ nedenler })
      .eq('id', feedback_id)

    if (error) throw error

    return NextResponse.json({ success: true })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}