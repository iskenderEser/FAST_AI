import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'
import { kaydetAdminAudit } from '@/lib/adminAudit'

export const maxDuration = 120

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const govde = await request.json()
    const tegUrunId = govde?.teg_urun_id
    if (!tegUrunId) {
      return NextResponse.json({ success: false, error: 'Eksik parametre: teg_urun_id' }, { status: 400 })
    }

    const onKontrol = await tegUrunIcerikDoldur(tegUrunId, { yalnizOku: true })
    if (!onKontrol?.urun) {
      return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı' }, { status: 404 })
    }

    // Temsilci firma_id doğrudan eşleşmese bile firmanın teg_aktif yetkisi açıksa (örn. Test Firma) izin ver
    if (auth.user.rol !== 'admin' && onKontrol.urun.firma_id && onKontrol.urun.firma_id !== auth.user.firma_id) {
      const { supabase } = await import('@/lib/supabase')
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('teg_aktif')
        .eq('id', auth.user.firma_id)
        .maybeSingle()
      if (!fRow?.teg_aktif) {
        return NextResponse.json({ success: false, error: 'Başka bir firmanın TEG ürününe erişemezsiniz' }, { status: 403 })
      }
    }
    if (auth.user.rol === 'kullanici' && !onKontrol.urun.aktif) {
      return NextResponse.json({ success: false, error: 'Bu TEG ürünü tanıtıma kapalıdır' }, { status: 403 })
    }

    // Yönetici için veritabanında içerik zaten varsa DB'den döner; yeniden okutma yalnızca admin yetkisindedir
    const yenidenOku = auth.user.rol === 'admin' && govde?.yeniden_oku === true
    const sonuc = await tegUrunIcerikDoldur(tegUrunId, { yenidenOku })

    if (sonuc?.bulundu && sonuc?.urun && (auth.user.rol === 'admin' || auth.user.rol === 'yonetici')) {
      await kaydetAdminAudit({
        baslik: yenidenOku ? 'TEG etiket kartı yeniden okundu' : 'TEG etiket kartı doğrulandı',
        detay: `${sonuc.urun.urun_adi} · Takviye Edici Gıdalar`,
        yapi: 'teg',
        ikon: 'shield',
        kullanici_id: auth.user.kullanici_id,
        firma_id: sonuc.urun.firma_id || null,
      })
    }

    return NextResponse.json({
      success: true,
      bulundu: sonuc.bulundu,
      kaynak: sonuc.kaynak,
      urun: sonuc.urun,
    })
  } catch (err) {
    console.error('TEG içerik kartı yükleme hatası:', err.message)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
