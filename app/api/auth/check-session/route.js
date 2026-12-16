import { supabase } from '@/lib/supabase'
import { isRecentTrustedSession } from '@/lib/auth'
import { getCandidatePhoneHashes } from '@/lib/phone'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const { telefon, telefon_hash, device_id, gps_lat, gps_lon, firma_kodu } = await request.json()

    if ((!telefon && !telefon_hash) || !device_id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const candidateHashes = telefon ? getCandidatePhoneHashes(telefon) : [telefon_hash]

    const { data: kullanici, error } = await supabase
      .from('kullanicilar')
      .select('id, aktif, firma_id')
      .in('telefon_hash', candidateHashes)
      .eq('aktif', true)
      .single()

    if (error || !kullanici) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    }

    if (firma_kodu) {
      const { data: firma } = await supabase
        .from('firmalar')
        .select('id')
        .eq('firma_kodu', firma_kodu)
        .eq('aktif', true)
        .single()

      if (!firma || firma.id !== kullanici.firma_id) {
        return NextResponse.json({ success: true, skip_otp: false })
      }
    }

    const { data: session } = await supabase
      .from('sessions')
      .select('id, son_giris, gps_lat, gps_lon')
      .eq('kullanici_id', kullanici.id)
      .eq('device_id', device_id)
      .order('son_giris', { ascending: false })
      .limit(1)
      .single()

    if (isRecentTrustedSession(session, gps_lat, gps_lon)) {
      return NextResponse.json({ success: true, skip_otp: true })
    }

    return NextResponse.json({ success: true, skip_otp: false })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}