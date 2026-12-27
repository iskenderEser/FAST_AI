-- FAST-CPR Takviye Edici Gıda (TEG) Resmi Mevzuat Referans Verileri (Idempotent)
-- Not: Yalnızca doğrulanmış resmi Türk mevzuatı başlık/limit ve standart tekil sağlık beyanları içerir.
-- Güncel TİTCK Ek-1/Ek-2 ve Tarım Bakanlığı Kısıtlı Maddeler PDF güncellemeleri bu tablolara doğrudan eklenebilir.
-- Oluşturulma Tarihi: 27 Aralık 2026

BEGIN;

-- 1. Vitamin, Mineral Günlük Maksimum Alım Limitleri ve Kısıtlı Maddeler
-- Kaynak: TGK Takviye Edici Gıdalar Tebliği (2013/49 ve 2015/44 Ek-3), TGK Gıda Etiketleme Yön. (BRD) ve GKGM Kısıtlı Maddeler Listesi
INSERT INTO public.teg_kisitli_maddeler
  (bilesen_adi, bilesen_norm, grup, brd_4_ustu, brd_birim, max_4_10_yas, max_11_ustu, limit_birim, yas_alt_siniri, durum, uyari_metni, kaynak_referans)
VALUES
  -- Vitaminler (limit belirlenmemişse max_4_10_yas / max_11_ustu NULL)
  ('Vitamin A (RE)', 'vitamin a', 'vitamin', 800, 'µg', 500, 1000, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Beta-karoten', 'beta-karoten', 'vitamin', NULL, '', 3.5, 7, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin D', 'vitamin d', 'vitamin', 5, 'µg', 12.5, 25, 'µg', 4, 'izinli', '1000 IU = 25 µg (11+ yaş günlük üst limit).', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin E (α-TE)', 'vitamin e', 'vitamin', 12, 'mg', 135, 270, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B1 (Tiamin)', 'vitamin b1', 'vitamin', NULL, '', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B2 (Riboflavin)', 'vitamin b2', 'vitamin', NULL, '', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B3 (Niasin)', 'vitamin b3', 'vitamin', NULL, '', 250, 500, 'mg NE', 4, 'kosullu', 'Nikotinik asit formu için ek kısıtlamalar ve değerlendirme koşulları geçerlidir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B5 (Pantotenik asit)', 'vitamin b5', 'vitamin', NULL, '', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B6 (Piridoksin)', 'vitamin b6', 'vitamin', NULL, '', 5, 10, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin B12 (Kobalamin)', 'vitamin b12', 'vitamin', NULL, '', NULL, NULL, 'µg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin C', 'vitamin c', 'vitamin', 80, 'mg', 500, 1000, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Vitamin K', 'vitamin k', 'vitamin', NULL, '', NULL, NULL, 'µg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Folik asit / Folat', 'folik asit', 'vitamin', 200, 'µg', 300, 600, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Biotin', 'biotin', 'vitamin', 50, 'µg', NULL, NULL, 'µg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),

  -- Mineraller
  ('Manganez', 'manganez', 'mineral', 2, 'mg', 1, 2, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Selenyum', 'selenyum', 'mineral', 55, 'µg', 100, 200, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Molibden', 'molibden', 'mineral', 50, 'µg', 175, 350, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Magnezyum', 'magnezyum', 'mineral', 375, 'mg', 125, 250, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('İyot', 'iyot', 'mineral', 150, 'µg', 75, 150, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Çinko', 'cinko', 'mineral', 10, 'mg', 7.5, 15, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Bakır', 'bakir', 'mineral', 1, 'mg', 1000, 2000, 'µg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Kalsiyum', 'kalsiyum', 'mineral', 800, 'mg', 750, 1500, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Krom', 'krom', 'mineral', 40, 'µg', NULL, NULL, 'µg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Demir', 'demir', 'mineral', 14, 'mg', 8.5, 17, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Fosfor', 'fosfor', 'mineral', 700, 'mg', 350, 700, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Potasyum', 'potasyum', 'mineral', 2000, 'mg', 750, 1500, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Flor', 'flor', 'mineral', NULL, '', 1.75, 3.5, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Sodyum', 'sodyum', 'mineral', NULL, '', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Klorür', 'klorur', 'mineral', 800, 'mg', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Bor', 'bor', 'mineral', NULL, '', 4, 8, 'mg', 4, 'izinli', '', 'TGK 2013/49 Ek-3 (2015/44)'),
  ('Silikon', 'silikon', 'mineral', NULL, '', NULL, NULL, 'mg', 4, 'izinli', 'Tebliğde günlük maksimum üst limit belirlenmemiştir.', 'TGK 2013/49 Ek-3 (2015/44)'),

  -- Kısıtlı maddeler ve özel statü uyarıları (GKGM Kısıtlı Maddeler Listesi)
  ('Glukozamin', 'glukozamin', 'diger_kisitli', NULL, '', NULL, NULL, 'mg', 18, 'kosullu', '18 yaş altı bireylerde kullanılmaz. Bu takviye edici gıdanın 3 aydan fazla kullanılması durumunda doktora danışılmalıdır.', 'Tarım ve Orman Bakanlığı GKGM Kısıtlı Maddeler Listesi'),
  ('Kondroitin sülfat', 'kondroitin sulfat', 'diger_kisitli', NULL, '', NULL, NULL, 'mg', 18, 'kosullu', '18 yaş altı bireylerde kullanılmaz. Bu takviye edici gıdanın 3 aydan fazla kullanılması durumunda doktora danışılmalıdır.', 'Tarım ve Orman Bakanlığı GKGM Kısıtlı Maddeler Listesi'),
  ('Metilsülfonilmetan (MSM)', 'msm', 'diger_kisitli', NULL, '', NULL, NULL, 'mg', 18, 'kosullu', '18 yaş altı bireylerde kullanılmaz. Bu takviye edici gıdanın 3 aydan fazla kullanılması durumunda doktora danışılmalıdır.', 'Tarım ve Orman Bakanlığı GKGM Kısıtlı Maddeler Listesi'),
  ('Melatonin', 'melatonin', 'diger_kisitli', NULL, '', NULL, NULL, 'mg', 18, 'teg_kapsam_disi', 'Melatonin Tarım ve Orman Bakanlığı TEG kısıtlı maddeler listesinden çıkarılmıştır; Türkiye''de beşeri tıbbi ürün kapsamında değerlendirilmektedir.', 'Tarım ve Orman Bakanlığı GKGM / TİTCK mevzuat güncellemesi')
ON CONFLICT (bilesen_norm) DO UPDATE SET
  brd_4_ustu = EXCLUDED.brd_4_ustu,
  brd_birim = EXCLUDED.brd_birim,
  max_4_10_yas = EXCLUDED.max_4_10_yas,
  max_11_ustu = EXCLUDED.max_11_ustu,
  limit_birim = EXCLUDED.limit_birim,
  yas_alt_siniri = EXCLUDED.yas_alt_siniri,
  durum = EXCLUDED.durum,
  uyari_metni = EXCLUDED.uyari_metni,
  kaynak_referans = EXCLUDED.kaynak_referans;

-- 2. Çekirdek TİTCK Resmi Sağlık Beyanları (Her beyan mevzuat gereği birleştirilmeden ayrı satırdadır)
-- Kaynak: Gıda ve Takviye Edici Gıdalarda Sağlık Beyanı Kullanımı Hakkında Yönetmelik (RG: 20.04.2023 / 32169) ve Kılavuz Ek-1 / Ek-2
INSERT INTO public.teg_saglik_beyanlari
  (bilesen_adi, bilesen_norm, ek_tipi, beyan_metni, kullanim_kosulu, min_brd_yuzde, min_miktar_notu, kaynak_referans)
VALUES
  -- Vitamin D
  ('Vitamin D', 'vitamin d', 'Ek-1', 'D vitamini normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD (4-10 yaş en az %7,5 BRD).', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin D', 'vitamin d', 'Ek-1', 'D vitamini normal kas fonksiyonunun korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD (4-10 yaş en az %7,5 BRD).', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin D', 'vitamin d', 'Ek-1', 'D vitamini normal dişlerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD (4-10 yaş en az %7,5 BRD).', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin D', 'vitamin d', 'Ek-1', 'D vitamini bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD (4-10 yaş en az %7,5 BRD).', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Vitamin C
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD (4-10 yaş en az %7,5 BRD).', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Vitamin B12
  ('Vitamin B12', 'vitamin b12', 'Ek-1', 'B12 vitamini normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B12', 'vitamin b12', 'Ek-1', 'B12 vitamini yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B12', 'vitamin b12', 'Ek-1', 'B12 vitamini kırmızı kan hücresi oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B12', 'vitamin b12', 'Ek-1', 'B12 vitamini bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B12', 'vitamin b12', 'Ek-1', 'B12 vitamini sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Vitamin B6 & Magnezyum
  ('Vitamin B6', 'vitamin b6', 'Ek-1', 'B6 vitamini yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Magnezyum', 'magnezyum', 'Ek-1', 'Magnezyum yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Magnezyum', 'magnezyum', 'Ek-1', 'Magnezyum normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Magnezyum', 'magnezyum', 'Ek-1', 'Magnezyum normal kas fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Biotin
  ('Biotin', 'biotin', 'Ek-1', 'Biotin normal saçın korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Biotin', 'biotin', 'Ek-1', 'Biotin normal cildin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Vitamin A, E, K
  ('Vitamin A', 'vitamin a', 'Ek-1', 'A vitamini normal görme yetisinin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin A', 'vitamin a', 'Ek-1', 'A vitamini normal cildin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin E', 'vitamin e', 'Ek-1', 'E vitamini hücrelerin oksidatif strese karşı korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin K', 'vitamin k', 'Ek-1', 'K vitamini normal kan pıhtılaşmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin K', 'vitamin k', 'Ek-1', 'K vitamini normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Folat / Folik asit
  ('Folik asit / Folat', 'folik asit', 'Ek-1', 'Folat yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Folik asit / Folat', 'folik asit', 'Ek-2', 'Folat takviyesi anne adayının folat düzeyini artırır. Düşük folat düzeyi, fetüsün gelişiminde nöral tüp defektleri için bir risk faktörüdür.', 'Doğurganlık çağındaki kadınlara yöneliktir; güncel kılavuz Ek-2 günlük alım koşulu kontrol edilmelidir.', NULL, 'Güncel kılavuz Ek-2 koşulu uygulanır', 'TİTCK Sağlık Beyanı Kılavuzu Ek-2'),

  -- Çinko, Selenyum, Kalsiyum, Demir
  ('Çinko', 'cinko', 'Ek-1', 'Çinko bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Çinko', 'cinko', 'Ek-1', 'Çinko normal saçın korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Selenyum', 'selenyum', 'Ek-1', 'Selenyum normal tiroit fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Selenyum', 'selenyum', 'Ek-1', 'Selenyum normal saçın korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Selenyum', 'selenyum', 'Ek-1', 'Selenyum normal tırnakların korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Selenyum', 'selenyum', 'Ek-1', 'Selenyum bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Selenyum', 'selenyum', 'Ek-1', 'Selenyum hücrelerin oksidatif strese karşı korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Kalsiyum', 'kalsiyum', 'Ek-1', 'Kalsiyum normal kemiklerin korunması için gereklidir.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Kalsiyum', 'kalsiyum', 'Ek-1', 'Kalsiyum normal dişlerin korunması için gereklidir.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Demir', 'demir', 'Ek-1', 'Demir kırmızı kan hücrelerinin ve hemoglobinin normal oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Omega-3 (EPA & DHA) — kılavuz gereği birleştirilmeden ayrı ayrı!
  ('EPA ve DHA', 'epa-dha', 'Ek-1', 'EPA ve DHA kalbin normal fonksiyonuna katkıda bulunur.', 'Güncel TİTCK kılavuzundaki günlük EPA+DHA minimum alım koşulu uygulanır.', NULL, 'Güncel kılavuz Ek-1 koşulu (250 mg EPA+DHA/gün kontrol edilmeli)', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('DHA', 'dha', 'Ek-1', 'DHA normal beyin fonksiyonlarının korunmasına katkıda bulunur.', 'Güncel TİTCK kılavuzundaki günlük DHA minimum alım koşulu uygulanır.', NULL, 'Güncel kılavuz Ek-1 koşulu (250 mg DHA/gün kontrol edilmeli)', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('DHA', 'dha', 'Ek-1', 'DHA normal görme yetisinin korunmasına katkıda bulunur.', 'Güncel TİTCK kılavuzundaki günlük DHA minimum alım koşulu uygulanır.', NULL, 'Güncel kılavuz Ek-1 koşulu (250 mg DHA/gün kontrol edilmeli)', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1')
ON CONFLICT (bilesen_norm, ek_tipi, beyan_metni) DO NOTHING;

COMMIT;

-- Doğrulama
SELECT
  (SELECT COUNT(*) FROM public.teg_kisitli_maddeler) AS kisitli_madde_sayisi,
  (SELECT COUNT(*) FROM public.teg_saglik_beyanlari) AS saglik_beyani_sayisi;
