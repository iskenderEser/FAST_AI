import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { getRakipBilgisi } from '@/lib/urunHavuzu'
import { getAlternatifPubmedKaniti } from '@/lib/pubmedHavuzu'
import { normalizeHastaProfili } from '@/lib/hastaProfili'

export const maxDuration = 60

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      urun_id,
      endikasyon,
      kullanim_sekli,
      rakip,
      rakip_etken,
      rakip_form,
      hasta_profili,
      haric_pmidler,
    } = await request.json()

    if (!urun_id || !String(endikasyon || '').trim()) {
      return NextResponse.json({ error: 'Ürün ve endikasyon bilgisi gerekli' }, { status: 400 })
    }

    const { data: urunKaydi } = await supabase
      .from('urunler')
      .select('id, firma_id, etken_madde, kullanim_sekli')
      .eq('id', urun_id)
      .eq('aktif', true)
      .single()

    if (!urunKaydi) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    let cozumlenenRakipEtken = String(rakip_etken || '').trim()
    if (!cozumlenenRakipEtken && String(rakip || '').trim()) {
      const rakipBilgi = await getRakipBilgisi({ rakip, rakip_etken, rakip_form })
      cozumlenenRakipEtken = rakipBilgi?.etkenMadde || ''
    }

    const sonuc = await getAlternatifPubmedKaniti({
      etken_madde: urunKaydi.etken_madde,
      rakip_etken: cozumlenenRakipEtken,
      endikasyon: String(endikasyon).trim(),
      kullanim_sekli: kullanim_sekli || urunKaydi.kullanim_sekli || '',
      hasta_profili: normalizeHastaProfili(hasta_profili),
      haric_pmidler: Array.isArray(haric_pmidler) ? haric_pmidler : [],
    })

    if (!sonuc.found || !sonuc.kanit) {
      return NextResponse.json({
        success: true,
        found: false,
        message: 'Kriterlere uyan başka klinik çalışma bulunamadı.',
      })
    }

    return NextResponse.json({
      success: true,
      found: true,
      kanit_duzeyi: sonuc.kanitDuzeyi,
      kanit: sonuc.kanit,
    })
  } catch (err) {
    console.error('Alternatif PubMed arama hatası:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
