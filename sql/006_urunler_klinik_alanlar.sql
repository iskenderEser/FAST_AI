-- FAST-CPR Adım 1: Ürün Kartının Klinik Kimliğini Tamamlama (etken_madde ve endikasyonlar)
-- Not: Supabase SQL Editor uyumluluğu için DO bloğu içermez; tekrar çalıştırılabilir (idempotent).
-- Oluşturulma Tarihi: 20 Aralık 2026

-- 1. public.urunler tablosuna etken_madde ve endikasyonlar kolonlarını ekle
ALTER TABLE public.urunler
  ADD COLUMN IF NOT EXISTS etken_madde text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS endikasyonlar text[] NOT NULL DEFAULT '{}';

-- 2. Mevcut aktif ürünler için (henüz doldurulmadıysa) KÜB uyumlu başlangıç klinik verilerini doldur
UPDATE public.urunler
SET
  etken_madde = 'azitromisin',
  endikasyonlar = ARRAY[
    'Akut bakteriyel tonsillofarenjit',
    'Akut bakteriyel sinüzit',
    'Akut otitis media',
    'Kronik bronşitin akut bakteriyel alevlenmesi ve hafif-orta şiddette toplum kökenli pnömoni',
    'Komplike olmayan deri ve yumuşak doku enfeksiyonları'
  ]
WHERE lower(btrim(urun_adi)) = 'zoramisin'
  AND btrim(etken_madde) = '';

UPDATE public.urunler
SET
  etken_madde = 'flukonazol',
  endikasyonlar = ARRAY[
    'Akut veya tekrarlayan vajinal kandidiyazis ve kandida balaniti',
    'Orofaringeal ve özofageal mukozal kandidiyazis',
    'Tinea pedis, tinea korporis ve tinea kruris (dermatomikozlar)',
    'Onikomikoz (tinea unguium — tırnak mantarı enfeksiyonu)'
  ]
WHERE lower(btrim(urun_adi)) = 'fluzon'
  AND btrim(etken_madde) = '';

UPDATE public.urunler
SET
  etken_madde = 'flurbiprofen',
  endikasyonlar = ARRAY[
    'Akut kas-iskelet sistemi ağrıları ve lomber disk patolojisine bağlı aksiyel bel ağrısı',
    'Osteoartrit, romatoid artrit ve ankilozan spondilit belirti ve bulgularının tedavisi',
    'Bursit, tendinit ve yumuşak doku travmaları',
    'Primer dismenore'
  ]
WHERE lower(btrim(urun_adi)) = 'majezik'
  AND btrim(etken_madde) = '';

-- 3. Doğrulama çıktısı
SELECT
  id,
  urun_adi,
  atc_kodu,
  etken_madde,
  array_length(endikasyonlar, 1) AS endikasyon_sayisi,
  endikasyonlar
FROM public.urunler
ORDER BY id;
