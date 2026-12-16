import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { normalizePhone, hashPhoneSecure, getCandidatePhoneHashes } from '@/lib/phone'
import { NextResponse } from 'next/server'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const istekFirmaId = searchParams.get('firma_id')
    const firma_id = auth.user.rol === 'admin' ? istekFirmaId : (istekFirmaId || auth.user.firma_id)

    if (!firma_id) {
      return NextResponse.json({ error: 'Firma bilgisi gerekli' }, { status: 400 })
    }

    if (auth.user.rol === 'yonetici' && firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın kullanıcılarını görüntüleyemezsiniz' }, { status: 403 })
    }

    const { data, error } = await supabase
      .from('kullanicilar')
      .select('*')
      .eq('firma_id', firma_id)
      .order('created_at', { ascending: false })

    if (error) throw error

    return NextResponse.json({ success: true, data })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { firma_id, ad_soyad, telefon, rol } = await request.json()
    const hedefFirmaId = auth.user.rol === 'admin' ? firma_id : (firma_id || auth.user.firma_id)
    const hedefRol = rol || 'kullanici'

    if (!hedefFirmaId || !ad_soyad || !telefon) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    if (!['kullanici', 'yonetici', 'admin'].includes(hedefRol)) {
      return NextResponse.json({ error: 'Geçersiz rol' }, { status: 400 })
    }

    if (auth.user.rol === 'yonetici') {
      if (hedefFirmaId !== auth.user.firma_id) {
        return NextResponse.json({ success: false, error: 'Başka bir firmaya kullanıcı ekleyemezsiniz' }, { status: 403 })
      }
      if (hedefRol === 'admin') {
        return NextResponse.json({ success: false, error: 'Admin rolünde kullanıcı ekleyemezsiniz' }, { status: 403 })
      }
    }

    const normalizedTelefon = normalizePhone(telefon)
    const candidateHashes = getCandidatePhoneHashes(telefon)
    const telefon_hash = hashPhoneSecure(normalizedTelefon)
    const telefon_son4 = normalizedTelefon.slice(-4)

    // Aynı telefon numarası kayıtlı mı kontrol et (eski ve yeni özetlerle)
    const { data: mevcutKullanicilar } = await supabase
      .from('kullanicilar')
      .select('id, ad_soyad, firma_id')
      .in('telefon_hash', candidateHashes)
      .limit(1)

    if (mevcutKullanicilar && mevcutKullanicilar.length > 0) {
      return NextResponse.json({
        error: 'Bu telefon numarası zaten kayıtlı.'
      }, { status: 409 })
    }

    const { data, error } = await supabase
      .from('kullanicilar')
      .insert({
        firma_id: hedefFirmaId,
        ad_soyad,
        telefon_hash,
        telefon_son4,
        rol: hedefRol
      })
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
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { id, aktif } = await request.json()

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const { data: hedefKullanici } = await supabase
      .from('kullanicilar')
      .select('id, firma_id, rol')
      .eq('id', id)
      .single()

    if (!hedefKullanici) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol === 'yonetici') {
      if (hedefKullanici.firma_id !== auth.user.firma_id || hedefKullanici.rol === 'admin') {
        return NextResponse.json({ success: false, error: 'Bu kullanıcı üzerinde işlem yetkiniz yok' }, { status: 403 })
      }
    }

    const { data, error } = await supabase
      .from('kullanicilar')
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