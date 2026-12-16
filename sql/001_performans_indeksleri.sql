-- FAST-CPR Performans İndeksleri (Tekrar çalıştırılabilir / Idempotent)
-- Oluşturulma Tarihi: 16 Aralık 2026

-- 1. Raporlama sorguları (Admin, Yönetici, Temsilci)
CREATE INDEX IF NOT EXISTS idx_cpr_feedback_created_at
  ON public.cpr_feedback (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cpr_feedback_firma_created_at
  ON public.cpr_feedback (firma_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_cpr_feedback_kullanici_created_at
  ON public.cpr_feedback (kullanici_id, created_at DESC);

-- 2. CPR Arşivi listeleme sorgusu
CREATE INDEX IF NOT EXISTS idx_pdf_stock_kullanici_created_at
  ON public.pdf_stock (kullanici_id, created_at DESC);

-- 3. Firma bazlı aktif ürün listeleme sorgusu
CREATE INDEX IF NOT EXISTS idx_urunler_firma_aktif_ad
  ON public.urunler (firma_id, aktif, urun_adi);

-- 4. Giriş ve telefon numarası arama sorguları
CREATE INDEX IF NOT EXISTS idx_kullanicilar_telefon_hash
  ON public.kullanicilar (telefon_hash);

-- Doğrulama çıktısı
SELECT
  tablename AS tablo,
  indexname AS indeks_adi
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_cpr_feedback_created_at',
    'idx_cpr_feedback_firma_created_at',
    'idx_cpr_feedback_kullanici_created_at',
    'idx_pdf_stock_kullanici_created_at',
    'idx_urunler_firma_aktif_ad',
    'idx_kullanicilar_telefon_hash'
  )
ORDER BY tablename, indexname;
