import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import {
  generateProductClaimCandidates,
  isMissingTableError,
  MAX_URUN_CLAIMS,
} from '@/lib/urunClaimsService'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const body = await request.json().catch(() => ({}))
    const { urun_id, existing_claims = [], rakip = '', rakip_etken = '' } = body

    if (!urun_id) {
      return NextResponse.json({ error: 'Ürün seçimi gerekli.' }, { status: 400 })
    }

    const { data: urunKaydi, error: urunErr } = await supabase
      .from('urunler')
      .select('*')
      .eq('id', urun_id)
      .eq('aktif', true)
      .single()

    if (urunErr || !urunKaydi) {
      return NextResponse.json({ error: 'Ürün bulunamadı.' }, { status: 404 })
    }

    if (auth.user.rol !== 'admin' && urunKaydi.firma_id !== auth.user.firma_id) {
      return NextResponse.json({ error: 'Bu ürüne erişim yetkiniz yok.' }, { status: 403 })
    }

    // Doygunluk kontrolü (15 onaylı şikâyete ulaşıldıysa token yakma)
    let approvedCount = 0
    const { data: dbRows, error: countErr } = await supabase
      .from('urun_claims')
      .select('claim')
      .eq('urun_id', urun_id)
      .eq('aktif', true)

    if (countErr && !isMissingTableError(countErr)) {
      throw countErr
    }
    if (Array.isArray(dbRows)) {
      approvedCount = dbRows.length
    }

    if (approvedCount >= MAX_URUN_CLAIMS) {
      return NextResponse.json({
        success: true,
        saturated: true,
        candidates: [],
        approvedCount,
        maxClaims: MAX_URUN_CLAIMS,
        canSuggestMore: false,
        message: `Bu ürün için ${MAX_URUN_CLAIMS} onaylı şikâyet doygunluğuna ulaşıldı.`,
      })
    }

    const tumMevcutlar = Array.from(
      new Set([
        ...(dbRows || []).map((r) => r.claim),
        ...(Array.isArray(existing_claims) ? existing_claims : []),
      ].filter(Boolean))
    )

    const remainingSlots = Math.max(1, Math.min(3, MAX_URUN_CLAIMS - approvedCount))
    const candidates = await generateProductClaimCandidates({
      urun: urunKaydi,
      count: remainingSlots,
      existingClaims: tumMevcutlar,
      rakip,
      rakip_etken,
    })

    return NextResponse.json({
      success: true,
      saturated: false,
      candidates: candidates.map((c) => ({
        claim: c.claim,
        problem: c.problem,
        endikasyon: c.endikasyon || '',
        isCandidate: true,
      })),
      approvedCount,
      maxClaims: MAX_URUN_CLAIMS,
      canSuggestMore: approvedCount < MAX_URUN_CLAIMS,
    })
  } catch (err) {
    console.error('suggest-claims hatası:', err?.message)
    return NextResponse.json(
      { error: 'Yeni hasta şikâyeti önerilirken bir hata oluştu.' },
      { status: 500 }
    )
  }
}
