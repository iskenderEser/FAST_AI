import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'

const LISTE_KOLONLARI =
  'id, atc_kodu, atc_kodu_4, urun_adi, etken_madde, kullanim_sekli, kub_adresi, ozellikler, populasyon_uyarilari, firma_id, aktif'

async function urunleriSayfaliGetir({ firma_id, yalnizAktif }) {
  const tumu = []
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    let query = supabase
      .from('urunler')
      .select(LISTE_KOLONLARI)
      .order('urun_adi', { ascending: true })
      .order('id', { ascending: true })
      .range(baslangic, baslangic + sayfaBoyutu - 1)

    if (yalnizAktif) {
      query = query.eq('aktif', true)
    }
    if (firma_id) {
      query = query.eq('firma_id', firma_id)
    }

    const { data, error } = await query
    if (error) throw error
    const parca = data || []
    tumu.push(...parca)
    if (parca.length < sayfaBoyutu) break
    baslangic += sayfaBoyutu
  }

  return tumu
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const istekFirmaId = searchParams.get('firma_id')
    const tumDurumlar =
      searchParams.get('tum_durumlar') === '1' &&
      (auth.user.rol === 'admin' || auth.user.rol === 'yonetici')

    if (auth.user.rol !== 'admin' && istekFirmaId && istekFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürünlerine erişemezsiniz' }, { status: 403 })
    }

    const firma_id = auth.user.rol === 'admin' ? istekFirmaId : auth.user.firma_id
    const urunListesi = await urunleriSayfaliGetir({
      firma_id,
      yalnizAktif: !tumDurumlar,
    })

    const urunIdleri = urunListesi.map(u => u.id).filter(Boolean)
    const endikasyonHaritasi = new Map()

    for (let i = 0; i < urunIdleri.length; i += 400) {
      const dilim = urunIdleri.slice(i, i + 400)
      const { data: endSatirlari, error: endHata } = await supabase
        .from('urun_endikasyonlar')
        .select('urun_id, sira, endikasyon, pozoloji')
        .in('urun_id', dilim)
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

    const zenginUrunler = urunListesi.map(u => {
      const endikasyonlar = endikasyonHaritasi.get(u.id) || []
      const ozellikSayisi = Array.isArray(u.ozellikler) ? u.ozellikler.length : 0
      const kubHazir = ozellikSayisi > 0 && endikasyonlar.length > 0
      return {
        id: u.id,
        atc_kodu: u.atc_kodu,
        atc_kodu_4: u.atc_kodu_4,
        urun_adi: u.urun_adi,
        etken_madde: u.etken_madde,
        kullanim_sekli: u.kullanim_sekli,
        kub_adresi: u.kub_adresi || '',
        kub_hazir: kubHazir,
        ozellik_sayisi: ozellikSayisi,
        populasyon_uyarilari: u.populasyon_uyarilari || {},
        firma_id: u.firma_id,
        aktif: u.aktif,
        endikasyonlar,
      }
    })

    return NextResponse.json({ success: true, urunler: zenginUrunler })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
