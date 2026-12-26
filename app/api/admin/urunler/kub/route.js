import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { kubOku } from '@/lib/kubClient'
import { havuzdaBul, adNorm } from '@/lib/urunHavuzu'

// KÜB web'de arandığı için yanıt uzun sürebilir (saniye)
export const maxDuration = 120

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const govde = await request.json()
    const urun_adi = String(govde.urun_adi || '').trim()
    const etken_madde = String(govde.etken_madde || '').trim()
    const kullanim_sekli = String(govde.kullanim_sekli || '').trim()

    if (!urun_adi || !etken_madde || !kullanim_sekli) {
      return NextResponse.json({ error: 'Ürün adı, etken madde ve farmasötik form gerekli' }, { status: 400 })
    }

    // Yönetici yeniden okutmak isterse kayıtlı bilgi atlanır
    const yenidenOku = govde.yeniden_oku === true
    const aranan = { urun_adi, etken_madde, farmasotik_form: kullanim_sekli }
    const kayitli = yenidenOku ? null : await havuzdaBul(aranan, { yalnizKub: true })
    if (kayitli) {
      return NextResponse.json({
        success: true,
        bulundu: true,
        kub_adresi: kayitli.kub_adresi,
        ozellikler: kayitli.ozellikler,
        endikasyonlar: kayitli.endikasyonlar,
        populasyon_uyarilari: kayitli.populasyon_uyarilari || {},
      })
    }

    let kub = await kubOku({ ...aranan, esdegerKabul: false, yenidenOku })
    let esdegerKullanildi = false
    if (!kub) {
      kub = await kubOku({ ...aranan, esdegerKabul: true, yenidenOku })
      if (kub && kub.urun_adi && adNorm(kub.urun_adi) !== adNorm(urun_adi)) {
        esdegerKullanildi = true
      }
    }
    if (!kub) return NextResponse.json({ success: true, bulundu: false })

    return NextResponse.json({
      success: true,
      bulundu: true,
      kub_adresi: kub.kaynak,
      ozellikler: kub.ozellikler,
      endikasyonlar: kub.endikasyonlar,
      populasyon_uyarilari: kub.populasyon_uyarilari || {},
      esdeger_kullanildi: esdegerKullanildi,
      esdeger_urun_adi: esdegerKullanildi ? kub.urun_adi : '',
    })
  } catch (err) {
    console.error('KÜB okuma hatası:', err.message)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
