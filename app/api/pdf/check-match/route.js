import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { STYLE_LABELS } from '@/app/components/cards/Kart5StilCPR/constants'

function norm(val) {
  return String(val || '').trim().toLocaleLowerCase('tr-TR')
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      urun_id,
      hasta_sikayeti,
      stil_kodu,
      rakip_urun,
      rakip_etken,
      hasta_profili,
    } = await request.json()

    if (!urun_id || !hasta_sikayeti || !stil_kodu) {
      return NextResponse.json({ success: true, found: false })
    }

    const { data: urunKaydi } = await supabase
      .from('urunler')
      .select('id, firma_id, urun_adi')
      .eq('id', urun_id)
      .eq('aktif', true)
      .maybeSingle()

    if (!urunKaydi) {
      return NextResponse.json({ success: true, found: false })
    }

    if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ success: false, error: 'Yetkisiz ürün erişimi' }, { status: 403 })
    }

    const hedefSikayet = norm(hasta_sikayeti)
    const hedefStil = norm(stil_kodu)
    const hedefStilEtiket = norm(STYLE_LABELS[stil_kodu] || stil_kodu)
    const hedefRakipUrun = norm(rakip_urun)
    const hedefRakipEtken = norm(rakip_etken)
    const hedefProfil = norm(hasta_profili) || 'erişkin'

    function kayitEslesiyor(row) {
      // 1. Hasta şikâyeti eşleşmesi
      const rowSikayet = norm(row.hasta_sikayeti || row.claim)
      if (!rowSikayet || rowSikayet !== hedefSikayet) return false

      // 2. Öğrenme stili eşleşmesi
      const rowStilKodu = norm(row.stil_kodu)
      const cprList = Array.isArray(row.stil_cprlar) ? row.stil_cprlar : []
      const stilEslesti =
        rowStilKodu === hedefStil ||
        cprList.some(item => {
          const itemStil = norm(item?.stil_kodu || item?.stil)
          return itemStil === hedefStil || itemStil === hedefStilEtiket
        })
      if (!stilEslesti) return false

      // 3. Rakip ürün eşleşmesi (aynı rakip ürün veya her ikisi de rakipsiz/aynı etken madde)
      const rowRakipUrun = norm(row.rakip_urun)
      const rowRakipEtken = norm(row.rakip_etken)

      if (hedefRakipUrun || rowRakipUrun) {
        if (hedefRakipUrun !== rowRakipUrun) return false
      } else if (hedefRakipEtken !== rowRakipEtken) {
        return false
      }

      // 4. Hasta profili eşleşmesi (profili boş eski kayıtlar yalnızca varsayılan Erişkin'de eşleşir)
      const rowProfil = norm(row.hasta_profili)
      if (!rowProfil) {
        return hedefProfil === 'erişkin'
      }
      return rowProfil === hedefProfil
    }

    const sayfaBoyutu = 100
    let baslangic = 0
    while (true) {
      const { data: adaylar, error, count } = await supabase
        .from('pdf_stock')
        .select('*', { count: 'exact' })
        .eq('kullanici_id', auth.user.kullanici_id)
        .eq('urun_id', urunKaydi.id)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(baslangic, baslangic + sayfaBoyutu - 1)

      if (error) throw error
      if (!adaylar.length) break

      const eslesenler = adaylar.filter(kayitEslesiyor).slice(0, 50)
      if (eslesenler.length > 0) {
        return NextResponse.json({ success: true, found: true, pdfRecord: eslesenler[0] })
      }

      baslangic += adaylar.length
      if (baslangic >= count) break
    }

    return NextResponse.json({ success: true, found: false })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
