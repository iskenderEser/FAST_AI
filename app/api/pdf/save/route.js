import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      kullanici_id: istekKullaniciId,
      feedback_id,
      feedback_ids,
      tarih,
      urun,
      tedavi_alani,
      kullanim_sekli,
      pozoloji,
      claim,
      ogrenme_stili,
      stil_cprlar
    } = await request.json()

    if (auth.user.rol !== 'admin' && istekKullaniciId && istekKullaniciId !== auth.user.kullanici_id) {
      return NextResponse.json({ success: false, error: 'Başka bir kullanıcı adına kayıt yapılamaz' }, { status: 403 })
    }

    const kullanici_id = auth.user.rol === 'admin' ? (istekKullaniciId || auth.user.kullanici_id) : auth.user.kullanici_id

    if (!kullanici_id) {
      return NextResponse.json({ error: 'Kullanıcı bilgisi gerekli' }, { status: 400 })
    }

    // pdf_stock'a kaydet
    const { data, error } = await supabase
      .from('pdf_stock')
      .insert({
        kullanici_id,
        urun,
        tedavi_alani,
        kullanim_sekli,
        pozoloji,
        claim,
        ogrenme_stili,
        stil_cprlar
      })
      .select()
      .single()

    if (error) throw error

    // PDF içine giren tüm üretilmiş stillerin cpr_feedback kayıtlarını arsivlendi: true yap
    const arsivlenecekIdler = Array.isArray(feedback_ids) && feedback_ids.length > 0
      ? Array.from(new Set(feedback_ids.filter(Boolean)))
      : (feedback_id ? [feedback_id] : [])

    if (arsivlenecekIdler.length > 0) {
      const { error: feedbackError } = await supabase
        .from('cpr_feedback')
        .update({ arsivlendi: true })
        .in('id', arsivlenecekIdler)
        .eq('kullanici_id', kullanici_id)

      if (feedbackError) {
        console.error('Feedback güncelleme hatası:', feedbackError.message)
      }
    }

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}