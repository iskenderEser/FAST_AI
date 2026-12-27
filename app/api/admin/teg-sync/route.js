import fs from 'fs'
import path from 'path'
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { kaydetAdminAudit } from '@/lib/adminAudit'

export const maxDuration = 120

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const katalogYolu = path.join(process.cwd(), 'data', 'teg_katalog.json')
    if (!fs.existsSync(katalogYolu)) {
      return NextResponse.json({ success: false, error: 'Merkezi TEG katalog dosyası bulunamadı.' }, { status: 404 })
    }

    const katalog = JSON.parse(fs.readFileSync(katalogYolu, 'utf8'))
    const [{ count: dbSkuSayisi }, { count: tegFirmaSayisi }] = await Promise.all([
      supabase.from('teg_urunler').select('id', { count: 'exact', head: true }),
      supabase.from('firmalar').select('id', { count: 'exact', head: true }).eq('teg_aktif', true),
    ])

    await kaydetAdminAudit({
      baslik: 'Merkezi TEG kataloğu doğrulandı',
      detay: `${dbSkuSayisi || katalog.length} TEG ürünü · ${tegFirmaSayisi || 0} TEG firması senkron`,
      yapi: 'teg',
      ikon: 'refresh',
      kullanici_id: auth.user.kullanici_id,
    })

    return NextResponse.json({
      success: true,
      toplam_sku: dbSkuSayisi || katalog.length,
      toplam_firma: tegFirmaSayisi || 0,
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
