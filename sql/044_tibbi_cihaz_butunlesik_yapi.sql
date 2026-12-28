-- FAST-CPR Bütünleşik TEG & Tıbbi Cihaz Yapısı (Idempotent Şema ve Prompt Güncellemesi)
-- Mevcut Beşeri Tıbbi Ürünler ('temel' v18, 'hasta_sikayeti' v6) ve TEG ('teg_temel' v3, 'teg_ihtiyac' v2) yapılarına DOKUNMAZ.
-- Not: Uygulama katmanı yas_ve_kullanim->>'urun_sinifi' ve alt_kategori üzerinden geriye dönük tam uyumlu çalışır;
-- bu SQL çalıştırıldığında ek olarak birinci sınıf urun_sinifi kolonu ve cpr_prompts kayıtları da tanımlanır.

BEGIN;

ALTER TABLE public.teg_urunler
  ADD COLUMN IF NOT EXISTS urun_sinifi text NOT NULL DEFAULT 'teg'
  CHECK (urun_sinifi IN ('teg', 'tibbi_cihaz'));

UPDATE public.teg_urunler
SET urun_sinifi = 'tibbi_cihaz'
WHERE (yas_ve_kullanim->>'urun_sinifi') = 'tibbi_cihaz'
   OR alt_kategori ILIKE 'Tıbbi Cihaz%';

CREATE INDEX IF NOT EXISTS idx_teg_urunler_sinif_aktif
  ON public.teg_urunler (urun_sinifi, aktif, urun_adi);

ALTER TABLE public.cpr_prompts
  DROP CONSTRAINT IF EXISTS cpr_prompts_stil_check;

ALTER TABLE public.cpr_prompts
  ADD CONSTRAINT cpr_prompts_stil_check
  CHECK (stil IN (
    'temel',
    'claim',
    'activist',
    'reflector',
    'theorist',
    'pragmatist',
    'recommendation',
    'hasta_sikayeti',
    'proposition',
    'teg_ihtiyac',
    'teg_temel',
    'tc_ihtiyac',
    'tc_temel'
  ));

COMMIT;
