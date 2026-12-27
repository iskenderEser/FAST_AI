import { supabase } from '@/lib/supabase'

const BELLEK_LIMIT = 150
const bellekKayitlari = []
let tabloDurumu = 'bilinmiyor' // 'var' | 'yok' | 'bilinmiyor'

export async function kaydetAdminAudit({
  baslik,
  detay = '',
  yapi = 'med',
  ikon = 'activity',
  kullanici_id = null,
  firma_id = null,
} = {}) {
  if (!baslik) return

  const temizYapi = yapi === 'teg' ? 'teg' : 'med'
  const kayit = {
    id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    baslik: String(baslik).trim(),
    detay: String(detay || '').trim(),
    yapi: temizYapi,
    ikon: String(ikon || 'activity').trim(),
    kullanici_id: kullanici_id || null,
    firma_id: firma_id || null,
    created_at: new Date().toISOString(),
  }

  bellekKayitlari.unshift(kayit)
  if (bellekKayitlari.length > BELLEK_LIMIT) {
    bellekKayitlari.length = BELLEK_LIMIT
  }

  if (tabloDurumu === 'yok') return

  try {
    const { error } = await supabase.from('admin_audit_log').insert({
      baslik: kayit.baslik,
      detay: kayit.detay,
      yapi: kayit.yapi,
      ikon: kayit.ikon,
      kullanici_id: kayit.kullanici_id,
      firma_id: kayit.firma_id,
    })
    if (error) {
      if (/relation .* does not exist|schema cache/i.test(error.message || '')) {
        tabloDurumu = 'yok'
      }
    } else {
      tabloDurumu = 'var'
    }
  } catch {
    // Sessizce bellek kaydıyla devam et
  }
}

export async function okuAdminAudit({ yapi = 'med', firmaId = null, limit = 50 } = {}) {
  const temizYapi = yapi === 'teg' ? 'teg' : 'med'
  const sonuc = []
  const gorulenAnahtarlar = new Set()

  const ekle = (item) => {
    if (!item?.baslik) return
    if (item.yapi !== temizYapi) return
    if (firmaId && item.firma_id && String(item.firma_id) !== String(firmaId)) return
    const dakikaAnahtar = `${item.baslik}|${item.detay}|${String(item.created_at || '').slice(0, 16)}`
    if (gorulenAnahtarlar.has(dakikaAnahtar)) return
    gorulenAnahtarlar.add(dakikaAnahtar)
    sonuc.push(item)
  }

  // 1) Kalıcı admin_audit_log tablosu varsa oku
  if (tabloDurumu !== 'yok') {
    try {
      let q = supabase
        .from('admin_audit_log')
        .select('id, baslik, detay, yapi, ikon, firma_id, created_at')
        .eq('yapi', temizYapi)
        .order('created_at', { ascending: false })
        .limit(limit)
      if (firmaId) q = q.eq('firma_id', firmaId)

      const { data, error } = await q
      if (error) {
        if (/relation .* does not exist|schema cache/i.test(error.message || '')) {
          tabloDurumu = 'yok'
        }
      } else {
        tabloDurumu = 'var'
        for (const r of data || []) ekle(r)
      }
    } catch {
      // Devam et
    }
  }

  // 2) Oturum içi anlık yapılan admin işlemlerini ekle
  for (const b of bellekKayitlari) {
    ekle(b)
  }

  // 3) Veritabanındaki gerçek zaman damgalı sistem kayıtlarından doğal denetim izi tamamla
  try {
    if (temizYapi === 'med') {
      let kulQ = supabase
        .from('kullanicilar')
        .select('id, ad_soyad, rol, firma_id, aktif, created_at, firmalar(firma_adi, beseri_aktif)')
        .order('created_at', { ascending: false })
        .limit(15)
      if (firmaId) kulQ = kulQ.eq('firma_id', firmaId)

      let pdfQ = supabase
        .from('pdf_stock')
        .select('id, urun, atc_kodu_4, ogrenme_stili, created_at')
        .neq('atc_kodu_4', '')
        .order('created_at', { ascending: false })
        .limit(15)

      const [{ data: kulRows }, { data: pdfRows }] = await Promise.all([kulQ, pdfQ])

      for (const k of kulRows || []) {
        if (k.firmalar && k.firmalar.beseri_aktif === false && k.rol !== 'admin') continue
        const rolEtiket = k.rol === 'admin' ? 'Sistem Admini' : (k.rol === 'yonetici' ? 'Firma Yöneticisi' : 'Saha Kullanıcısı')
        const firmaAd = k.firmalar?.firma_adi || 'Platform geneli'
        ekle({
          id: `kul_${k.id}`,
          baslik: k.aktif ? 'Kullanıcı yetkisi tanımlı' : 'Kullanıcı pasif durumda',
          detay: `${k.ad_soyad} · ${rolEtiket} · ${firmaAd}`,
          yapi: 'med',
          ikon: 'users',
          firma_id: k.firma_id,
          created_at: k.created_at,
        })
      }

      if (!firmaId) {
        for (const p of pdfRows || []) {
          ekle({
            id: `pdf_med_${p.id}`,
            baslik: 'Onaylı Beşeri CPR PDF arşivlendi',
            detay: `${p.urun || 'İlaç'} · ${p.atc_kodu_4}${p.ogrenme_stili ? ` · ${p.ogrenme_stili}` : ''}`,
            yapi: 'med',
            ikon: 'file',
            firma_id: null,
            created_at: p.created_at,
          })
        }
      }
    } else {
      let tegQ = supabase
        .from('teg_urunler')
        .select('id, urun_adi, ana_firma, firma_id, bilesenler, updated_at')
        .neq('bilesenler', '[]')
        .order('updated_at', { ascending: false })
        .limit(20)
      if (firmaId) tegQ = tegQ.eq('firma_id', firmaId)

      let pdfTegQ = supabase
        .from('pdf_stock')
        .select('id, urun, tedavi_alani, ogrenme_stili, created_at')
        .eq('atc_kodu_4', '')
        .ilike('tedavi_alani', 'TEG%')
        .order('created_at', { ascending: false })
        .limit(15)

      const [{ data: tegRows }, { data: pdfTegRows }] = await Promise.all([tegQ, pdfTegQ])

      for (const t of tegRows || []) {
        ekle({
          id: `teg_card_${t.id}`,
          baslik: 'TEG etiket içerik kartı doğrulandı',
          detay: `${t.urun_adi}${t.ana_firma ? ` · ${t.ana_firma}` : ''}`,
          yapi: 'teg',
          ikon: 'shield',
          firma_id: t.firma_id,
          created_at: t.updated_at,
        })
      }

      if (!firmaId) {
        for (const p of pdfTegRows || []) {
          ekle({
            id: `pdf_teg_${p.id}`,
            baslik: 'Onaylı TEG CPR PDF arşivlendi',
            detay: `${p.urun || 'TEG Ürünü'}${p.ogrenme_stili ? ` · ${p.ogrenme_stili}` : ''}`,
            yapi: 'teg',
            ikon: 'file',
            firma_id: null,
            created_at: p.created_at,
          })
        }
      }
    }
  } catch {
    // Sessizce geç
  }

  return sonuc
    .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
    .slice(0, limit)
}
