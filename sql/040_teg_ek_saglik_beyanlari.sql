-- FAST-CPR Takviye Edici Gıda (TEG) Eksik Resmi TİTCK Ek-1 Sağlık Beyanları ve BRD Tamamlaması (Idempotent)
-- Dayanak: Gıda ve Takviye Edici Gıdalarda Sağlık Beyanı Kullanımı Hakkında Yönetmelik (RG: 20.04.2023 / 32169) ve Kılavuz Ek-1
-- Oluşturulma Tarihi: 27 Aralık 2026

BEGIN;

-- 1. Etikette %BRD yazılmamış ürünlerde otomatik %15 kaynak kontrolü yapılabilmesi için eksik BRD değerlerini tamamla
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 1.1,  brd_birim = 'mg' WHERE bilesen_norm = 'vitamin b1' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 1.4,  brd_birim = 'mg' WHERE bilesen_norm = 'vitamin b2' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 16,   brd_birim = 'mg' WHERE bilesen_norm = 'vitamin b3' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 6,    brd_birim = 'mg' WHERE bilesen_norm = 'vitamin b5' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 1.4,  brd_birim = 'mg' WHERE bilesen_norm = 'vitamin b6' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 2.5,  brd_birim = 'µg' WHERE bilesen_norm = 'vitamin b12' AND brd_4_ustu IS NULL;
UPDATE public.teg_kisitli_maddeler SET brd_4_ustu = 75,   brd_birim = 'µg' WHERE bilesen_norm = 'vitamin k' AND brd_4_ustu IS NULL;

-- Mevcut EPA/DHA beyanlarına nicel eşik notunu netleştir (250 mg)
UPDATE public.teg_saglik_beyanlari
SET min_miktar_notu = 'min_mg:250'
WHERE bilesen_norm IN ('epa-dha', 'dha');

-- 2. Eksik TİTCK Ek-1 Resmi Sağlık Beyanlarını Ekle (Her beyan birleştirilmeden tekil resmi kalıbındadır)
INSERT INTO public.teg_saglik_beyanlari
  (bilesen_adi, bilesen_norm, ek_tipi, beyan_metni, kullanim_kosulu, min_brd_yuzde, min_miktar_notu, kaynak_referans)
