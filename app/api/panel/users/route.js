import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { normalizePhone, hashPhoneSecure, getCandidatePhoneHashes } from '@/lib/phone'
import { kaydetAdminAudit } from '@/lib/adminAudit'
import { NextResponse } from 'next/server'

function goreceliSonAktif(tarihStr) {
  if (!tarihStr) return 'Henüz işlem yok'
  const t = new Date(tarihStr)
  if (Number.isNaN(t.getTime())) return '—'
  const simdi = new Date()
  const farkMs = simdi - t
  const farkSaat = Math.floor(farkMs / (1000 * 60 * 60))
  const saat = t.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' })
  if (farkSaat < 24 && simdi.toLocaleDateString('tr-TR') === t.toLocaleDateString('tr-TR')) {
    return `Bugün, ${saat}`
  }
  const farkGun = Math.floor(farkMs / (1000 * 60 * 60 * 24))
  if (farkGun <= 1) return `Dün, ${saat}`
  if (farkGun < 7) return `${farkGun} gün önce`
  return t.toLocaleDateString('tr-TR', { timeZone: 'Europe/Istanbul' })
}

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const isAdmin = auth.user.rol === 'admin'
    const { searchParams } = new URL(request.url)
    const istekFirmaId = searchParams.get('firma_id')
    const yapi = searchParams.get('yapi') // 'med' | 'teg' | null

    if (!isAdmin && istekFirmaId && istekFirmaId !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Başka bir firmanın kullanıcılarını görüntüleyemezsiniz' }, { status: 403 })
    }

    const hedefFirmaId = isAdmin ? (istekFirmaId || '') : (auth.user.firma_id || '')
    if (!isAdmin && !hedefFirmaId) {
      return NextResponse.json({ error: 'Firma bilgisi gerekli' }, { status: 400 })
    }

    let kulSorgu = supabase
      .from('kullanicilar')
      .select('id, firma_id, ad_soyad, telefon_son4, rol, aktif, created_at')
      .order('created_at', { ascending: false })

    if (hedefFirmaId) {
      kulSorgu = kulSorgu.eq('firma_id', hedefFirmaId)
    }

    const [{ data: kulSatirlar, error }, { data: firmaSatirlar }, { data: fbSatirlar }] = await Promise.all([
      kulSorgu,
      supabase.from('firmalar').select('id, firma_adi, firma_kodu, aktif, beseri_aktif, teg_aktif'),
      supabase.from('cpr_feedback').select('kullanici_id, created_at').order('created_at', { ascending: false }).limit(2000),
    ])

    if (error) throw error

    const firmaMap = new Map()
    for (const f of firmaSatirlar || []) firmaMap.set(f.id, f)

    const sonIslemMap = new Map()
    for (const fb of fbSatirlar || []) {
      if (fb.kullanici_id && !sonIslemMap.has(fb.kullanici_id)) {
        sonIslemMap.set(fb.kullanici_id, fb.created_at)
      }
    }

    let zengin = (kulSatirlar || []).map(k => {
      const f = k.firma_id ? firmaMap.get(k.firma_id) : null
      const yapilar = []
      if (f) {
        if (f.beseri_aktif !== false) yapilar.push('med')
        if (f.teg_aktif) yapilar.push('teg')
      }
      const firmaAktif = k.rol === 'admin' ? true : Boolean(f?.aktif)
      const yapiYetkili = k.rol === 'admin'
        ? true
        : (yapi === 'teg' ? Boolean(f?.teg_aktif) : (yapi === 'med' ? f?.beseri_aktif !== false : true))
      const erisimAcik = Boolean(k.aktif && firmaAktif && yapiYetkili)

      return {
        ...k,
        firma_adi: k.rol === 'admin' ? 'Platform geneli' : (f?.firma_adi || '—'),
        firma_aktif: firmaAktif,
        yapilar,
        erisim_acik: erisimAcik,
        son_aktif: goreceliSonAktif(sonIslemMap.get(k.id) || null),
      }
    })

    if (yapi === 'med') {
      zengin = zengin.filter(k => k.rol === 'admin' || k.yapilar.includes('med'))
    } else if (yapi === 'teg') {
      zengin = zengin.filter(k => k.rol === 'admin' || k.yapilar.includes('teg'))
    }

    return NextResponse.json({ success: true, data: zengin })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { firma_id, ad_soyad, telefon, rol, aktif = true } = await request.json()
    const hedefRol = rol || 'kullanici'
    const temizAd = String(ad_soyad || '').trim()

    if (!['kullanici', 'yonetici', 'admin'].includes(hedefRol)) {
      return NextResponse.json({ error: 'Geçersiz rol' }, { status: 400 })
    }

    const hedefFirmaId = hedefRol === 'admin'
      ? null
      : (auth.user.rol === 'admin' ? firma_id : (firma_id || auth.user.firma_id))

    if (!temizAd || !telefon || (hedefRol !== 'admin' && !hedefFirmaId)) {
      return NextResponse.json({ error: 'Ad soyad, cep telefonu ve gerekli firma alanlarını doldurun.' }, { status: 400 })
    }

    if (auth.user.rol === 'yonetici') {
      if (hedefFirmaId !== auth.user.firma_id) {
        return NextResponse.json({ success: false, error: 'Başka bir firmaya kullanıcı ekleyemezsiniz' }, { status: 403 })
      }
      if (hedefRol === 'admin') {
        return NextResponse.json({ success: false, error: 'Admin rolünde kullanıcı ekleyemezsiniz' }, { status: 403 })
      }
    }

    const normalizedTelefon = normalizePhone(telefon)
    if (!normalizedTelefon || normalizedTelefon.length < 10) {
      return NextResponse.json({ error: 'Geçerli bir cep telefonu numarası girin.' }, { status: 400 })
    }
    const candidateHashes = getCandidatePhoneHashes(telefon)
    const telefon_hash = hashPhoneSecure(normalizedTelefon)
    const telefon_son4 = normalizedTelefon.slice(-4)

    const { data: mevcutKullanicilar } = await supabase
      .from('kullanicilar')
      .select('id, ad_soyad, firma_id')
      .in('telefon_hash', candidateHashes)
      .limit(1)

    if (mevcutKullanicilar && mevcutKullanicilar.length > 0) {
      return NextResponse.json({
        error: 'Bu telefon numarası zaten kayıtlı.',
      }, { status: 409 })
    }

    const { data, error } = await supabase
      .from('kullanicilar')
      .insert({
        firma_id: hedefFirmaId,
        ad_soyad: temizAd,
        telefon_hash,
        telefon_son4,
        rol: hedefRol,
        aktif: Boolean(aktif),
      })
      .select()
      .single()

    if (error) throw error

    const rolEtiket = hedefRol === 'admin' ? 'Sistem Admini' : (hedefRol === 'yonetici' ? 'Firma Yöneticisi' : 'Saha Kullanıcısı')
    let firmaBilgi = null
    if (hedefFirmaId) {
      const { data: fRow } = await supabase.from('firmalar').select('id, firma_adi, beseri_aktif, teg_aktif').eq('id', hedefFirmaId).maybeSingle()
      firmaBilgi = fRow
    }

    if (!firmaBilgi || firmaBilgi.beseri_aktif !== false) {
      await kaydetAdminAudit({
        baslik: 'Kullanıcı tanımlandı',
        detay: `${temizAd} · ${rolEtiket}${firmaBilgi?.firma_adi ? ` · ${firmaBilgi.firma_adi}` : ''}`,
        yapi: 'med',
        ikon: 'users',
        kullanici_id: auth.user.kullanici_id,
        firma_id: hedefFirmaId,
      })
    }
    if (!firmaBilgi || firmaBilgi.teg_aktif) {
      await kaydetAdminAudit({
        baslik: 'Kullanıcı tanımlandı',
        detay: `${temizAd} · ${rolEtiket}${firmaBilgi?.firma_adi ? ` · ${firmaBilgi.firma_adi}` : ''}`,
        yapi: 'teg',
        ikon: 'users',
        kullanici_id: auth.user.kullanici_id,
        firma_id: hedefFirmaId,
      })
    }

    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}

