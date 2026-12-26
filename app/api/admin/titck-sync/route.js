import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { bulVeIndirGuncelTitckExcel, senkronizeTitckKatalogu } from '@/lib/titckKatalog'
import { sifirlaKatalogOnbellegi } from '@/app/api/urun/katalog/route'

export const maxDuration = 180

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const { buffer, dosyaAdi, dosyaUrl } = await bulVeIndirGuncelTitckExcel()
    const sonuc = await senkronizeTitckKatalogu({ supabase, buffer })
    sifirlaKatalogOnbellegi()

    return NextResponse.json({
      success: true,
      dosya_adi: dosyaAdi,
      dosya_url: dosyaUrl,
      ...sonuc,
    })
  } catch (err) {
    console.error('TİTCK katalog senkronizasyon hatası:', err.message)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
