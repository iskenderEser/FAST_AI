-- Adım 1: PubMed Klinik Kanıt Önbellek Tablosu ve PDF Referans Kolonu
-- İlk kez sorulan (etken_madde + rakip_etken + endikasyon) üçlüsü PubMed'de aranır, AMBOSS kanıt süzgecinden geçirilir ve bu tabloya kaydedilir.
-- Sonraki tüm sorgularda (kanıt bulunamamış 'yok' kayıtları dahil) PubMed'e gidilmeden doğrudan bu tablodan okunur.

BEGIN;

CREATE TABLE IF NOT EXISTS public.pubmed_kanitlari (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  etken_madde     text NOT NULL,
  rakip_etken     text NOT NULL DEFAULT '',
  endikasyon      text NOT NULL,
  etken_norm      text NOT NULL,
  rakip_norm      text NOT NULL DEFAULT '',
  endikasyon_norm text NOT NULL,
  kanit_duzeyi    text NOT NULL CHECK (kanit_duzeyi IN ('karsilastirmali', 'urun_klinik', 'yok')),
  arama_sorgusu   text NOT NULL DEFAULT '',
  kanitlar        jsonb NOT NULL DEFAULT '[]'::jsonb,
  checked_at      timestamptz NOT NULL DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pubmed_kanitlari_anahtar_key UNIQUE (etken_norm, rakip_norm, endikasyon_norm)
);

CREATE INDEX IF NOT EXISTS idx_pubmed_kanitlari_anahtar
  ON public.pubmed_kanitlari (etken_norm, rakip_norm, endikasyon_norm);

ALTER TABLE public.pubmed_kanitlari ENABLE ROW LEVEL SECURITY;

-- Kaydedilen PDF raporlarında ve hazır PDF eşleşmelerinde PubMed kaynak künyelerinin korunması için
ALTER TABLE public.pdf_stock
  ADD COLUMN IF NOT EXISTS pubmed_kanitlari jsonb NOT NULL DEFAULT '[]'::jsonb;

COMMIT;

-- Doğrulama
SELECT
  (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'pubmed_kanitlari') AS pubmed_tablosu,
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'pdf_stock' AND column_name = 'pubmed_kanitlari') AS pdf_stock_pubmed_kolonu;
