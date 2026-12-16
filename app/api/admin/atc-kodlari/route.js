import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { data, error } = await supabase
      .from('atc_kodlari')
      .select('kod, aciklama')
      .eq('seviye', 2)
      .order('kod', { ascending: true })

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}