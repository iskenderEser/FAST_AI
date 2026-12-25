-- Adım 1: Kişiye Özel Tanıtım Kriterleri (Popülasyon ve Hedef Hasta Profili)
-- pubmed_kanitlari önbellek anahtarına populasyon_norm eklenir; böylece Çocuk, Erişkin, İleri Yaş ve özel durum çalışmaları birbirine karışmaz.
-- pdf_stock tablosuna seçili hasta profilini saklamak için hasta_profili kolonu eklenir.

BEGIN;

ALTER TABLE public.pubmed_kanitlari
  ADD COLUMN IF NOT EXISTS populasyon_norm text NOT NULL DEFAULT 'eriskin',
  ADD COLUMN IF NOT EXISTS populasyon_etiket text NOT NULL DEFAULT 'Erişkin';

ALTER TABLE public.pubmed_kanitlari
  DROP CONSTRAINT IF EXISTS pubmed_kanitlari_anahtar_key;

ALTER TABLE public.pubmed_kanitlari
  ADD CONSTRAINT pubmed_kanitlari_anahtar_key
  UNIQUE (etken_norm, rakip_norm, endikasyon_norm, populasyon_norm);

DROP INDEX IF EXISTS public.idx_pubmed_kanitlari_anahtar;

CREATE INDEX IF NOT EXISTS idx_pubmed_kanitlari_anahtar
  ON public.pubmed_kanitlari (etken_norm, rakip_norm, endikasyon_norm, populasyon_norm);

ALTER TABLE public.pdf_stock
  ADD COLUMN IF NOT EXISTS hasta_profili text NOT NULL DEFAULT '';

COMMIT;

-- Doğrulama
SELECT
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'pubmed_kanitlari' AND column_name = 'populasyon_norm') AS pubmed_populasyon_kolonu,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'pdf_stock' AND column_name = 'hasta_profili') AS pdf_stock_profil_kolonu;
