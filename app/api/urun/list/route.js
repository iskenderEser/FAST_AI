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
      .select('id, atc_kodu, atc_kodu_4, urun_adi, etken_madde, kullanim_sekli, populasyon_uyarilari, firma_id')
      .eq('aktif', true)
      .order('urun_adi', { ascending: true })

    if (firma_id) {
      query = query.eq('firma_id', firma_id)
    }

    const { data, error } = await query
    if (error) throw error

    const urunListesi = data || []
    const urunIdleri = urunListesi.map(u => u.id).filter(Boolean)
    const endikasyonHaritasi = new Map()

    if (urunIdleri.length > 0) {
      const { data: endSatirlari, error: endHata } = await supabase
        .from('urun_endikasyonlar')
        .select('urun_id, sira, endikasyon, pozoloji')
        .in('urun_id', urunIdleri)
        .order('sira', { ascending: true })

      if (!endHata && Array.isArray(endSatirlari)) {
        for (const satir of endSatirlari) {
          if (!endikasyonHaritasi.has(satir.urun_id)) {
            endikasyonHaritasi.set(satir.urun_id, [])
          }
          endikasyonHaritasi.get(satir.urun_id).push({
            sira: satir.sira,
            endikasyon: satir.endikasyon,
            pozoloji: satir.pozoloji,
          })
        }
      }
    }

    const zenginUrunler = urunListesi.map(u => ({
      ...u,
      endikasyonlar: endikasyonHaritasi.get(u.id) || [],
    }))

    return NextResponse.json({ success: true, urunler: zenginUrunler })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}