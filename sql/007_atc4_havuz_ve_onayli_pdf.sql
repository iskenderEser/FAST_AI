-- Adım 2.1: 4. Seviye ATC Ortak Havuzu ve Onaylı CPR/PDF Veritabanı Hazırlığı
-- Mevcut 2. seviye atc_kodlari (91 kayıt) ve atc_problems / atc_claims (910 kayıt) silinmez ve değiştirilmez.

-- 1. atc_kodlari: seviye bazlı hızlı sorgu indeksi (seviye = 2 ve seviye = 4 ayrımı için)
ALTER TABLE public.atc_kodlari
  DROP CONSTRAINT IF EXISTS atc_kodlari_seviye_check;

CREATE INDEX IF NOT EXISTS idx_atc_kodlari_seviye_kod
  ON public.atc_kodlari (seviye, kod);

-- 2. urunler: mevcut atc_kodu (2. seviye) korunarak 4. seviye ATC alanı eklenir
ALTER TABLE public.urunler
  ADD COLUMN IF NOT EXISTS atc_kodu_4 text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_urunler_atc_kodu_4
  ON public.urunler (atc_kodu_4);

-- 3. atc_problems ve atc_claims: 10 sıra sınırı varsa kaldırılır, seçim sayacı ve 4. seviye tekillik/performans indeksleri eklenir
ALTER TABLE public.atc_problems
  DROP CONSTRAINT IF EXISTS atc_problems_sira_check;

ALTER TABLE public.atc_claims
  DROP CONSTRAINT IF EXISTS atc_claims_sira_check;

ALTER TABLE public.atc_problems
  ADD COLUMN IF NOT EXISTS secim_sayisi integer NOT NULL DEFAULT 1;

CREATE INDEX IF NOT EXISTS idx_atc_problems_atc_aktif_sira
  ON public.atc_problems (atc_kodu, aktif, sira);

CREATE UNIQUE INDEX IF NOT EXISTS uq_atc_problems_atc4_problem
  ON public.atc_problems (atc_kodu, lower(btrim(problem)))
  WHERE char_length(atc_kodu) = 5 AND aktif = true;

CREATE INDEX IF NOT EXISTS idx_atc_claims_atc_aktif_sira
  ON public.atc_claims (atc_kodu, aktif, sira);

-- 4. pdf_stock: onaylı CPR bileşenleri (hasta şikâyeti, claim, avantaj, fayda, recommendation) ve firma içi hazır PDF eşleşme alanları
ALTER TABLE public.pdf_stock
  ADD COLUMN IF NOT EXISTS firma_id uuid REFERENCES public.firmalar(id),
  ADD COLUMN IF NOT EXISTS urun_id bigint REFERENCES public.urunler(id),
  ADD COLUMN IF NOT EXISTS atc_kodu_4 text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS hasta_sikayeti text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS onayli_claim text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avantaj text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS fayda text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS recommendation text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS stil_kodu text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rakip_urun text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rakip_etken text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rakip_form text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_pdf_stock_hazir_eslesme
  ON public.pdf_stock (firma_id, urun_id, stil_kodu, created_at DESC);

-- 5. Doğrulama sorgusu
SELECT
  (SELECT COUNT(*) FROM public.atc_kodlari WHERE seviye = 2) AS korunan_atc2_sayisi,
  (SELECT COUNT(*) FROM public.atc_problems) AS korunan_problems_sayisi,
  (SELECT COUNT(*) FROM public.atc_claims) AS korunan_claims_sayisi,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'urunler' AND column_name = 'atc_kodu_4') AS urunler_atc4_kolonu,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'pdf_stock' AND column_name IN ('firma_id', 'urun_id', 'atc_kodu_4', 'hasta_sikayeti', 'onayli_claim', 'avantaj', 'fayda', 'recommendation', 'stil_kodu', 'rakip_urun', 'rakip_etken', 'rakip_form')) AS pdf_stock_yeni_kolon_sayisi;
