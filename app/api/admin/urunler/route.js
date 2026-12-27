import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { hazirlaEndikasyonSatirlari, kaydetUrunEndikasyonlari } from '@/lib/urunEndikasyon'
import { titckAdresiMi } from '@/lib/kubClient'
import { sahipsizUrunuBul } from '@/lib/urunHavuzu'
import { sifirlaKatalogOnbellegi } from '@/app/api/urun/katalog/route'
import { kaydetAdminAudit } from '@/lib/adminAudit'
import { NextResponse } from 'next/server'

const POPULASYON_ANAHTARLARI = ['cocuk', 'ileri_yas', 'gebelik', 'bobrek', 'karaciger']

function temizlePopulasyonUyarilari(ham) {
  if (!ham || typeof ham !== 'object' || Array.isArray(ham)) return {}
  const sonuc = {}
  for (const anahtar of POPULASYON_ANAHTARLARI) {
    const metin = String(ham[anahtar] || '').trim()
    if (metin) sonuc[anahtar] = metin
  }
  return sonuc
}

export async function POST(request) {
  try {
    // Ürünler TİTCK merkezi kataloğundan gelir; manuel ürün ekleme yalnızca sistem adminine açıktır
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const {
      firma_id,
      urun_adi,
      etken_madde,
      endikasyonlar,
      atc_kodu,
      atc_kodu_4,
      atc_adi_4,
      kullanim_sekli,
      ozellikler,
      kub_adresi,
      populasyon_uyarilari,
      aktif,
    } = await request.json()

    const temizAtc4 = String(atc_kodu_4 || '').trim().toUpperCase()

    if (!urun_adi || !temizAtc4 || !firma_id) {
      return NextResponse.json({ error: 'Ürün adı, 4. seviye ATC kodu ve firma zorunlu' }, { status: 400 })
    }

    if (!/^[A-Z]\d{2}[A-Z]{1,2}$/.test(temizAtc4)) {
      return NextResponse.json({ error: 'ATC kodu 4. seviye (örn: J01FA) olmalıdır' }, { status: 400 })
    }

    if (kub_adresi && !titckAdresiMi(kub_adresi)) {
      return NextResponse.json({ error: 'KÜB adresi titck.gov.tr adresi olmalıdır' }, { status: 400 })
    }

    const { satirlar, hata: endikasyonHatasi } = hazirlaEndikasyonSatirlari(endikasyonlar)
    if (endikasyonHatasi) {
      return NextResponse.json({ error: endikasyonHatasi }, { status: 400 })
    }

    const ustAtc2 = (atc_kodu && /^[A-Z]\d{2}$/.test(String(atc_kodu).trim().toUpperCase()))
      ? String(atc_kodu).trim().toUpperCase()
      : temizAtc4.slice(0, 3)

    await supabase
      .from('atc_kodlari')
      .upsert(
        {
          kod: temizAtc4,
          aciklama: String(atc_adi_4 || `${temizAtc4} Alt Grubu`).trim(),
          seviye: 4,
          ust_kod: ustAtc2,
        },
        { onConflict: 'kod', ignoreDuplicates: true }
      )

    const urunVerisi = {
      firma_id,
      urun_adi,
      etken_madde: (etken_madde || '').trim(),
      atc_kodu: ustAtc2,
      atc_kodu_4: temizAtc4,
      kullanim_sekli: kullanim_sekli || '',
      ozellikler: ozellikler || [],
      kub_adresi: kub_adresi || '',
      populasyon_uyarilari: temizlePopulasyonUyarilari(populasyon_uyarilari),
      kullanim_sekli_editable: false,
      pozoloji_editable: false,
      ozellikler_editable: false,
      avantaj_editable: false,
      fayda_editable: false,
      aktif: aktif !== undefined ? aktif : true,
    }

    const sahipsiz = await sahipsizUrunuBul({ urun_adi, etken_madde, farmasotik_form: kullanim_sekli })
    let baglanan = null
    if (sahipsiz) {
      const { data: guncellenen, error: baglamaHatasi } = await supabase
        .from('urunler')
        .update(urunVerisi)
        .eq('id', sahipsiz.id)
        .is('firma_id', null)
        .select()
        .maybeSingle()
      if (baglamaHatasi) throw baglamaHatasi
      baglanan = guncellenen
    }

    let data = baglanan
    if (!data) {
      const { data: eklenen, error } = await supabase
        .from('urunler')
        .insert(urunVerisi)
        .select()
        .single()
      if (error) throw error
      data = eklenen
    }

    try {
      await kaydetUrunEndikasyonlari(data.id, satirlar)
    } catch (endikasyonKayitHatasi) {
      if (baglanan) await supabase.from('urunler').update({ firma_id: null }).eq('id', data.id)
      else await supabase.from('urunler').delete().eq('id', data.id)
      throw endikasyonKayitHatasi
    }

    sifirlaKatalogOnbellegi()
    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre: id' }, { status: 400 })
    }

    const { data: mevcutUrun } = await supabase
      .from('urunler')
      .select('id, firma_id')
      .eq('id', id)
      .single()

    if (!mevcutUrun) {
      return NextResponse.json({ error: 'Ürün bulunamadı' }, { status: 404 })
    }

    if (auth.user.rol === 'yonetici' && mevcutUrun.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürününü güncelleyemezsiniz' }, { status: 403 })
    }

    const govde = await request.json()

    // Firma yöneticisi yalnızca kendi firmasının ürününü aktif/pasif yapabilir; TİTCK KÜB verileri salt okunurdur
    if (auth.user.rol === 'yonetici') {
      if (typeof govde.aktif !== 'boolean') {
        return NextResponse.json({ error: 'Yalnızca aktif/pasif durumu değiştirilebilir' }, { status: 400 })
      }
      const { data, error } = await supabase
        .from('urunler')
        .update({ aktif: govde.aktif })
        .eq('id', id)
        .select()
        .single()
      if (error) throw error
      await kaydetAdminAudit({
        baslik: 'Ürün tanıtım durumu güncellendi',
        detay: `${data.urun_adi} · ${data.aktif ? 'Tanıtımda' : 'Tanıtım dışı'}`,
        yapi: 'med',
        ikon: 'box',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.firma_id || null,
      })
      return NextResponse.json({ success: true, data })
    }

    const {
      firma_id,
      urun_adi,
      etken_madde,
      endikasyonlar,
      atc_kodu,
      atc_kodu_4,
      atc_adi_4,
      kullanim_sekli,
      ozellikler,
      kub_adresi,
      populasyon_uyarilari,
      aktif,
    } = govde

    if (kub_adresi && !titckAdresiMi(kub_adresi)) {
      return NextResponse.json({ error: 'KÜB adresi titck.gov.tr adresi olmalıdır' }, { status: 400 })
    }

    let endikasyonSatirlari = null
    if (endikasyonlar !== undefined) {
      const { satirlar, hata: endikasyonHatasi } = hazirlaEndikasyonSatirlari(endikasyonlar)
      if (endikasyonHatasi) {
        return NextResponse.json({ error: endikasyonHatasi }, { status: 400 })
      }
      endikasyonSatirlari = satirlar
    }

    const updateData = {
      kullanim_sekli_editable: false,
      pozoloji_editable: false,
      ozellikler_editable: false,
    }
    if (firma_id) updateData.firma_id = firma_id
    if (urun_adi !== undefined) updateData.urun_adi = urun_adi
    if (etken_madde !== undefined) updateData.etken_madde = (etken_madde || '').trim()

    if (atc_kodu_4 !== undefined) {
      const temizAtc4 = String(atc_kodu_4 || '').trim().toUpperCase()
      if (!/^[A-Z]\d{2}[A-Z]{1,2}$/.test(temizAtc4)) {
        return NextResponse.json({ error: 'ATC kodu 4. seviye (örn: J01FA) olmalıdır' }, { status: 400 })
      }
      const ustAtc2 = temizAtc4.slice(0, 3)
      await supabase
        .from('atc_kodlari')
        .upsert(
          {
            kod: temizAtc4,
            aciklama: String(atc_adi_4 || `${temizAtc4} Alt Grubu`).trim(),
            seviye: 4,
            ust_kod: ustAtc2,
          },
          { onConflict: 'kod', ignoreDuplicates: true }
        )
      updateData.atc_kodu_4 = temizAtc4
      updateData.atc_kodu = ustAtc2
    } else if (atc_kodu !== undefined) {
      updateData.atc_kodu = atc_kodu
    }
    if (kullanim_sekli !== undefined) updateData.kullanim_sekli = kullanim_sekli
    if (ozellikler !== undefined) updateData.ozellikler = ozellikler
    if (kub_adresi !== undefined) updateData.kub_adresi = kub_adresi || ''
    if (populasyon_uyarilari !== undefined) {
      updateData.populasyon_uyarilari = temizlePopulasyonUyarilari(populasyon_uyarilari)
    }
    if (aktif !== undefined) updateData.aktif = aktif

    const { data, error } = await supabase
      .from('urunler')
      .update(updateData)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    if (endikasyonSatirlari) await kaydetUrunEndikasyonlari(data.id, endikasyonSatirlari)
    sifirlaKatalogOnbellegi()
    await kaydetAdminAudit({
      baslik: 'Ürün tanıtım durumu güncellendi',
      detay: `${data.urun_adi} · ${data.aktif ? 'Tanıtımda' : 'Tanıtım dışı'}`,
      yapi: 'med',
      ikon: 'box',
      kullanici_id: auth.user.kullanici_id,
      firma_id: data.firma_id || null,
    })
    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
