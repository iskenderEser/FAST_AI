import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { NextResponse } from 'next/server'
import { normEndikasyonAnahtari } from '@/lib/hastaProfili'

export async function GET(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const { searchParams } = new URL(request.url)
    const type       = searchParams.get('type')
    const atc_kodu_4 = searchParams.get('atc4')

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

    // 4. Seviye ATC onaylı Hasta Şikâyeti (atc_problems) ve eşleşen atc_claims havuzu (0 token)
    if (atc_kodu_4) {
      const temizAtc4 = String(atc_kodu_4).trim().toUpperCase()
      const temizPop = String(searchParams.get('pop') || 'eriskin').trim().toLowerCase() || 'eriskin'
      const arananEndikasyon = normEndikasyonAnahtari(searchParams.get('endikasyon') || '')
      const popListe =
        temizPop === 'eriskin_kadin' || temizPop === 'eriskin_erkek'
          ? ['eriskin', temizPop]
          : [temizPop]
      const [{ data: problems, error: probErr }, { data: claims, error: claimErr }] = await Promise.all([
        supabase
          .from('atc_problems')
          .select('id, sira, problem, endikasyon, secim_sayisi, populasyon_norm')
          .eq('atc_kodu', temizAtc4)
          .in('populasyon_norm', popListe)
          .eq('aktif', true)
          .order('secim_sayisi', { ascending: false })
          .order('sira', { ascending: true }),
        supabase
          .from('atc_claims')
          .select('id, sira, claim')
          .eq('atc_kodu', temizAtc4)
          .eq('aktif', true)
          .order('sira', { ascending: true }),
      ])

      if (probErr) throw probErr
      if (claimErr) throw claimErr

      const claimBySira = new Map()
      ;(claims || []).forEach(c => {
        claimBySira.set(Number(c.sira), c.claim)
      })

      const suzulmusProblemler = arananEndikasyon
        ? (problems || []).filter(p => normEndikasyonAnahtari(p.endikasyon) === arananEndikasyon)
        : (problems || [])

      const items = suzulmusProblemler.map(p => ({
        sira: p.sira,
        problem: p.problem,
        endikasyon: p.endikasyon || '',
        claim: claimBySira.get(Number(p.sira)) || '',
        secim_sayisi: p.secim_sayisi ?? 1,
        kaynak: 'db',
      }))

      return NextResponse.json({
        success: true,
        atc_kodu_4: temizAtc4,
        populasyon_norm: temizPop,
        items,
        problems: suzulmusProblemler,
        claims: claims || [],
      })
    }

    return NextResponse.json({ error: 'Geçersiz parametre' }, { status: 400 })

  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}