import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { cozumleUrunSinifi, cozumleTibbiCihazRakipGrubu } from '@/lib/tibbiCihazHelper'
import { okuUrunBolgeKunyesi, uretKanitliBolgeEtiketi } from '@/lib/tegBolgeTaksonomisi'

function cozumleKatalogBolgeKunyesi(u) {
  const mevcut = okuUrunBolgeKunyesi(u)
  if (mevcut.bolge_etiketleri.length > 0 || u?.yas_ve_kullanim?.etiket_kanit_durumu === 'inceleme_bekliyor') {
    return mevcut
  }
  return uretKanitliBolgeEtiketi(u)
}

const RAKIP_ONBELLEK_MS = 5 * 60 * 1000
let rakipOnbellek = { zaman: 0, veri: null }
let rakipYukleniyor = null

async function tumAktifTegRakipleriniOku() {
  const tumu = []
  const sayfaBoyutu = 1000
  let baslangic = 0

  while (true) {
    const { data, error } = await supabase
      .from('teg_urunler')
      .select('id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, farmasotik_form, bilesenler, mevzuat_uyarisi, yas_ve_kullanim')
      .eq('aktif', true)
      .not('barkod', 'like', 'TEST-%')
      .order('urun_adi', { ascending: true })
      .order('id', { ascending: true })
      .range(baslangic, baslangic + sayfaBoyutu - 1)

    if (error) throw error
    const parca = data || []
    for (const u of parca) {
      const sinif = cozumleUrunSinifi(u)
      const kunye = cozumleKatalogBolgeKunyesi(u)
      tumu.push({
        id: u.id,
        barkod: u.barkod,
        urun_adi: u.urun_adi,
        marka: u.marka || '',
        ana_firma: u.ana_firma || '',
        firma_id: u.firma_id || null,
        alt_kategori: u.alt_kategori || '',
        farmasotik_form: u.farmasotik_form || '',
        mevzuat_uyarisi: u.mevzuat_uyarisi || '',
        urun_sinifi: sinif,
        tc_rakip_grubu: sinif === 'tibbi_cihaz' ? cozumleTibbiCihazRakipGrubu(u) : '',
        bolge_etiketleri: kunye.bolge_etiketleri,
        etiket_kanit_durumu: kunye.etiket_kanit_durumu,
        icerik_hazir: Array.isArray(u.bilesenler) && u.bilesenler.length > 0,
      })
    }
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
    const mode = searchParams.get('mode') || 'own'

    if (mode === 'competitors') {
      const simdi = Date.now()
      if (rakipOnbellek.veri && simdi - rakipOnbellek.zaman < RAKIP_ONBELLEK_MS) {
        return NextResponse.json({ success: true, katalog: rakipOnbellek.veri })
      }
      if (!rakipYukleniyor) {
        rakipYukleniyor = tumAktifTegRakipleriniOku()
          .then(veri => {
            rakipOnbellek = { zaman: Date.now(), veri }
            return veri
          })
          .finally(() => {
            rakipYukleniyor = null
          })
      }
      const katalog = await rakipYukleniyor
      return NextResponse.json({ success: true, katalog })
    }

    // mode === 'own'
    const isAdmin = auth.user.rol === 'admin'
    let firmaBilgi = null

    if (!isAdmin) {
      if (!auth.user.firma_id) {
        return NextResponse.json({
          success: true,
          urunler: [],
          has_teg_products: false,
          beseri_aktif: true,
          teg_aktif: false,
        })
      }
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('id, beseri_aktif, teg_aktif')
        .eq('id', auth.user.firma_id)
        .maybeSingle()
      firmaBilgi = fRow || null
    }

    let query = supabase
      .from('teg_urunler')
      .select('id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, farmasotik_form, mevzuat_uyarisi, yas_ve_kullanim, bilesenler, ozellikler, icerik_adresi')
      .eq('aktif', true)
      .order('urun_adi', { ascending: true })

    if (!isAdmin) {
      query = query.eq('firma_id', auth.user.firma_id)
    } else {
      const istekFirmaId = String(searchParams.get('firma_id') || '').trim()
      if (istekFirmaId) {
        query = query.eq('firma_id', istekFirmaId)
      } else {
        const arama = String(searchParams.get('arama') || '').trim().replace(/[\\%_(),]/g, ' ')
        if (arama) {
          query = query.or(`urun_adi.ilike.%${arama}%,barkod.ilike.%${arama}%,marka.ilike.%${arama}%,ana_firma.ilike.%${arama}%`)
        }
        query = query.limit(500)
      }
    }

    const { data, error } = await query
    if (error) throw error

    let satirlar = data || []

    // Firma için TEG portföyü açık (teg_aktif=true) ama henüz özel bir TEG markası firma_id ile bağlanmamışsa (örn. Test Firma), genel aktif katalogdan seçim yapılabilsin
    if (!isAdmin && satirlar.length === 0 && Boolean(firmaBilgi?.teg_aktif)) {
      const { data: genelSatirlar, error: genelErr } = await supabase
        .from('teg_urunler')
        .select('id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, farmasotik_form, mevzuat_uyarisi, yas_ve_kullanim, bilesenler, ozellikler, icerik_adresi')
        .eq('aktif', true)
        .order('urun_adi', { ascending: true })
        .limit(500)
      if (!genelErr && Array.isArray(genelSatirlar)) {
        satirlar = genelSatirlar
      }
    }

    const urunler = satirlar.map(u => {
      const sinif = cozumleUrunSinifi(u)
      const kunye = cozumleKatalogBolgeKunyesi(u)
      return {
        ...u,
        urun_sinifi: sinif,
        tc_rakip_grubu: sinif === 'tibbi_cihaz' ? cozumleTibbiCihazRakipGrubu(u) : '',
        bolge_etiketleri: kunye.bolge_etiketleri,
        etiket_kanit_durumu: kunye.etiket_kanit_durumu,
        etki_mekanizmasi: u.yas_ve_kullanim?.etki_mekanizmasi || '',
        icerik_hazir: Array.isArray(u.bilesenler) && u.bilesenler.length > 0,
      }
    })

    const beseriAktif = isAdmin ? true : (firmaBilgi ? firmaBilgi.beseri_aktif !== false : true)
    const tegAktif = isAdmin ? true : (Boolean(firmaBilgi?.teg_aktif) || urunler.length > 0)

    return NextResponse.json({
      success: true,
      urunler,
      has_teg_products: tegAktif && urunler.length > 0,
      beseri_aktif: beseriAktif,
      teg_aktif: tegAktif,
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
