-- Ürün bilgisinin okunduğu KÜB'ün titck.gov.tr adresi. Boşsa özellikler elle girilmiştir.
ALTER TABLE public.urunler
  ADD COLUMN IF NOT EXISTS kub_adresi text NOT NULL DEFAULT '';
