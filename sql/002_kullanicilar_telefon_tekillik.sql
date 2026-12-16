-- FAST-CPR Kullanıcı Telefon Numarası Sistem Geneli Tekillik Kuralı
-- Oluşturulma Tarihi: 16 Aralık 2026

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_class rel ON rel.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = rel.relnamespace
    WHERE n.nspname = 'public'
      AND rel.relname = 'kullanicilar'
      AND c.conname = 'kullanicilar_telefon_hash_key'
  ) THEN
    ALTER TABLE public.kullanicilar
      ADD CONSTRAINT kullanicilar_telefon_hash_key UNIQUE (telefon_hash);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_kullanicilar_firma_id
  ON public.kullanicilar (firma_id);

ALTER TABLE public.kullanicilar
  DROP CONSTRAINT IF EXISTS kullanicilar_firma_id_telefon_hash_key;

DROP INDEX IF EXISTS public.idx_kullanicilar_telefon_hash;

COMMIT;

SELECT
  c.conname AS kisit_adi,
  pg_get_constraintdef(c.oid) AS tanim
FROM pg_constraint c
JOIN pg_class rel ON rel.oid = c.conrelid
JOIN pg_namespace n ON n.oid = rel.relnamespace
WHERE n.nspname = 'public'
  AND rel.relname = 'kullanicilar'
ORDER BY c.conname;
