import { supabase } from '@/lib/supabase'
import { attachSessionCookie, isRecentTrustedSession } from '@/lib/auth'
import {
  normalizePhone,
  getCandidatePhoneHashes,
  upgradePhoneHashIfNeeded
} from '@/lib/phone'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const { telefon, device_id, gps_lat, gps_lon, otp_code, firma_kodu } = await request.json()

    if (!telefon || !device_id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const normalizedTelefon = normalizePhone(telefon)
    const candidateHashes = getCandidatePhoneHashes(telefon)

    // 1. Kullanıcıyı çek (hem yeni HMAC özeti hem geçiş sürecindeki eski özetle uyumlu)
    const { data: kullanici } = await supabase
      .from('kullanicilar')
      .select('id, rol, firma_id, ad_soyad, telefon_hash')
      .in('telefon_hash', candidateHashes)
      .eq('aktif', true)
      .single()

    if (!kullanici) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    }

    // 2. kullanici rolü için OTP zorunlu
    if (kullanici.rol === 'kullanici') {

      if (!otp_code || otp_code === 'BYPASS') {
        return NextResponse.json({ success: false, otp_required: true })
      }

      // SESSION_BYPASS — 24 saat + aynı cihaz + 500m GPS ve firma kodu koşullarını sunucuda doğrula
      if (otp_code === 'SESSION_BYPASS') {
        if (!firma_kodu) {
          return NextResponse.json({ error: 'Firma kodu gerekli' }, { status: 400 })
        }

        const { data: firma } = await supabase
          .from('firmalar')
          .select('id')
          .eq('firma_kodu', firma_kodu)
          .eq('aktif', true)
          .single()

        if (!firma || firma.id !== kullanici.firma_id) {
          return NextResponse.json({ error: 'Geçersiz firma kodu' }, { status: 401 })
        }

        const { data: session } = await supabase
          .from('sessions')
          .select('id, son_giris, gps_lat, gps_lon')
          .eq('kullanici_id', kullanici.id)
          .eq('device_id', device_id)
          .order('son_giris', { ascending: false })
          .limit(1)
          .single()

        if (!isRecentTrustedSession(session, gps_lat, gps_lon)) {
          return NextResponse.json(
            { success: false, otp_required: true, error: 'Hızlı giriş doğrulanamadı, SMS kodu gerekli' },
            { status: 401 }
          )
        }
      } else {
        // OTP'yi Supabase'den oku
        const { data: stored } = await supabase
          .from('otp_store')
          .select('telefon_hash, code, expiry')
          .in('telefon_hash', candidateHashes)
          .limit(1)
          .single()

        if (!stored) {
          return NextResponse.json({ error: 'OTP bulunamadı, yeniden kod isteyin' }, { status: 401 })
        }

        if (Date.now() > stored.expiry) {
          await supabase.from('otp_store').delete().in('telefon_hash', candidateHashes)
          return NextResponse.json({ error: 'OTP süresi doldu' }, { status: 401 })
        }

        if (stored.code !== otp_code) {
          return NextResponse.json({ error: 'Hatalı kod' }, { status: 401 })
        }

        // OTP doğrulandı — sil
        await supabase.from('otp_store').delete().in('telefon_hash', candidateHashes)
      }
    }

    // Eski özetle kayıtlı kullanıcıysa güvenli HMAC özetine yükselt
    await upgradePhoneHashIfNeeded(kullanici.id, kullanici.telefon_hash, normalizedTelefon)

    // 3. Session oluştur
    await supabase
      .from('sessions')
      .upsert({
        kullanici_id: kullanici.id,
        device_id,
        gps_lat:     gps_lat || null,
        gps_lon:     gps_lon || null,
        son_giris:   new Date().toISOString()
      }, {
        onConflict: 'kullanici_id, device_id'
      })

    const response = NextResponse.json({
      success:      true,
      kullanici_id: kullanici.id,
      rol:          kullanici.rol,
      firma_id:     kullanici.firma_id,
      ad_soyad:     kullanici.ad_soyad
    })

    return attachSessionCookie(response, {
      kullanici_id: kullanici.id,
      rol:          kullanici.rol,
      firma_id:     kullanici.firma_id
    })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}