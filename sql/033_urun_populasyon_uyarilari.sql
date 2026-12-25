-- Ürün bazlı KÜB popülasyon kısıtları / kontrendikasyon uyarıları
-- KÜB Bölüm 4.2, 4.3 ve 4.6'dan okunan kısıtlı/önerilmeyen gruplar burada saklanır.
-- Örn: { "cocuk": "18 yaş altında kullanılması önerilmemektedir.", "gebelik": "3. trimesterde kontrendikedir." }

BEGIN;

ALTER TABLE public.urunler
  ADD COLUMN IF NOT EXISTS populasyon_uyarilari jsonb NOT NULL DEFAULT '{}'::jsonb;

COMMIT;

-- Doğrulama
SELECT COUNT(*) AS urunler_populasyon_uyarilari_kolonu
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'urunler'
  AND column_name = 'populasyon_uyarilari';
