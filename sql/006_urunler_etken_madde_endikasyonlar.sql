ALTER TABLE public.urunler
  ADD COLUMN IF NOT EXISTS etken_madde text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS endikasyonlar text[] NOT NULL DEFAULT '{}'::text[];

SELECT column_name, data_type
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'urunler'
  AND column_name IN ('etken_madde', 'endikasyonlar')
ORDER BY column_name;
