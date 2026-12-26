-- FAST-CPR TİTCK Merkezi Katalog Form ve İndeks Tanımları (Idempotent)
-- Oluşturulma Tarihi: 26 Aralık 2026

BEGIN;

INSERT INTO public.farmasotik_formlar (kod, ad_tr, ad_en, grup, sira)
VALUES
  ('EFFTAB', 'Efervesan Tablet', 'Effervescent Tablet', 'Tabletler ve Kapsüller', 19),
  ('SACHET', 'Oral Saşe / Toz', 'Oral Powder / Sachet', 'Diğer Katı Formlar', 31),
  ('INJSOL', 'Enjeksiyonluk Çözelti', 'Solution for Injection', 'Sıvı Formlar', 65),
  ('INFSOL', 'İnfüzyonluk Çözelti', 'Solution for Infusion', 'Sıvı Formlar', 66),
  ('ORSPRY', 'Oral / Ağız Spreyi', 'Oromucosal / Throat Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 132)
ON CONFLICT (kod) DO UPDATE SET
  ad_tr = EXCLUDED.ad_tr,
  ad_en = EXCLUDED.ad_en,
  grup = EXCLUDED.grup,
  aktif = true;

CREATE INDEX IF NOT EXISTS idx_firmalar_aktif_ad
  ON public.firmalar (aktif, firma_adi);

CREATE INDEX IF NOT EXISTS idx_urunler_aktif_ad
  ON public.urunler (aktif, urun_adi);

COMMIT;
