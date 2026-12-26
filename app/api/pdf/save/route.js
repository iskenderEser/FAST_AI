import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { extractCprParts } from '@/lib/cprParagraphFormatter'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const {
      kullanici_id: istekKullaniciId,
      firma_id: istekFirmaId,
      urun_id,
      atc_kodu_4,
      hasta_sikayeti,
      endikasyon,
      atc_claim,
      stil_kodu,
      rakip_urun,
      rakip_etken,
      rakip_form,
      parts: istekParts,
      feedback_id,
      feedback_ids,
      urun,
      tedavi_alani,
      kullanim_sekli,
      pozoloji,
      claim,
      ogrenme_stili,
      stil_cprlar,
      pubmed_kanitlari,
      hasta_profili,
      populasyon_norm,
    } = await request.json()

    if (auth.user.rol !== 'admin' && istekKullaniciId && istekKullaniciId !== auth.user.kullanici_id) {
      return NextResponse.json({ success: false, error: 'Başka bir kullanıcı adına kayıt yapılamaz' }, { status: 403 })
    }

    const kullanici_id = auth.user.rol === 'admin'
      ? (istekKullaniciId || auth.user.kullanici_id)
      : auth.user.kullanici_id

    if (!kullanici_id) {
      return NextResponse.json({ error: 'Kullanıcı bilgisi gerekli' }, { status: 400 })
    }

    let urunKaydi = null
    if (urun_id) {
      const { data: bulunanUrun } = await supabase
        .from('urunler')
        .select('id, firma_id, urun_adi, atc_kodu, atc_kodu_4')
        .eq('id', urun_id)
        .maybeSingle()

      if (bulunanUrun) {
        if (auth.user.rol !== 'admin' && bulunanUrun.firma_id !== auth.user.firma_id) {
          return NextResponse.json({ success: false, error: 'Yetkisiz ürün erişimi' }, { status: 403 })
        }
        urunKaydi = bulunanUrun
      }
    }

    const cozumlenenFirmaId =
      urunKaydi?.firma_id ||
      (auth.user.rol === 'admin' ? (istekFirmaId || auth.user.firma_id) : auth.user.firma_id) ||
      null

    const temizAtc4 = String(urunKaydi?.atc_kodu_4 || atc_kodu_4 || '').trim().toUpperCase()
    const gecerliAtc4 = /^[A-Z]\d{2}[A-Z]{1,2}$/.test(temizAtc4) ? temizAtc4 : ''
    const temizSikayet = String(hasta_sikayeti || claim || '').trim()
    const temizEndikasyon = String(endikasyon || '').trim()
    const temizAtcClaim = String(atc_claim || '').trim()
    const aktifPopNorm = String(populasyon_norm || 'eriskin').trim().toLowerCase() || 'eriskin'

    // 1. Ortak 4. Seviye ATC Havuzuna Kayıt (yalnızca PDF Olarak Kaydet onayıyla çalışır)
    let havuzKaydi = null
    if (gecerliAtc4 && temizSikayet) {
      const normSikayet = temizSikayet.toLocaleLowerCase('tr-TR')
      const { data: mevcutProblemler, error: probListErr } = await supabase
        .from('atc_problems')
        .select('id, sira, problem, endikasyon, secim_sayisi, populasyon_norm')
        .eq('atc_kodu', gecerliAtc4)
        .eq('aktif', true)

      if (probListErr) throw probListErr

      const eslesenProb = (mevcutProblemler || []).find(
        p =>
          String(p.populasyon_norm || 'eriskin').trim().toLowerCase() === aktifPopNorm &&
          String(p.problem || '').trim().toLocaleLowerCase('tr-TR') === normSikayet
      )

      if (eslesenProb) {
        const yeniSayac = (Number(eslesenProb.secim_sayisi) || 1) + 1
        await supabase
          .from('atc_problems')
          .update({
            secim_sayisi: yeniSayac,
            ...(!eslesenProb.endikasyon && temizEndikasyon ? { endikasyon: temizEndikasyon } : {}),
          })
          .eq('id', eslesenProb.id)

        const { data: mevcutClaim } = await supabase
          .from('atc_claims')
          .select('id, claim')
          .eq('atc_kodu', gecerliAtc4)
          .eq('sira', eslesenProb.sira)
          .eq('aktif', true)
          .maybeSingle()

        let kaydedilenClaimMetni = mevcutClaim?.claim || temizAtcClaim || temizSikayet
        if (!mevcutClaim && kaydedilenClaimMetni) {
          await supabase.from('atc_claims').insert({
            atc_kodu: gecerliAtc4,
            sira: eslesenProb.sira,
            claim: kaydedilenClaimMetni,
            aktif: true,
          })
        }

        havuzKaydi = {
          sira: eslesenProb.sira,
          problem: eslesenProb.problem,
          endikasyon: eslesenProb.endikasyon || temizEndikasyon,
          claim: kaydedilenClaimMetni,
          secim_sayisi: yeniSayac,
          kaynak: 'db',
          yeni_eklendi: false,
        }
      } else {
        const maxSira = (mevcutProblemler || []).reduce(
          (acc, cur) => Math.max(acc, Number(cur.sira) || 0),
          0
        )
        const yeniSira = maxSira + 1
        const kaydedilecekClaim = temizAtcClaim || temizSikayet

        const { data: eklenenProb, error: insertProbErr } = await supabase
          .from('atc_problems')
          .insert({
            atc_kodu: gecerliAtc4,
            sira: yeniSira,
            problem: temizSikayet,
            endikasyon: temizEndikasyon,
            populasyon_norm: aktifPopNorm,
            secim_sayisi: 1,
            aktif: true,
          })
          .select('id, sira, problem, endikasyon, secim_sayisi, populasyon_norm')
          .maybeSingle()

        if (insertProbErr) {
          // Eşzamanlı kayıt yarışı olduysa mevcut kaydı bul
          const { data: yarisKaydi } = await supabase
            .from('atc_problems')
            .select('id, sira, problem, endikasyon, secim_sayisi, populasyon_norm')
            .eq('atc_kodu', gecerliAtc4)
            .eq('populasyon_norm', aktifPopNorm)
            .eq('aktif', true)

          const bulunan = (yarisKaydi || []).find(
            p => String(p.problem || '').trim().toLocaleLowerCase('tr-TR') === normSikayet
          )
          if (!bulunan) throw insertProbErr

          havuzKaydi = {
            sira: bulunan.sira,
            problem: bulunan.problem,
            endikasyon: bulunan.endikasyon || temizEndikasyon,
            claim: kaydedilecekClaim,
            secim_sayisi: bulunan.secim_sayisi || 1,
            kaynak: 'db',
            yeni_eklendi: false,
          }
        } else if (eklenenProb) {
          const { error: insertClaimErr } = await supabase
            .from('atc_claims')
            .insert({
              atc_kodu: gecerliAtc4,
              sira: eklenenProb.sira,
              claim: kaydedilecekClaim,
              aktif: true,
            })

          if (insertClaimErr) throw insertClaimErr

          havuzKaydi = {
            sira: eklenenProb.sira,
            problem: eklenenProb.problem,
            endikasyon: eklenenProb.endikasyon || temizEndikasyon,
            claim: kaydedilecekClaim,
            secim_sayisi: 1,
            kaynak: 'db',
            yeni_eklendi: true,
          }
        }
      }
    }

    // 2. Onaylı CPR bileşenlerini (claim, avantaj, fayda, recommendation) ayrıştır ve pdf_stock'a kaydet
    const birincilCprMetni = Array.isArray(stil_cprlar) && stil_cprlar.length > 0
      ? String(stil_cprlar[0]?.cpr || '')
      : ''
    const cozumlenenParts = extractCprParts(birincilCprMetni)

    const onayliClaimCumlesi = String(istekParts?.onayli_claim || cozumlenenParts.onayli_claim || '').trim()
    const onayliAvantaj      = String(istekParts?.avantaj || cozumlenenParts.avantaj || '').trim()
    const onayliFayda        = String(istekParts?.fayda || cozumlenenParts.fayda || '').trim()
    const onayliRecomm       = String(istekParts?.recommendation || cozumlenenParts.recommendation || '').trim()

    const { data, error } = await supabase
      .from('pdf_stock')
      .insert({
        kullanici_id,
        urun_id:        urunKaydi?.id || urun_id || null,
        urun:           urun || urunKaydi?.urun_adi || '',
        tedavi_alani:   gecerliAtc4 || tedavi_alani || urunKaydi?.atc_kodu || '',
        atc_kodu_4:     gecerliAtc4,
        kullanim_sekli: kullanim_sekli || '',
        pozoloji:       pozoloji || '',
        claim:          temizSikayet || claim || '',
        hasta_sikayeti: temizSikayet,
        onayli_claim:   onayliClaimCumlesi,
        avantaj:        onayliAvantaj,
        fayda:          onayliFayda,
        recommendation: onayliRecomm,
        stil_kodu:      String(stil_kodu || '').trim(),
        ogrenme_stili:  ogrenme_stili || '',
        rakip_urun:     String(rakip_urun || '').trim(),
        rakip_etken:    String(rakip_etken || '').trim(),
        rakip_form:     String(rakip_form || '').trim(),
        stil_cprlar:    Array.isArray(stil_cprlar) ? stil_cprlar : [],
        pubmed_kanitlari: Array.isArray(pubmed_kanitlari) ? pubmed_kanitlari : [],
        hasta_profili:  String(hasta_profili || '').trim(),
      })
      .select()
      .single()

    if (error) throw error

    // 3. Onaylanan üretimin cpr_feedback kaydını arsivlendi: true yap
    const arsivlenecekIdler = Array.isArray(feedback_ids) && feedback_ids.length > 0
      ? Array.from(new Set(feedback_ids.filter(Boolean)))
      : (feedback_id ? [feedback_id] : [])

    if (arsivlenecekIdler.length > 0) {
      const { error: feedbackError } = await supabase
        .from('cpr_feedback')
        .update({ arsivlendi: true })
        .in('id', arsivlenecekIdler)
        .eq('kullanici_id', kullanici_id)

      if (feedbackError) {
        console.error('Feedback güncelleme hatası:', feedbackError.message)
      }
    }

    return NextResponse.json({
      success: true,
      data,
      havuz_kaydi: havuzKaydi,
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
