-- Ortak hasta şikâyeti havuzunda (atc_problems) profil ayrımı
-- Mevcut (etiketsiz) kayıtlar varsayılan olarak 'eriskin' kabul edilir.
-- Böylece Çocuk / Gebelik / Özel Durum şikâyetleri Erişkin havuzuna karışmaz.

BEGIN;

ALTER TABLE public.atc_problems
  ADD COLUMN IF NOT EXISTS populasyon_norm text NOT NULL DEFAULT 'eriskin';

CREATE INDEX IF NOT EXISTS idx_atc_problems_atc_pop
  ON public.atc_problems (atc_kodu, populasyon_norm);

COMMIT;

-- Doğrulama
SELECT COUNT(*) AS atc_problems_populasyon_kolonu
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'atc_problems'
  AND column_name = 'populasyon_norm';
