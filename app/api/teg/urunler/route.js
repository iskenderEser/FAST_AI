import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { olusturFormulasyonOdagiSecenekleri } from '@/lib/tegIcerikDoldur'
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

      const icerikHazir = Array.isArray(urun.bilesenler) && urun.bilesenler.length > 0
      const resmiListe = (beyanlar || []).map(b => ({ ...b, beyan_modu: 'resmi_beyan' }))
      const sonBeyanlar = resmiListe.length > 0
        ? resmiListe
        : (icerikHazir ? olusturFormulasyonOdagiSecenekleri(urun) : [])

      return NextResponse.json({
        success: true,
        urun: {
          ...urun,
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
    if (typeof govde?.aktif !== 'boolean') {
      return NextResponse.json({ success: false, error: 'Güncellenecek geçerli bir aktif durumu belirtilmedi.' }, { status: 400 })
    }

    const { data: mevcut, error: mErr } = await supabase
      .from('teg_urunler')
      .select('id, urun_adi, firma_id')
      .eq('id', id)
      .single()

    if (mErr || !mevcut) {
      return NextResponse.json({ success: false, error: 'TEG ürünü bulunamadı.' }, { status: 404 })
    }
    if (!isAdmin && mevcut.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın TEG ürününü güncelleyemezsiniz.' }, { status: 403 })
    }

    const { data: guncel, error: uErr } = await supabase
      .from('teg_urunler')
      .update({
        aktif: govde.aktif,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('id, aktif')
      .single()

    if (uErr) throw uErr

    await kaydetAdminAudit({
      baslik: 'Ürün tanıtım durumu güncellendi',
      detay: `${mevcut.urun_adi} · ${guncel.aktif ? 'Tanıtımda' : 'Tanıtım dışı'}`,
      yapi: 'teg',
      ikon: 'box',
      kullanici_id: auth.user.kullanici_id,
      firma_id: mevcut.firma_id || null,
    })

    return NextResponse.json({ success: true, data: guncel })
  } catch (err) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
