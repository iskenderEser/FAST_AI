import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { olusturFormulasyonOdagiSecenekleri, olusturTibbiCihazVarsayilanAmac, tegUrunIcerikDoldur } from '@/lib/tegIcerikDoldur'
import { tegIcerikOku } from '@/lib/tegIcerikClient'
import { cozumleUrunSinifi, etiketUrunSinifi } from '@/lib/tibbiCihazHelper'
import { okuUrunBolgeKunyesi, uretKanitliBolgeEtiketi, BOLGE_MAP } from '@/lib/tegBolgeTaksonomisi'
import { kaydetAdminAudit } from '@/lib/adminAudit'

const LISTE_KOLONLARI =
  'id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, kategori_kaynagi, firma_kaynagi, veri_kaynagi, barkod_uyarisi, mevzuat_uyarisi, farmasotik_form, icerik_adresi, bilesenler, ozellikler, yas_ve_kullanim, aktif, updated_at'

const BILINMEYEN_ETIKET = '(Firma Bilinmiyor)'

function temizleLikeArama(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/[\\%_(),]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const isAdmin = auth.user.rol === 'admin'
    const idParam = searchParams.get('id')

    // Tek ürün detayı (salt okunur inceleme ekranı)
    if (idParam) {
      const { data: urun, error } = await supabase
        .from('teg_urunler')
        .select(LISTE_KOLONLARI)
        .eq('id', idParam)
        .single()

      if (error || !urun) {
        return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı.' }, { status: 404 })
      }
      if (!isAdmin && urun.firma_id !== auth.user.firma_id) {
        return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
      }

      const { data: beyanlar } = await supabase
        .from('teg_urun_beyanlari')
        .select('id, sira, saglik_beyani_id, beyan_metni, pozoloji')
        .eq('teg_urun_id', urun.id)
        .order('sira', { ascending: true })

      const sinif = cozumleUrunSinifi(urun)
      const icerikHazir = Array.isArray(urun.bilesenler) && urun.bilesenler.length > 0
      const beyanModu = sinif === 'tibbi_cihaz' ? 'ifu_kullanim_amaci' : 'resmi_beyan'
      const resmiListe = (beyanlar || []).map(b => ({ ...b, beyan_modu: beyanModu }))
      const sonBeyanlar = resmiListe.length > 0
        ? resmiListe
        : (icerikHazir
            ? (sinif === 'tibbi_cihaz'
                ? olusturTibbiCihazVarsayilanAmac(urun)
                : olusturFormulasyonOdagiSecenekleri(urun))
            : [])

      const kunye = okuUrunBolgeKunyesi(urun)
      const etkinKunye =
        kunye.bolge_etiketleri.length > 0 || urun?.yas_ve_kullanim?.etiket_kanit_durumu
          ? kunye
          : uretKanitliBolgeEtiketi(urun, { beyanlar: sonBeyanlar })

      return NextResponse.json({
        success: true,
        urun: {
          ...urun,
          urun_sinifi: sinif,
          etki_mekanizmasi: urun.yas_ve_kullanim?.etki_mekanizmasi || '',
          bolge_etiketleri: etkinKunye.bolge_etiketleri,
          etiket_kanit_durumu: etkinKunye.etiket_kanit_durumu,
          etiket_kaynak_tipi: etkinKunye.etiket_kaynak_tipi,
          etiket_kaynak_detayi: etkinKunye.etiket_kaynak_detayi,
          etiket_kaynak_url: etkinKunye.etiket_kaynak_url,
          etiket_guncelleme: etkinKunye.etiket_guncelleme,
          beyanlar: sonBeyanlar,
          resmi_beyan_sayisi: resmiListe.length,
          icerik_hazir: icerikHazir,
        },
      })
    }

    const istekFirmaId = searchParams.get('firma_id')
    if (!isAdmin && istekFirmaId && istekFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın TEG ürünlerine erişemezsiniz.' }, { status: 403 })
    }

    const anaFirma = isAdmin ? (searchParams.get('ana_firma') || '').trim() : ''
    const hedefFirmaId = isAdmin ? (istekFirmaId || '').trim() : auth.user.firma_id
    const durum = (searchParams.get('durum') || 'tumu').trim()
    const arama = temizleLikeArama(searchParams.get('arama') || '')
    const sayfa = Math.max(1, parseInt(searchParams.get('sayfa') || '1', 10) || 1)
    const sayfaBoyutu = Math.min(100, Math.max(10, parseInt(searchParams.get('sayfa_boyutu') || '50', 10) || 50))
    const bas = (sayfa - 1) * sayfaBoyutu
    const son = bas + sayfaBoyutu - 1

    const uygulaKapsam = (q) => {
      let sorgu = q
      if (hedefFirmaId) sorgu = sorgu.eq('firma_id', hedefFirmaId)
      if (anaFirma) {
        if (anaFirma === BILINMEYEN_ETIKET) {
          sorgu = sorgu.eq('ana_firma', '')
        } else {
          sorgu = sorgu.eq('ana_firma', anaFirma)
        }
      }
      return sorgu
    }

    let listeSorgu = uygulaKapsam(
      supabase
        .from('teg_urunler')
        .select(LISTE_KOLONLARI, { count: 'exact' })
    )

    if (durum === 'aktif') listeSorgu = listeSorgu.eq('aktif', true)
    if (durum === 'pasif') listeSorgu = listeSorgu.eq('aktif', false)
    if (durum === 'uyarili') listeSorgu = listeSorgu.neq('mevzuat_uyarisi', '')
    if (durum === 'icerik_hazir') listeSorgu = listeSorgu.neq('bilesenler', '[]')

    if (arama) {
      listeSorgu = listeSorgu.or(
        `urun_adi.ilike.%${arama}%,barkod.ilike.%${arama}%,marka.ilike.%${arama}%,alt_kategori.ilike.%${arama}%,farmasotik_form.ilike.%${arama}%,ana_firma.ilike.%${arama}%`
      )
    }

    listeSorgu = listeSorgu
      .order('aktif', { ascending: false })
      .order('urun_adi', { ascending: true })
      .order('id', { ascending: true })
      .range(bas, son)

    const [
      { data: satirlar, count: toplamEslesen, error: listeErr },
      { count: toplamSayisi },
      { count: aktifSayisi },
      { count: uyariliSayisi },
      { count: icerikHazirSayisi },
    ] = await Promise.all([
      listeSorgu,
      uygulaKapsam(supabase.from('teg_urunler').select('id', { count: 'exact', head: true })),
      uygulaKapsam(supabase.from('teg_urunler').select('id', { count: 'exact', head: true }).eq('aktif', true)),
      uygulaKapsam(supabase.from('teg_urunler').select('id', { count: 'exact', head: true }).neq('mevzuat_uyarisi', '')),
      uygulaKapsam(supabase.from('teg_urunler').select('id', { count: 'exact', head: true }).neq('bilesenler', '[]')),
    ])

    if (listeErr) throw listeErr

    const urunler = (satirlar || []).map(u => ({
      ...u,
      icerik_hazir: Array.isArray(u.bilesenler) && u.bilesenler.length > 0,
      bilesen_sayisi: Array.isArray(u.bilesenler) ? u.bilesenler.length : 0,
      ozellik_sayisi: Array.isArray(u.ozellikler) ? u.ozellikler.length : 0,
    }))

    const t = toplamSayisi || 0
    const a = aktifSayisi || 0

    return NextResponse.json({
      success: true,
      urunler,
      toplam_eslesen: toplamEslesen || 0,
      sayfa,
      sayfa_boyutu: sayfaBoyutu,
      sayaclar: {
        toplam: t,
        aktif: a,
        pasif: Math.max(0, t - a),
        uyarili: uyariliSayisi || 0,
        icerik_hazir: icerikHazirSayisi || 0,
      },
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const isAdmin = auth.user.rol === 'admin'
    const { searchParams } = new URL(request.url)
    const govde = await request.json()
    const id = govde?.id || searchParams.get('id')

    if (!id) {
      return NextResponse.json({ success: false, error: 'Ürün ID zorunludur.' }, { status: 400 })
    }
    const aktifGuncellemeVar = typeof govde?.aktif === 'boolean'
    const etiketGuncellemeVar = isAdmin && Array.isArray(govde?.bolge_etiketleri)

    if (!aktifGuncellemeVar && !etiketGuncellemeVar) {
      return NextResponse.json({ success: false, error: 'Güncellenecek geçerli bir alan belirtilmedi.' }, { status: 400 })
    }

    const { data: mevcut, error: mErr } = await supabase
      .from('teg_urunler')
      .select('id, urun_adi, firma_id, aktif, yas_ve_kullanim, icerik_adresi')
      .eq('id', id)
      .single()

    if (mErr || !mevcut) {
      return NextResponse.json({ success: false, error: 'Ürün bulunamadı.' }, { status: 404 })
    }
    if (!isAdmin && mevcut.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürününü güncelleyemezsiniz.' }, { status: 403 })
    }

    const guncelVeri = {
      updated_at: new Date().toISOString(),
    }
    if (aktifGuncellemeVar) {
      guncelVeri.aktif = govde.aktif
    }

    if (etiketGuncellemeVar) {
      const gecerliEtiketler = Array.from(
        new Set(govde.bolge_etiketleri.map(x => String(x || '').trim()).filter(x => BOLGE_MAP.has(x)))
      )
      const kaynakDetayi = String(govde?.etiket_kaynak_detayi || '').trim()
      const kaynakUrl = String(govde?.etiket_kaynak_url || mevcut.icerik_adresi || '').trim()
      const mevcutYk = mevcut.yas_ve_kullanim && typeof mevcut.yas_ve_kullanim === 'object' ? mevcut.yas_ve_kullanim : {}

      guncelVeri.yas_ve_kullanim = {
        ...mevcutYk,
        bolge_etiketleri: gecerliEtiketler,
        etiket_kanit_durumu: gecerliEtiketler.length > 0 ? 'admin_onayli' : 'inceleme_bekliyor',
        etiket_kaynak_tipi: gecerliEtiketler.length > 0 ? 'admin_onayi' : '',
        etiket_kaynak_detayi:
          gecerliEtiketler.length > 0
            ? (kaynakDetayi || 'Admin tarafından bölge sınıflandırması doğrulandı ve onaylandı.')
            : 'Admin tarafından inceleme bekliyor durumuna alındı.',
        etiket_kaynak_url: kaynakUrl,
        etiket_guncelleme: new Date().toISOString(),
      }
    }

    const { data: guncel, error: uErr } = await supabase
      .from('teg_urunler')
      .update(guncelVeri)
      .eq('id', id)
      .select('id, aktif, yas_ve_kullanim')
      .single()

    if (uErr) throw uErr

    if (etiketGuncellemeVar) {
      const okunanKunye = okuUrunBolgeKunyesi(guncel)
      await kaydetAdminAudit({
        baslik: 'Ürün bölge etiketi ve kanıt künyesi onaylandı',
        detay: `${mevcut.urun_adi} · [${okunanKunye.bolge_etiketleri.join(', ') || 'inceleme_bekliyor'}]`,
        yapi: 'teg',
        ikon: 'shield',
        kullanici_id: auth.user.kullanici_id,
        firma_id: mevcut.firma_id || null,
      })
    } else if (aktifGuncellemeVar) {
      await kaydetAdminAudit({
        baslik: 'Ürün tanıtım durumu güncellendi',
        detay: `${mevcut.urun_adi} · ${guncel.aktif ? 'Tanıtımda' : 'Tanıtım dışı'}`,
        yapi: 'teg',
        ikon: 'box',
        kullanici_id: auth.user.kullanici_id,
        firma_id: mevcut.firma_id || null,
      })
    }

    return NextResponse.json({ success: true, data: guncel })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}

/**
 * Admin için Barkod veya Firma + Ürün Adı ile yeni TEG veya Tıbbi Cihaz ekleme ve otomatik içerik/IFU okuma ucu
 */
export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin'] })
    if (!auth.ok) return auth.response

    const govde = await request.json()
    const urunSinifi = govde?.urun_sinifi === 'tibbi_cihaz' ? 'tibbi_cihaz' : 'teg'
    const hamBarkod = String(govde?.barkod || '').replace(/\s+/g, '').trim()
    let urunAdi = String(govde?.urun_adi || '').trim()
    const marka = String(govde?.marka || '').trim()
    const firmaId = String(govde?.firma_id || '').trim() || null
    let anaFirma = String(govde?.ana_firma || '').trim()
    const altKategoriGirdi = String(govde?.alt_kategori || '').trim()
    const formGirdi = String(govde?.farmasotik_form || '').trim()

    if (!hamBarkod && !urunAdi) {
      return NextResponse.json(
        { success: false, error: 'Yeni ürün eklemek için barkod veya ürün adı girilmelidir.' },
        { status: 400 }
      )
    }

    if (firmaId && !anaFirma) {
      const { data: fRow } = await supabase
        .from('firmalar')
        .select('firma_adi')
        .eq('id', firmaId)
        .maybeSingle()
      if (fRow?.firma_adi) anaFirma = fRow.firma_adi
    }

    // Barkod verilmemişse veya yalnızca barkod verilip ürün adı boş bırakılmışsa açık kaynaktan ön okuma yap
    let onOkuma = null
    if (!hamBarkod || !urunAdi) {
      try {
        onOkuma = await tegIcerikOku({
          barkod: hamBarkod,
          urun_adi: urunAdi,
          marka,
          ana_firma: anaFirma,
          farmasotik_form: formGirdi,
          urun_sinifi: urunSinifi,
          yenidenOku: true,
        })
      } catch {
        onOkuma = null
      }
    }

    if (!urunAdi && onOkuma?.urun_adi_tam) {
      urunAdi = onOkuma.urun_adi_tam
    }
    if (!urunAdi) {
      return NextResponse.json(
        { success: false, error: 'Ürün adı açık kaynakta doğrulanamadı; lütfen ürün adını yazarak ekleyin.' },
        { status: 400 }
      )
    }

    const sonBarkod =
      hamBarkod ||
      onOkuma?.bulunan_barkod ||
      `${urunSinifi === 'tibbi_cihaz' ? 'TC' : 'TEG'}-${Date.now().toString().slice(-9)}`

    // Aynı barkod zaten varsa mükerrer kayıt oluşturma
    const { data: mevcutBarkod } = await supabase
      .from('teg_urunler')
      .select('id, urun_adi')
      .eq('barkod', sonBarkod)
      .maybeSingle()
    if (mevcutBarkod) {
      return NextResponse.json(
        { success: false, error: `Bu barkod (${sonBarkod}) sistemde zaten kayıtlı: ${mevcutBarkod.urun_adi}` },
        { status: 409 }
      )
    }

    const varsayilanKategori = urunSinifi === 'tibbi_cihaz'
      ? (altKategoriGirdi
          ? (/^Tıbbi Cihaz/i.test(altKategoriGirdi) ? altKategoriGirdi : `Tıbbi Cihaz · ${altKategoriGirdi}`)
          : 'Tıbbi Cihaz · Mukozal & Fiziksel Bariyer')
      : (altKategoriGirdi || 'Diğer Takviye')

    const { data: eklenen, error: insErr } = await supabase
      .from('teg_urunler')
      .insert({
        barkod: sonBarkod,
        urun_adi: urunAdi,
        marka: marka || urunAdi.split(/\s+/)[0] || '',
        ana_firma: anaFirma,
        firma_id: firmaId,
        alt_kategori: varsayilanKategori,
        kategori_kaynagi: 'Admin',
        firma_kaynagi: 'Admin',
        veri_kaynagi: 'Admin',
        farmasotik_form: formGirdi || onOkuma?.form || '',
        yas_ve_kullanim: urunSinifi === 'tibbi_cihaz' ? { urun_sinifi: 'tibbi_cihaz' } : {},
        aktif: true,
      })
      .select('id, barkod, urun_adi')
      .single()

    if (insErr) throw insErr

    // Etiket / IFU kartını hemen otomatik doldurmayı dene
    let doldurmaSonucu = null
    try {
      doldurmaSonucu = await tegUrunIcerikDoldur(eklenen.id)
    } catch {
      doldurmaSonucu = null
    }

    await kaydetAdminAudit({
      baslik: `Yeni ${etiketUrunSinifi(urunSinifi)} kataloğa eklendi`,
      detay: `${eklenen.urun_adi} (${eklenen.barkod})${anaFirma ? ` · ${anaFirma}` : ''}`,
      yapi: 'teg',
      ikon: 'plus',
      kullanici_id: auth.user.kullanici_id,
      firma_id: firmaId,
    })

    return NextResponse.json({
      success: true,
      urun: doldurmaSonucu?.urun || eklenen,
      kart_hazir: Boolean(doldurmaSonucu?.bulundu),
    })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