export async function PATCH(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { id, aktif, ad_soyad, rol, firma_id, telefon } = await request.json()

    if (!id) {
      return NextResponse.json({ error: 'Eksik parametre' }, { status: 400 })
    }

    const { data: hedefKullanici } = await supabase
      .from('kullanicilar')
      .select('id, ad_soyad, firma_id, rol, aktif')
      .eq('id', id)
      .single()

    if (!hedefKullanici) {
      return NextResponse.json({ error: 'Kullanıcı bulunamadı' }, { status: 404 })
    }

    // Giriş yapmış birincil admin kendi hesabını yanlışlıkla kapatamasın
    if (id === auth.user.kullanici_id && (aktif === false || (rol && rol !== auth.user.rol))) {
      return NextResponse.json({ error: 'Aktif oturumdaki kendi yönetici hesabınızı pasife alamaz veya rolünü düşüremezsiniz.' }, { status: 400 })
    }

    if (auth.user.rol === 'yonetici') {
      if (hedefKullanici.firma_id !== auth.user.firma_id || hedefKullanici.rol === 'admin') {
        return NextResponse.json({ success: false, error: 'Bu kullanıcı üzerinde işlem yetkiniz yok' }, { status: 403 })
      }
      if (rol === 'admin') {
        return NextResponse.json({ success: false, error: 'Admin rolü atayamazsınız' }, { status: 403 })
      }
    }

    const guncelle = {}
    if (typeof aktif === 'boolean') guncelle.aktif = aktif
    if (typeof ad_soyad === 'string' && ad_soyad.trim()) guncelle.ad_soyad = ad_soyad.trim()

    if (auth.user.rol === 'admin') {
      if (rol && ['kullanici', 'yonetici', 'admin'].includes(rol)) {
        guncelle.rol = rol
        if (rol === 'admin') guncelle.firma_id = null
      }
      if (firma_id !== undefined && (guncelle.rol || hedefKullanici.rol) !== 'admin') {
        guncelle.firma_id = firma_id || null
      }
    } else if (rol && ['kullanici', 'yonetici'].includes(rol)) {
      guncelle.rol = rol
    }

    if (typeof telefon === 'string' && telefon.trim()) {
      const normalizedTelefon = normalizePhone(telefon)
      if (!normalizedTelefon || normalizedTelefon.length < 10) {
        return NextResponse.json({ error: 'Geçerli bir cep telefonu numarası girin.' }, { status: 400 })
      }
      const candidateHashes = getCandidatePhoneHashes(telefon)
      const { data: cakisiyor } = await supabase
        .from('kullanicilar')
        .select('id')
        .in('telefon_hash', candidateHashes)
        .neq('id', id)
        .limit(1)
      if (cakisiyor && cakisiyor.length > 0) {
        return NextResponse.json({ error: 'Bu telefon numarası başka bir kullanıcıda kayıtlı.' }, { status: 409 })
      }
      guncelle.telefon_hash = hashPhoneSecure(normalizedTelefon)
      guncelle.telefon_son4 = normalizedTelefon.slice(-4)
    }

    const { data, error } = await supabase
      .from('kullanicilar')
      .update(guncelle)
      .eq('id', id)
      .select()
      .single()

    if (error) throw error

    const rolEtiket = data.rol === 'admin' ? 'Sistem Admini' : (data.rol === 'yonetici' ? 'Firma Yöneticisi' : 'Saha Kullanıcısı')
    let firmaBilgi = null
    if (data.firma_id) {
      const { data: fRow } = await supabase.from('firmalar').select('id, firma_adi, beseri_aktif, teg_aktif').eq('id', data.firma_id).maybeSingle()
      firmaBilgi = fRow
    }

    const detay = `${data.ad_soyad} · ${rolEtiket} · ${data.aktif ? 'Aktif' : 'Pasif'}`
    if (!firmaBilgi || firmaBilgi.beseri_aktif !== false) {
      await kaydetAdminAudit({
        baslik: 'Kullanıcı yetkisi güncellendi',
        detay,
        yapi: 'med',
        ikon: 'users',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.firma_id,
      })
    }
    if (!firmaBilgi || firmaBilgi.teg_aktif) {
      await kaydetAdminAudit({
        baslik: 'Kullanıcı yetkisi güncellendi',
        detay,
        yapi: 'teg',
        ikon: 'users',
        kullanici_id: auth.user.kullanici_id,
        firma_id: data.firma_id,
      })
    }

    return NextResponse.json({ success: true, data })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
