import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'
import { tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'
import { getAlternatifPubmedKaniti } from '@/lib/pubmedHavuzu'
import {
  cozumleTegProfil,
  ayiklaTegPubmedEtkeni,
  cozumleTegPubmedHedefi,
} from '@/lib/tegPubmedHelper'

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
      yas_grubu = '11+ yaş',
      cinsiyet = 'genel',
      haric_pmidler = [],
    } = await request.json()

    if (!teg_urun_id || !String(beyan_metni || '').trim()) {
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

    if (auth.user.rol !== 'admin' && anaUrun.firma_id && anaUrun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
    }

    const etkenMadde = ayiklaTegPubmedEtkeni(anaUrun, beyan_metni)
    const rakipEtken = rakipSonuc?.urun ? ayiklaTegPubmedEtkeni(rakipSonuc.urun, '') : ''
    const hedefEndikasyon = cozumleTegPubmedHedefi({
      beyanMetni: beyan_metni,
      beyanModu: beyan_modu,
      altKategori: anaUrun.alt_kategori,
    })
    const profil = cozumleTegProfil(yas_grubu, cinsiyet)

    if (!etkenMadde || !hedefEndikasyon) {
      return NextResponse.json({
        success: true,
        found: false,
        message: 'Kriterlere uyan başka klinik çalışma bulunamadı.',
      })
    }

    const sonuc = await getAlternatifPubmedKaniti({
      etken_madde: etkenMadde,
      rakip_etken: rakipEtken,
      endikasyon: hedefEndikasyon,
      kullanim_sekli: anaUrun.farmasotik_form || 'Oral takviye',
      hasta_profili: profil.pubmedProfili,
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
    console.error('TEG alternatif PubMed arama hatası:', err.message)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
