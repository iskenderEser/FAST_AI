import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { urunKubDoldur } from '@/lib/urunKubDoldur'
import { kaydetAdminAudit } from '@/lib/adminAudit'

export const maxDuration = 120

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const govde = await request.json()
    const urunId = govde?.urun_id
    if (!urunId) {
      return NextResponse.json({ error: 'Eksik parametre: urun_id' }, { status: 400 })
    }

    const onKontrol = await urunKubDoldur(urunId, { yalnizOku: true })
    if (!onKontrol?.urun) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && onKontrol.urun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürününe erişemezsiniz' }, { status: 403 })
    }

    // Yönetici için veritabanında zaten KÜB varsa salt okunur mevcut veri döner; yeniden okutma yalnızca admin yetkisindedir
    const yenidenOku = auth.user.rol === 'admin' && govde?.yeniden_oku === true
    const sonuc = await urunKubDoldur(urunId, { yenidenOku })

    if (sonuc?.bulundu && sonuc?.urun) {
      await kaydetAdminAudit({
        baslik: yenidenOku ? 'KÜB kartı TİTCK kaynağından yenilendi' : 'KÜB kartı doğrulandı',
        detay: `${sonuc.urun.urun_adi} · Beşeri Tıbbi Ürünler`,
        yapi: 'med',
        ikon: 'file',
        kullanici_id: auth.user.kullanici_id,
        firma_id: sonuc.urun.firma_id || null,
      })
    }

    return NextResponse.json({
      success: true,
      bulundu: sonuc.bulundu,
      kaynak: sonuc.kaynak,
      esdeger_kullanildi: sonuc.esdeger_kullanildi,
      esdeger_urun_adi: sonuc.esdeger_urun_adi,
      urun: sonuc.urun,
    })
  } catch (err) {
    console.error('Ürün KÜB yükleme hatası:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
