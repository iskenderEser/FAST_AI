import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'
import { getAlternatifTegPubmedKaniti } from '@/lib/tegPubmedHavuzu'

export const maxDuration = 60

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      teg_urun_id,
      rakip_teg_id,
      beyan_metni,
      beyan_modu = 'resmi_beyan',
      ihtiyac_cumlesi = '',
      yas_grubu = '11+ yaş',
      cinsiyet = 'genel',
      haric_pmidler = [],
    } = await request.json()

    const temizBeyan = String(beyan_metni || '').trim()
    const temizIhtiyac = String(ihtiyac_cumlesi || '').trim().replace(/^["'“”«»\s]+|["'“”«».\s]+$/g, '')

    if (!teg_urun_id || !temizBeyan) {
      return NextResponse.json({ success: false, error: 'TEG ürünü ve tanıtım beyanı gereklidir.' }, { status: 400 })
    }

    const [anaSonuc, rakipSonuc] = await Promise.all([
      tegUrunIcerikDoldur(teg_urun_id, { yalnizOku: true }),
      rakip_teg_id ? tegUrunIcerikDoldur(rakip_teg_id, { yalnizOku: true }) : Promise.resolve(null),
    ])

    const anaUrun = anaSonuc?.urun
    if (!anaUrun || !anaUrun.aktif) {
      return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı.' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && anaUrun.firma_id !== auth.user.firma_id) {
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('teg_aktif')
        .eq('id', auth.user.firma_id)
        .maybeSingle()
      if (!fRow?.teg_aktif) {
        return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
      }
    }

    const sonuc = await getAlternatifTegPubmedKaniti({
      ana_urun: anaUrun,
      rakip_urun: rakipSonuc?.urun || null,
      beyan_metni: temizBeyan,
      beyan_modu,
      ihtiyac_cumlesi: temizIhtiyac,
      yas_grubu,
      cinsiyet,
      haric_pmidler: Array.isArray(haric_pmidler) ? haric_pmidler : [],
    })

    if (!sonuc.found || !sonuc.kanit) {
      return NextResponse.json({
        success: true,
        found: false,
        message: 'Kriterlere uyan başka bilimsel çalışma bulunamadı.',
      })
    }

    return NextResponse.json({
      success: true,
      found: true,
      kanit_duzeyi: sonuc.kanitDuzeyi,
      kanit: sonuc.kanit,
    })
  } catch (err) {
    console.error('TEG alternatif PubMed arama hatası:', err.message)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
