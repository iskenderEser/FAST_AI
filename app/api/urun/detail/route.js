import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { urunKubDoldur } from '@/lib/urunKubDoldur'

export const maxDuration = 120

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')
    const yalnizOku = searchParams.get('hydrate') === '0'

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre: id' }, { status: 400 })
    }

    // Önce yetkiyi hızlıca doğrula (yetkisiz ürün için KÜB okuması tetiklenmesin)
    const onKontrol = await urunKubDoldur(id, { yalnizOku: true })
    if (!onKontrol?.urun) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && onKontrol.urun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
    }

    if (auth.user.rol === 'kullanici' && !onKontrol.urun.aktif) {
      return NextResponse.json({ success: false, error: 'Bu ürün tanıtıma kapalıdır' }, { status: 403 })
    }

    if (yalnizOku || onKontrol.urun.kub_hazir) {
      return NextResponse.json({
        success: true,
        urun: onKontrol.urun,
        kub_bulundu: onKontrol.bulundu,
        kub_kaynagi: onKontrol.kaynak,
      })
    }

    const sonuc = await urunKubDoldur(id, { yenidenOku: false })
    return NextResponse.json({
      success: true,
      urun: sonuc.urun,
      kub_bulundu: sonuc.bulundu,
      kub_kaynagi: sonuc.kaynak,
      esdeger_kullanildi: sonuc.esdeger_kullanildi,
      esdeger_urun_adi: sonuc.esdeger_urun_adi,
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
