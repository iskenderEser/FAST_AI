-- Eski 2. seviye 910 atc_problems ve atc_claims kaydının silinmeden pasife alınması
-- ve 3 test ürününün (Zoramisin -> J01FA, Fluzon -> J02AC, Majezik -> M01AE) 4. seviye ATC ile tanımlanması

UPDATE public.atc_problems
SET aktif = false
WHERE char_length(btrim(atc_kodu)) = 3
  AND aktif = true;

UPDATE public.atc_claims
SET aktif = false
WHERE char_length(btrim(atc_kodu)) = 3
  AND aktif = true;

INSERT INTO public.atc_kodlari (kod, aciklama, seviye, ust_kod)
VALUES
  ('J01FA', 'Makrolidler', 4, 'J01'),
  ('J02AC', 'Triazol türevleri', 4, 'J02'),
  ('M01AE', 'Propiyonik asit türevleri', 4, 'M01')
ON CONFLICT (kod) DO UPDATE
SET
  aciklama = EXCLUDED.aciklama,
  seviye   = EXCLUDED.seviye,
  ust_kod  = EXCLUDED.ust_kod;

UPDATE public.urunler
SET
  atc_kodu_4 = 'J01FA',
  etken_madde = 'azitromisin',
  endikasyonlar = ARRAY[
    'Akut bakteriyel tonsillofarenjit',
    'Akut bakteriyel sinüzit',
    'Akut otitis media',
    'Kronik bronşitin akut bakteriyel alevlenmesi ve hafif-orta toplum kökenli pnömoni',
    'Komplike olmayan deri ve yumuşak doku enfeksiyonları'
  ]
WHERE id = 3;

UPDATE public.urunler
SET
  atc_kodu_4 = 'J02AC',
  etken_madde = 'flukonazol',
  endikasyonlar = ARRAY[
    'Akut veya tekrarlayan mukozal kandidiyazis',
    'Tinea pedis, tinea korporis ve tinea kruris (dermatomikozlar)',
    'Onikomikoz (tırnak mantarı)'
  ]
WHERE id = 4;

UPDATE public.urunler
SET
  atc_kodu_4 = 'M01AE',
  etken_madde = 'flurbiprofen',
  endikasyonlar = ARRAY[
    'Akut kas-iskelet sistemi ağrıları ve mekanik bel ağrısı',
    'Osteoartrit, romatoid artrit ve ankilozan spondilit belirti ve bulgularının tedavisi',
    'Yumuşak doku travmaları ve burkulmalar',
    'Primer dismenore'
  ]
WHERE id = 5;
