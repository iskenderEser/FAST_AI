import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { cozumleUrunSinifi } from '@/lib/tibbiCihazHelper'
import { okuUrunBolgeKunyesi, uretKanitliBolgeEtiketi, etiketBolgeAdi } from '@/lib/tegBolgeTaksonomisi'

function temizleLikeArama(raw = '') {
  return String(raw || '')
    .trim()
    .replace(/[\\%_(),]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

async function tumFirmalariHaritala() {
  const map = new Map()
  const boyut = 1000
  let bas = 0
  while (true) {
    const { data, error } = await supabase
      .from('firmalar')
      .select('id, firma_adi, firma_kodu, aktif, beseri_aktif, teg_aktif')
      .range(bas, bas + boyut - 1)
    if (error) throw error
    const parca = data || []
    for (const f of parca) map.set(f.id, f)
    if (parca.length < boyut) break
    bas += boyut
  }
  return map
}

function hesaplaMedKartDurumu(u) {
  const ozellikVar = Array.isArray(u.ozellikler) && u.ozellikler.length > 0
  if (!ozellikVar) return 'pending'
  if (!u.atc_kodu_4) return 'review'
  return 'ready'
}

function hesaplaTegKartDurumu(t) {
  const uyariVar = Boolean(String(t.mevzuat_uyarisi || '').trim())
  if (uyariVar) return 'review'
  const bilesenVar = Array.isArray(t.bilesenler) && t.bilesenler.length > 0
  return bilesenVar ? 'ready' : 'pending'
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const isAdmin = auth.user.rol === 'admin'
    const { searchParams } = new URL(request.url)
    const yapi = searchParams.get('yapi') === 'teg' ? 'teg' : 'med'
    const arama = temizleLikeArama(searchParams.get('arama') || '')
    const durum = (searchParams.get('durum') || 'all').trim() // all | active | passive | reference
    const kart = (searchParams.get('kart') || 'all').trim() // all | ready | pending | review
    const sinifFiltre = (searchParams.get('sinif') || 'all').trim() // all | teg | tibbi_cihaz
    const kanitFiltre = (searchParams.get('kanit') || 'all').trim() // all | dogrulandi | admin_onayli | inceleme_bekliyor
    const istekFirmaId = (searchParams.get('firma_id') || '').trim()

    if (!isAdmin && istekFirmaId && istekFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın ürünlerine erişemezsiniz.' }, { status: 403 })
    }

    const hedefFirmaId = isAdmin ? istekFirmaId : (auth.user.firma_id || '')
    const sayfa = Math.max(1, parseInt(searchParams.get('sayfa') || '1', 10) || 1)
    const sayfaBoyutu = Math.min(100, Math.max(10, parseInt(searchParams.get('sayfa_boyutu') || '50', 10) || 50))

    const firmaMap = await tumFirmalariHaritala()
    const anlasmaliYetkiliFirmaIds = []
    const referansFirmaIds = []

    for (const f of firmaMap.values()) {
      const yetkili = yapi === 'med' ? f.beseri_aktif !== false : Boolean(f.teg_aktif)
      if (f.aktif && yetkili) {
        anlasmaliYetkiliFirmaIds.push(f.id)
      } else {
        referansFirmaIds.push(f.id)
      }
    }

    // Eşleşen firma adlarına göre de arama yapılabilmesi için eşleşen firma ID'leri
    const arananFirmaIds = arama
      ? Array.from(firmaMap.values())
          .filter(f => String(f.firma_adi || '').toLocaleLowerCase('tr-TR').includes(arama.toLocaleLowerCase('tr-TR')))
          .map(f => f.id)
          .slice(0, 60)
      : []

    if (yapi === 'med') {
      // Beşeri Tıbbi Ürünler
      const tumIlaclar = []
      let bas = 0
      const boyut = 1000
      while (true) {
        let q = supabase
          .from('urunler')
          .select('id, urun_adi, etken_madde, kullanim_sekli, atc_kodu, atc_kodu_4, kub_adresi, ozellikler, populasyon_uyarilari, firma_id, aktif')
          .order('aktif', { ascending: false })
          .order('urun_adi', { ascending: true })
          .order('id', { ascending: true })
          .range(bas, bas + boyut - 1)
        if (hedefFirmaId) q = q.eq('firma_id', hedefFirmaId)
        const { data, error } = await q
        if (error) throw error
        const parca = data || []
        tumIlaclar.push(...parca)
        if (parca.length < boyut) break
        bas += boyut
      }

      const anlasmaliSet = new Set(anlasmaliYetkiliFirmaIds)
      let toplamKatalog = 0
      let toplamTanitimda = 0
      let toplamBekleyenKart = 0

      const aramaNorm = arama.toLocaleLowerCase('tr-TR')
      const eslesenler = []

      for (const u of tumIlaclar) {
        toplamKatalog += 1
        const f = firmaMap.get(u.firma_id)
        const promotable = Boolean(u.firma_id && anlasmaliSet.has(u.firma_id))
        const kartDurumu = hesaplaMedKartDurumu(u)

        if (promotable && u.aktif) toplamTanitimda += 1
        if (kartDurumu !== 'ready') toplamBekleyenKart += 1

        if (durum === 'active' && !(promotable && u.aktif)) continue
        if (durum === 'passive' && !(promotable && !u.aktif)) continue
        if (durum === 'reference' && promotable) continue

        if (kart !== 'all' && kartDurumu !== kart) continue

        if (aramaNorm) {
          const saman = `${u.urun_adi || ''} ${u.etken_madde || ''} ${u.kullanim_sekli || ''} ${u.atc_kodu_4 || ''} ${u.atc_kodu || ''} ${f?.firma_adi || ''}`.toLocaleLowerCase('tr-TR')
          if (!saman.includes(aramaNorm)) continue
        }

        eslesenler.push({
          id: u.id,
          yapi: 'med',
          urun_adi: u.urun_adi,
          alt_bilgi: u.etken_madde || '',
          firma_id: u.firma_id,
          firma_adi: f?.firma_adi || 'Ruhsat Sahibi Belirtilmedi',
          form: u.kullanim_sekli || 'Belirtilmedi',
          kimlik: u.atc_kodu_4 || u.atc_kodu || 'ATC Yok',
          aktif: Boolean(u.aktif),
          promotable,
          kart_durumu: kartDurumu,
          kub_adresi: u.kub_adresi || '',
        })
      }

      // Önce anlaşmalı firma ürünlerini öne al, sonra alfabetik sırala
      eslesenler.sort((a, b) => {
        if (a.promotable !== b.promotable) return a.promotable ? -1 : 1
        if (a.aktif !== b.aktif) return a.aktif ? -1 : 1
        return a.urun_adi.localeCompare(b.urun_adi, 'tr-TR')
      })

      const dilimBas = (sayfa - 1) * sayfaBoyutu
      const sayfaVerisi = eslesenler.slice(dilimBas, dilimBas + sayfaBoyutu)

      return NextResponse.json({
        success: true,
        yapi: 'med',
        urunler: sayfaVerisi,
        toplam_eslesen: eslesenler.length,
        sayfa,
        sayfa_boyutu: sayfaBoyutu,
        sayaclar: {
          toplam: toplamKatalog,
          tanitimda: toplamTanitimda,
          bekleyen_kart: toplamBekleyenKart,
        },
      })
    }

    // Takviye Edici Gıdalar (yapi === 'teg')
    const anlasmaliSet = new Set(anlasmaliYetkiliFirmaIds)
    const tumTegler = []
    let bas = 0
    const boyut = 1000
    while (true) {
      let q = supabase
        .from('teg_urunler')
        .select('id, barkod, urun_adi, marka, ana_firma, firma_id, alt_kategori, farmasotik_form, mevzuat_uyarisi, yas_ve_kullanim, bilesenler, icerik_adresi, aktif, updated_at')
        .order('aktif', { ascending: false })
        .order('urun_adi', { ascending: true })
        .order('id', { ascending: true })
        .range(bas, bas + boyut - 1)
      if (hedefFirmaId) q = q.eq('firma_id', hedefFirmaId)
      const { data, error } = await q
      if (error) throw error
      const parca = data || []
      tumTegler.push(...parca)
      if (parca.length < boyut) break
      bas += boyut
    }

    let toplamKatalog = 0
    let toplamTanitimda = 0
    let toplamBekleyenKart = 0
    let toplamTegSinifi = 0
    let toplamTcSinifi = 0
    let toplamKanitDogrulandi = 0
    let toplamKanitAdminOnayli = 0
    let toplamKanitBekleyen = 0
    const aramaNorm = arama.toLocaleLowerCase('tr-TR')
    const arananFirmaSet = new Set(arananFirmaIds)
    const eslesenler = []

    for (const t of tumTegler) {
      const urunSinifi = cozumleUrunSinifi(t)
      if (urunSinifi === 'tibbi_cihaz') toplamTcSinifi += 1
      else toplamTegSinifi += 1

      const hamKunye = okuUrunBolgeKunyesi(t)
      const kunye =
        hamKunye.bolge_etiketleri.length > 0 || t?.yas_ve_kullanim?.etiket_kanit_durumu
          ? hamKunye
          : uretKanitliBolgeEtiketi(t)

      if (kunye.etiket_kanit_durumu === 'admin_onayli') toplamKanitAdminOnayli += 1
      else if (kunye.etiket_kanit_durumu === 'dogrulandi') toplamKanitDogrulandi += 1
      else toplamKanitBekleyen += 1

      if (sinifFiltre !== 'all' && urunSinifi !== sinifFiltre) continue
      if (kanitFiltre !== 'all' && kunye.etiket_kanit_durumu !== kanitFiltre) continue

      toplamKatalog += 1
      const f = firmaMap.get(t.firma_id)
      const promotable = Boolean(t.firma_id && anlasmaliSet.has(t.firma_id))
      const kartDurumu = hesaplaTegKartDurumu(t)

      if (promotable && t.aktif) toplamTanitimda += 1
      if (kartDurumu !== 'ready') toplamBekleyenKart += 1

      if (durum === 'active' && !(promotable && t.aktif)) continue
      if (durum === 'passive' && !(promotable && !t.aktif)) continue
      if (durum === 'reference' && promotable) continue

      if (kart !== 'all' && kartDurumu !== kart) continue

      if (aramaNorm) {
        const sinifAdi = urunSinifi === 'tibbi_cihaz' ? 'tıbbi cihaz tibbi cihaz' : 'takviye edici gıda teg'
        const bolgeAdlari = kunye.bolge_etiketleri.map(etiketBolgeAdi).join(' ')
        const saman = `${t.urun_adi || ''} ${t.barkod || ''} ${t.marka || ''} ${t.ana_firma || ''} ${t.alt_kategori || ''} ${t.farmasotik_form || ''} ${f?.firma_adi || ''} ${sinifAdi} ${bolgeAdlari}`.toLocaleLowerCase('tr-TR')
        if (!saman.includes(aramaNorm) && !(t.firma_id && arananFirmaSet.has(t.firma_id))) continue
      }

      eslesenler.push({
        id: t.id,
        yapi: 'teg',
        urun_sinifi: urunSinifi,
        urun_adi: t.urun_adi,
        alt_bilgi: [t.marka, t.alt_kategori].filter(Boolean).join(' · '),
        firma_id: t.firma_id,
        firma_adi: f?.firma_adi || t.ana_firma || 'Firma Belirtilmedi',
        form: t.farmasotik_form || 'Belirtilmedi',
        kimlik: t.barkod || '—',
        aktif: Boolean(t.aktif),
        promotable,
        kart_durumu: kartDurumu,
        bolge_etiketleri: kunye.bolge_etiketleri,
        bolge_adlari: kunye.bolge_etiketleri.map(etiketBolgeAdi),
        etiket_kanit_durumu: kunye.etiket_kanit_durumu,
        etiket_kaynak_tipi: kunye.etiket_kaynak_tipi,
        etiket_kaynak_detayi: kunye.etiket_kaynak_detayi,
        etiket_kaynak_url: kunye.etiket_kaynak_url,
        mevzuat_uyarisi: t.mevzuat_uyarisi || '',
        icerik_adresi: t.icerik_adresi || '',
        guncelleme: t.updated_at ? new Date(t.updated_at).toLocaleDateString('tr-TR') : '—',
      })
    }

    eslesenler.sort((a, b) => {
      if (a.promotable !== b.promotable) return a.promotable ? -1 : 1
      if (a.aktif !== b.aktif) return a.aktif ? -1 : 1
      return a.urun_adi.localeCompare(b.urun_adi, 'tr-TR')
    })

    const dilimBas = (sayfa - 1) * sayfaBoyutu
    const sayfaVerisi = eslesenler.slice(dilimBas, dilimBas + sayfaBoyutu)

    return NextResponse.json({
      success: true,
      yapi: 'teg',
      urunler: sayfaVerisi,
      toplam_eslesen: eslesenler.length,
      sayfa,
      sayfa_boyutu: sayfaBoyutu,
      sayaclar: {
        toplam: toplamKatalog,
        tanitimda: toplamTanitimda,
        bekleyen_kart: toplamBekleyenKart,
        teg_sayisi: toplamTegSinifi,
        tibbi_cihaz_sayisi: toplamTcSinifi,
        kanit_dogrulandi: toplamKanitDogrulandi,
        kanit_admin_onayli: toplamKanitAdminOnayli,
        kanit_bekleyen: toplamKanitBekleyen,
      },
    })
  } catch (err) {
    console.error('Admin catalog-products hatası:', err)
    return NextResponse.json({ success: false, error: err.message }, { status: 500 })
  }
}
