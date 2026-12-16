import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { data, error } = await supabase
      .from('firmalar')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { firma_kodu, firma_adi } = await request.json()

    if (!firma_kodu || !firma_adi) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .insert({ firma_kodu, firma_adi })
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { id, aktif } = await request.json()

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const { data, error } = await supabase
      .from('firmalar')
      .update({ aktif })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}