VALUES
  -- Vitamin C (Kollajen oluşumu, demir emilimi, oksidatif stres — Kolajen+VitC ürünlerinin yasal dayanağı)
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini cildin normal fonksiyonu için gerekli olan normal kollajen oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini kıkırdağın normal fonksiyonu için gerekli olan normal kollajen oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini kemiklerin normal fonksiyonu için gerekli olan normal kollajen oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini hücrelerin oksidatif stresten korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin C', 'vitamin c', 'Ek-1', 'C vitamini demir emilimini arttırır.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- B1 (Tiamin), B2 (Riboflavin), B3 (Niasin), B5 (Pantotenik asit), B6 ek beyanlar
  ('Vitamin B1 (Tiamin)', 'vitamin b1', 'Ek-1', 'Tiamin normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B1 (Tiamin)', 'vitamin b1', 'Ek-1', 'Tiamin sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B1 (Tiamin)', 'vitamin b1', 'Ek-1', 'Tiamin kalbin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Vitamin B2 (Riboflavin)', 'vitamin b2', 'Ek-1', 'Riboflavin yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B2 (Riboflavin)', 'vitamin b2', 'Ek-1', 'Riboflavin normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B2 (Riboflavin)', 'vitamin b2', 'Ek-1', 'Riboflavin normal cildin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B2 (Riboflavin)', 'vitamin b2', 'Ek-1', 'Riboflavin normal görme yetisinin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Vitamin B3 (Niasin)', 'vitamin b3', 'Ek-1', 'Niasin yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B3 (Niasin)', 'vitamin b3', 'Ek-1', 'Niasin normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B3 (Niasin)', 'vitamin b3', 'Ek-1', 'Niasin normal cildin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Vitamin B5 (Pantotenik asit)', 'vitamin b5', 'Ek-1', 'Pantotenik asit yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B5 (Pantotenik asit)', 'vitamin b5', 'Ek-1', 'Pantotenik asit normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Vitamin B6', 'vitamin b6', 'Ek-1', 'B6 vitamini normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B6', 'vitamin b6', 'Ek-1', 'B6 vitamini sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Vitamin B6', 'vitamin b6', 'Ek-1', 'B6 vitamini bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Folik asit / Folat', 'folik asit', 'Ek-1', 'Folat bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Folik asit / Folat', 'folik asit', 'Ek-1', 'Folat normal kan oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Mevcut minerallerin eksik ana beyanları (Magnezyum, Çinko, Demir)
  ('Magnezyum', 'magnezyum', 'Ek-1', 'Magnezyum normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Magnezyum', 'magnezyum', 'Ek-1', 'Magnezyum sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Çinko', 'cinko', 'Ek-1', 'Çinko normal cildin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Çinko', 'cinko', 'Ek-1', 'Çinko normal tırnakların korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Çinko', 'cinko', 'Ek-1', 'Çinko normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Çinko', 'cinko', 'Ek-1', 'Çinko normal görme yetisinin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Demir', 'demir', 'Ek-1', 'Demir yorgunluk ve bitkinliğin azalmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Demir', 'demir', 'Ek-1', 'Demir normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Demir', 'demir', 'Ek-1', 'Demir bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Eksik Mineraller (İyot, Bakır, Manganez, Krom, Molibden, Potasyum, Fosfor)
  ('İyot', 'iyot', 'Ek-1', 'İyot tiroit hormonlarının normal üretimine ve normal tiroit fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('İyot', 'iyot', 'Ek-1', 'İyot normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('İyot', 'iyot', 'Ek-1', 'İyot sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Bakır', 'bakir', 'Ek-1', 'Bakır normal bağ dokuların korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Bakır', 'bakir', 'Ek-1', 'Bakır bağışıklık sisteminin normal fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Bakır', 'bakir', 'Ek-1', 'Bakır saçın normal pigmentasyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Manganez', 'manganez', 'Ek-1', 'Manganez normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Manganez', 'manganez', 'Ek-1', 'Manganez bağ dokunun normal oluşumuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Krom', 'krom', 'Ek-1', 'Krom normal makrobesin ögeleri metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Krom', 'krom', 'Ek-1', 'Krom normal kan glukoz düzeyinin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Molibden', 'molibden', 'Ek-1', 'Molibden normal sülfür amino asit metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Potasyum', 'potasyum', 'Ek-1', 'Potasyum normal kas fonksiyonuna katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Potasyum', 'potasyum', 'Ek-1', 'Potasyum sinir sisteminin normal işleyişine katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Potasyum', 'potasyum', 'Ek-1', 'Potasyum normal kan basıncının korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Fosfor', 'fosfor', 'Ek-1', 'Fosfor normal kemiklerin korunmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Fosfor', 'fosfor', 'Ek-1', 'Fosfor normal enerji oluşum metabolizmasına katkıda bulunur.', '11+ yaş en az %15 BRD.', 15, '', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  -- Vitamin-Mineral Dışı TİTCK Ek-1 Onaylı Bileşenler (Probiyotik, Kolin, Kreatin)
  ('Probiyotik mikroorganizma', 'probiyotik', 'Ek-1', 'Probiyotik mikroorganizmalar bağırsak mikrobiyotasının dengelenmesine katkıda bulunur.', 'Günlük porsiyonda en az 1,0x10^8 kob (CFU) canlı mikroorganizma.', NULL, 'min_cfu:100000000', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Kolin', 'kolin', 'Ek-1', 'Kolin normal karaciğer fonksiyonunun korunmasına katkıda bulunur.', 'Porsiyonda en az 82,5 mg kolin.', NULL, 'min_mg:82.5', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Kolin', 'kolin', 'Ek-1', 'Kolin normal lipid metabolizmasına katkıda bulunur.', 'Porsiyonda en az 82,5 mg kolin.', NULL, 'min_mg:82.5', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),
  ('Kolin', 'kolin', 'Ek-1', 'Kolin normal homosistein metabolizmasına katkıda bulunur.', 'Porsiyonda en az 82,5 mg kolin.', NULL, 'min_mg:82.5', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1'),

  ('Kreatin', 'kreatin', 'Ek-1', 'Kreatin kısa süreli, yüksek yoğunluklu egzersizlerin ardı ardına yapılmasında fiziksel performansı arttırır.', 'Yüksek yoğunluklu egzersiz yapan yetişkinlerde günde en az 3 g kreatin alımı ile.', NULL, 'min_mg:3000', 'TİTCK Sağlık Beyanı Kılavuzu Ek-1')
ON CONFLICT (bilesen_norm, ek_tipi, beyan_metni) DO UPDATE SET
  kullanim_kosulu = EXCLUDED.kullanim_kosulu,
  min_brd_yuzde = EXCLUDED.min_brd_yuzde,
  min_miktar_notu = EXCLUDED.min_miktar_notu;

COMMIT;

-- Doğrulama
SELECT
  COUNT(*) AS toplam_saglik_beyani,
  COUNT(DISTINCT bilesen_norm) AS kapsanan_bilesen_sayisi
FROM public.teg_saglik_beyanlari
WHERE aktif = true;
