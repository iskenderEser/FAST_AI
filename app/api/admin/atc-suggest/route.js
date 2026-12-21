import { supabase } from '@/lib/supabase'
import { requireAuth } from '@/lib/auth'
import { generateText } from '@/lib/aiClient'
import { NextResponse } from 'next/server'

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici'] })
    if (!auth.ok) return auth.response

    const { urun_adi, etken_madde, endikasyonlar, ozellikler } = await request.json()

    if (!urun_adi || !String(urun_adi).trim()) {
      return NextResponse.json({ error: 'Ürün adı zorunlu' }, { status: 400 })
    }

    const etkenStr = String(etken_madde || '').trim()
    const endikasyonStr = Array.isArray(endikasyonlar)
      ? endikasyonlar.filter(Boolean).join('; ')
      : String(endikasyonlar || '').split('\n').map(s => s.trim()).filter(Boolean).join('; ')
    const ozelliklerStr = Array.isArray(ozellikler)
      ? ozellikler.filter(Boolean).join(', ')
      : String(ozellikler || '').split('\n').map(s => s.trim()).filter(Boolean).join(', ')

    if (!etkenStr && !endikasyonStr && !ozelliklerStr) {
      return NextResponse.json(
        { error: 'Doğru 4. seviye ATC tespiti için Etken Madde, Onaylı Endikasyonlar veya Özellikler alanlarından en az birini girin.' },
        { status: 400 }
      )
    }

    // Referans için mevcut 2. seviye ve kayıtlı 4. seviye kodları çek
    const [{ data: kodlar2, error: err2 }, { data: kodlar4, error: err4 }] = await Promise.all([
      supabase.from('atc_kodlari').select('kod, aciklama').eq('seviye', 2).order('kod', { ascending: true }),
      supabase.from('atc_kodlari').select('kod, aciklama').eq('seviye', 4).order('kod', { ascending: true }),
    ])

    if (err2) throw err2
    if (err4) throw err4

    const ustKodListesi = (kodlar2 || []).map(k => `${k.kod}: ${k.aciklama}`).join('\n')
    const mevcutAtc4Listesi = (kodlar4 || []).length > 0
      ? (kodlar4 || []).map(k => `${k.kod}: ${k.aciklama}`).join('\n')
      : '(Henüz kayıtlı 4. seviye kod yok)'

    const prompt = `Sen WHO ATC (Anatomical Therapeutic Chemical) ilaç sınıflandırma uzmanısın.
Verilen ürün bilgilerine göre ilacın RESMÎ WHO 4. SEVİYE ATC KODUNU (kimyasal/terapötik/farmakolojik alt grup) belirle.

ÜRÜN BİLGİLERİ:
- Ürün Adı: ${String(urun_adi).trim()}
${etkenStr ? `- Etken Madde: ${etkenStr}` : ''}
${endikasyonStr ? `- Onaylı Endikasyonlar: ${endikasyonStr}` : ''}
${ozelliklerStr ? `- Özellikler: ${ozelliklerStr}` : ''}

KESİN KURALLAR:
1. 4. seviye ATC kodu TAM 5 KARAKTERDİR: 1 Büyük Harf + 2 Rakam + 2 Büyük Harf (Örnekler: J01FA, J01CR, J01DC, J02AC, M01AE, A02BC, R06AX, C09AA, D01AC).
2. ASLA 2. seviye (örn. J01), 3. seviye (örn. J01F) veya 5. seviye etken madde kodu (örn. J01FA10) yazma! Yalnızca 5 karakterlik 4. seviye grup kodunu yaz.
3. ATC_ADI satırına molekül/ürün adını değil, o 4. seviye ATC alt grubunun Türkçe standart grup adını yaz (Örn: "Makrolidler", "Propiyonik asit türevleri", "Triazol türevleri", "Beta-laktamaz inhibitörlü penisilin kombinasyonları").
4. Üst 2. seviye grup referans listesi:
${ustKodListesi}

Sistemde daha önce tanımlanmış 4. seviye kodlar (uygunsa aynı grup adını koru):
${mevcutAtc4Listesi}

Yanıtını SADECE şu 3 satırlık formatta ver:
ATC_KODU: [5 karakterlik 4. seviye ATC kodu]
ATC_ADI: [4. seviye ATC grubunun Türkçe adı]
ACIKLAMA: [Neden bu 4. seviye ATC grubuna girdiğinin 1 cümlelik açıklaması]`

    const yanit = await generateText(prompt, { temperature: 0.1, maxOutputTokens: 220 })

    const atcMatch = yanit.match(/ATC_KODU:\s*([A-Z]\d{2}[A-Z]{2})(?:\d{2})?\b/i)
    const atcKodu4 = atcMatch ? atcMatch[1].toUpperCase() : null

    if (!atcKodu4) {
      return NextResponse.json(
        { success: false, error: 'Geçerli bir 4. seviye ATC kodu üretilemedi. Lütfen Etken Madde bilgisini kontrol edin.' },
        { status: 422 }
      )
    }

    const adiMatch = yanit.match(/ATC_ADI:\s*(.+)/i)
    const aciklamaMatch = yanit.match(/ACIKLAMA:\s*(.+)/i) || yanit.match(/AÇIKLAMA:\s*(.+)/i)

    const atcAdi4 = adiMatch
      ? adiMatch[1].trim().replace(/^\[|\]$/g, '')
      : `${atcKodu4} Alt Grubu`
    const gerekce = aciklamaMatch ? aciklamaMatch[1].trim() : ''
    const ustKod = atcKodu4.slice(0, 3)

    // 4. seviye ATC kodunu mevcut 2. seviye kodlara dokunmadan atc_kodlari tablosuna kaydet (varsa koru/güncelle)
    const { data: mevcutKod } = await supabase
      .from('atc_kodlari')
      .select('kod, aciklama, seviye, ust_kod')
      .eq('kod', atcKodu4)
      .maybeSingle()

    let kayitliAciklama = atcAdi4
    if (!mevcutKod) {
      const { error: upsertErr } = await supabase
        .from('atc_kodlari')
        .insert({
          kod: atcKodu4,
          aciklama: atcAdi4,
          seviye: 4,
          ust_kod: ustKod,
        })
      if (upsertErr) throw upsertErr
    } else {
      kayitliAciklama = mevcutKod.aciklama || atcAdi4
    }

    return NextResponse.json({
      success: true,
      atc_kodu_4: atcKodu4,
      atc_adi_4: kayitliAciklama,
      ust_kod: ustKod,
      oneri: gerekce
        ? `${atcKodu4} (${kayitliAciklama}) — ${gerekce}`
        : `${atcKodu4} — ${kayitliAciklama}`,
    })
  } catch (err) {
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
