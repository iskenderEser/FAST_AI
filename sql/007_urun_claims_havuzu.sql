-- FAST-CPR Adım 2: Sahada Öğrenen Ürün Bazlı Hasta Şikâyeti (Claim + Problem) Havuzu
-- Not: Mevcut public.atc_claims ve public.atc_problems tabloları yedek olarak korunur.
-- Temsilci tarafından seçilip CPR üretiminde kullanılan her yeni şikâyet bu tabloya kalıcı yazılır;
-- sonraki kullanımlarda 0 token maliyetiyle tercih sırasına göre listelenir (ürün başına doygunluk sınırı: 15).
-- Oluşturulma Tarihi: 20 Aralık 2026

-- 1. Ürün bazlı şikâyet ve eşleşen medikal problem tablosu (urunler.id = bigint)
CREATE TABLE IF NOT EXISTS public.urun_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  urun_id bigint NOT NULL REFERENCES public.urunler(id) ON DELETE CASCADE,
  atc_kodu text NOT NULL DEFAULT '',
  claim text NOT NULL,
  problem text NOT NULL DEFAULT '',
  endikasyon text NOT NULL DEFAULT '',
  kaynak text NOT NULL DEFAULT 'ai_secildi',
  secim_sayisi integer NOT NULL DEFAULT 1,
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Aynı üründe mükerrer hasta şikâyetini engelleyen tekillik indeksi
CREATE UNIQUE INDEX IF NOT EXISTS idx_urun_claims_urun_claim_unique
  ON public.urun_claims (urun_id, lower(btrim(claim)));

-- 3. Ürün seçildiğinde aktif şikâyetleri tercih sırasına göre hızlı getiren indeks
CREATE INDEX IF NOT EXISTS idx_urun_claims_urun_aktif_secim
  ON public.urun_claims (urun_id, aktif, secim_sayisi DESC, created_at ASC);

-- 4. Doğrulama çıktısı
SELECT
  table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'urun_claims'
ORDER BY ordinal_position;
