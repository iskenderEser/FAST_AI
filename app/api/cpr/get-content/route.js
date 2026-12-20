import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { getOrSeedProductClaims, MAX_URUN_CLAIMS } from '@/lib/urunClaimsService'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const type     = searchParams.get('type')
    const atc_kodu = searchParams.get('atc')
    const urun_id  = searchParams.get('urun_id')

    // S4 soruları
    if (type === 's4') {
      const { data, error } = await supabase
        .from('s4_questions')
        .select('grup, sira, soru')
        .eq('aktif', true)
        .order('sira')

      if (error) throw error

      const grouped = { T: [], A: [], C: [], E: [] }
      data.forEach(q => {
        if (grouped[q.grup] !== undefined) {
          grouped[q.grup].push(q.soru)
        }
      })

      return NextResponse.json({ success: true, s4: grouped })
    }

    // LSA soruları
    if (type === 'lsa') {
      const { data, error } = await supabase
        .from('lsa_questions')
        .select('stil, kategori, eksen, sira, soru')
        .eq('aktif', true)
        .order('sira')

      if (error) throw error

      return NextResponse.json({ success: true, lsa: data })
    }

    // 1. Öncelik: Ürün bazlı sahada öğrenen şikâyet havuzu (urun_claims — DB'de varsa 0 token)
    if (urun_id) {
      const { data: urunKaydi } = await supabase
        .from('urunler')
        .select('*')
        .eq('id', urun_id)
        .eq('aktif', true)
        .maybeSingle()

      if (urunKaydi) {
        if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== auth.user.firma_id) {
          return NextResponse.json({ success: false, error: 'Bu ürüne erişim yetkiniz yok' }, { status: 403 })
        }

        const productPool = await getOrSeedProductClaims(urunKaydi)
        if (productPool && productPool.items.length > 0) {
          const claims = productPool.items.map((item, index) => ({
            id: item.id,
            sira: index + 1,
            claim: item.claim,
            problem: item.problem,
            secim_sayisi: item.secim_sayisi,
            isCandidate: false,
          }))
          const problems = productPool.items.map((item, index) => ({
            sira: index + 1,
            problem: item.problem,
          }))

          return NextResponse.json({
            success: true,
            source: 'urun_claims',
            claims,
            problems,
            approvedCount: productPool.approvedCount,
            maxClaims: productPool.maxClaims,
            canSuggestMore: productPool.canSuggestMore,
          })
        }
      }
    }

    // 2. Yedek: ATC bazlı sabit tablolar (atc_claims + atc_problems)
    if (atc_kodu) {
      const { data: claims } = await supabase
        .from('atc_claims')
        .select('sira, claim')
        .eq('atc_kodu', atc_kodu)
        .eq('aktif', true)
        .order('sira')

      const { data: problems } = await supabase
        .from('atc_problems')
        .select('sira, problem')
        .eq('atc_kodu', atc_kodu)
        .eq('aktif', true)
        .order('sira')

      return NextResponse.json({
        success: true,
        source: 'atc_claims',
        claims: claims || [],
        problems: problems || [],
        approvedCount: 0,
        maxClaims: MAX_URUN_CLAIMS,
        canSuggestMore: Boolean(urun_id),
      })
    }

    return NextResponse.json({ error: 'Geçersiz parametre' }, { status: 400 })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
