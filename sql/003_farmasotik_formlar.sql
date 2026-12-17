-- FAST-CPR Farmasötik Formlar Tablosu ve HL7 v3-orderableDrugForm (4.0.0) Verisi
-- Kaynak: https://terminology.hl7.org/CodeSystem-v3-orderableDrugForm.json (151 aktif kod)
-- Oluşturulma Tarihi: 16 Aralık 2026

BEGIN;

CREATE TABLE IF NOT EXISTS public.farmasotik_formlar (
  kod text PRIMARY KEY,
  ad_tr text NOT NULL,
  ad_en text NOT NULL,
  grup text NOT NULL,
  sira integer NOT NULL,
  kaynak text NOT NULL DEFAULT 'HL7 v3-orderableDrugForm 4.0.0',
  aktif boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_farmasotik_formlar_aktif_sira
  ON public.farmasotik_formlar (aktif, sira);

ALTER TABLE public.farmasotik_formlar ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'farmasotik_formlar'
      AND policyname = 'service_role_all'
  ) THEN
    CREATE POLICY service_role_all
      ON public.farmasotik_formlar
      FOR ALL
      TO service_role
      USING (true)
      WITH CHECK (true);
  END IF;
END $$;

INSERT INTO public.farmasotik_formlar (kod, ad_tr, ad_en, grup, sira)
VALUES
  ('PILL', 'Hap / Pilül', 'Pill', 'Tabletler ve Kapsüller', 1),
  ('TAB', 'Tablet', 'Tablet', 'Tabletler ve Kapsüller', 2),
  ('ORTAB', 'Oral Tablet', 'Oral Tablet', 'Tabletler ve Kapsüller', 3),
  ('BUCTAB', 'Bukkal Tablet', 'Buccal Tablet', 'Tabletler ve Kapsüller', 4),
  ('SRBUCTAB', 'Sürekli Salımlı Bukkal Tablet', 'Sustained Release Buccal Tablet', 'Tabletler ve Kapsüller', 5),
  ('CAPLET', 'Kaplet', 'Caplet', 'Tabletler ve Kapsüller', 6),
  ('CHEWTAB', 'Çiğneme Tableti', 'Chewable Tablet', 'Tabletler ve Kapsüller', 7),
  ('CPTAB', 'Kaplı Partiküllü Tablet', 'Coated Particles Tablet', 'Tabletler ve Kapsüller', 8),
  ('DISINTAB', 'Ağızda Dağılan Tablet', 'Disintegrating Tablet', 'Tabletler ve Kapsüller', 9),
  ('DRTAB', 'Geciktirilmiş Salımlı Tablet', 'Delayed Release Tablet', 'Tabletler ve Kapsüller', 10),
  ('ECTAB', 'Enterik Kaplı Tablet', 'Enteric Coated Tablet', 'Tabletler ve Kapsüller', 11),
  ('ERTAB', 'Uzatılmış Salımlı Tablet', 'Extended Release Tablet', 'Tabletler ve Kapsüller', 12),
  ('ERTAB12', '12 Saatlik Uzatılmış Salımlı Tablet', '12 Hour Extended Release Tablet', 'Tabletler ve Kapsüller', 13),
  ('ERTAB24', '24 Saatlik Uzatılmış Salımlı Tablet', '24 Hour Extended Release Tablet', 'Tabletler ve Kapsüller', 14),
  ('ERECTAB', 'Uzatılmış Salımlı Enterik Kaplı Tablet', 'Extended Release Enteric Coated Tablet', 'Tabletler ve Kapsüller', 15),
  ('ORTROCHE', 'Pastil / Oral Troşe', 'Lozenge/Oral Troche', 'Tabletler ve Kapsüller', 16),
  ('SLTAB', 'Dilaltı (Sublingual) Tablet', 'Sublingual Tablet', 'Tabletler ve Kapsüller', 17),
  ('VAGTAB', 'Vajinal Tablet', 'Vaginal Tablet', 'Tabletler ve Kapsüller', 18),
  ('CAP', 'Kapsül', 'Capsule', 'Tabletler ve Kapsüller', 19),
  ('ORCAP', 'Oral Kapsül', 'Oral Capsule', 'Tabletler ve Kapsüller', 20),
  ('ENTCAP', 'Enterik Kaplı Kapsül', 'Enteric Coated Capsule', 'Tabletler ve Kapsüller', 21),
  ('ERCAP', 'Uzatılmış Salımlı Kapsül', 'Extended Release Capsule', 'Tabletler ve Kapsüller', 22),
  ('ERCAP12', '12 Saatlik Uzatılmış Salımlı Kapsül', '12 Hour Extended Release Capsule', 'Tabletler ve Kapsüller', 23),
  ('ERCAP24', '24 Saatlik Uzatılmış Salımlı Kapsül', '24 Hour Extended Release Capsule', 'Tabletler ve Kapsüller', 24),
  ('ERENTCAP', 'Uzatılmış Salımlı Enterik Kaplı Kapsül', 'Extended Release Enteric Coated Capsule', 'Tabletler ve Kapsüller', 25),
  ('POWD', 'Toz', 'Powder', 'Diğer Katı Formlar', 26),
  ('TOPPWD', 'Topikal Toz / Pudra', 'Topical Powder', 'Diğer Katı Formlar', 27),
  ('RECPWD', 'Rektal Toz', 'Rectal Powder', 'Diğer Katı Formlar', 28),
  ('VAGPWD', 'Vajinal Toz', 'Vaginal Powder', 'Diğer Katı Formlar', 29),
  ('GRAN', 'Granül', 'Granules', 'Diğer Katı Formlar', 30),
  ('BEAD', 'Boncuk / Mikroküre', 'Beads', 'Diğer Katı Formlar', 31),
  ('PELLET', 'Pelet', 'Pellet', 'Diğer Katı Formlar', 32),
  ('CRYS', 'Kristal', 'Crystals', 'Diğer Katı Formlar', 33),
  ('FLAKE', 'Pul (Flake)', 'Flakes', 'Diğer Katı Formlar', 34),
  ('WAFER', 'İnce Plaka (Wafer)', 'Wafer', 'Diğer Katı Formlar', 35),
  ('DISK', 'Disk', 'Disk', 'Diğer Katı Formlar', 36),
  ('CAKE', 'Liyofilize Kek / Kalıp', 'Cake', 'Diğer Katı Formlar', 37),
  ('CEMENT', 'Medikal Çimento', 'Cement', 'Diğer Katı Formlar', 38),
  ('GUM', 'Medikal Sakız', 'ChewingGum', 'Diğer Katı Formlar', 39),
  ('BAR', 'Bar / Kalıp', 'Bar', 'Diğer Katı Formlar', 40),
  ('CHEWBAR', 'Çiğnenebilir Bar', 'Chewable Bar', 'Diğer Katı Formlar', 41),
  ('BARSOAP', 'Kalıp Sabun', 'Bar Soap', 'Diğer Katı Formlar', 42),
  ('MEDBAR', 'İlaçlı Kalıp Sabun', 'Medicated Bar Soap', 'Diğer Katı Formlar', 43),
  ('PAD', 'Ped', 'Pad', 'Diğer Katı Formlar', 44),
  ('MEDPAD', 'İlaçlı Ped', 'Medicated Pad', 'Diğer Katı Formlar', 45),
  ('SWAB', 'İlaçlı Çubuk / Swab', 'Swab', 'Diğer Katı Formlar', 46),
  ('MEDSWAB', 'Medikal Swab', 'Medicated swab', 'Diğer Katı Formlar', 47),
  ('PATCH', 'Flaster / Bant', 'Patch', 'Diğer Katı Formlar', 48),
  ('TPATCH', 'Transdermal Flaster / Bant', 'Transdermal Patch', 'Diğer Katı Formlar', 49),
  ('TPATH16', '16 Saatlik Transdermal Bant', '16 Hour Transdermal Patch', 'Diğer Katı Formlar', 50),
  ('TPATH24', '24 Saatlik Transdermal Bant', '24 Hour Transdermal Patch', 'Diğer Katı Formlar', 51),
  ('TPATH72', '72 Saatlik Transdermal Bant', '72 Hour Transdermal Patch', 'Diğer Katı Formlar', 52),
  ('TPATHWK', 'Haftalık Transdermal Bant', 'Weekly Transdermal Patch', 'Diğer Katı Formlar', 53),
  ('TPATH2WK', 'İki Haftalık Transdermal Bant', 'Biweekly Transdermal Patch', 'Diğer Katı Formlar', 54),
  ('SUPP', 'Supozituvar / Fitil', 'Suppository', 'Diğer Katı Formlar', 55),
  ('RECSUPP', 'Rektal Supozituvar / Fitil', 'Rectal Suppository', 'Diğer Katı Formlar', 56),
  ('VAGSUPP', 'Vajinal Supozituvar / Ovül', 'Vaginal Suppository', 'Diğer Katı Formlar', 57),
  ('URETHSUPP', 'Üretral Supozituvar', 'Urethral suppository', 'Diğer Katı Formlar', 58),
  ('SOL', 'Çözelti / Solüsyon', 'Solution', 'Sıvı Formlar', 59),
  ('ORALSOL', 'Oral Çözelti', 'Oral Solution', 'Sıvı Formlar', 60),
  ('SYRUP', 'Şurup', 'Syrup', 'Sıvı Formlar', 61),
  ('ELIXIR', 'Eliksir', 'Elixir', 'Sıvı Formlar', 62),
  ('RINSE', 'Gargara / Ağız Çalkalama Çözeltisi', 'Mouthwash/Rinse', 'Sıvı Formlar', 63),
  ('IVSOL', 'İntravenöz (IV) Çözelti', 'Intravenous Solution', 'Sıvı Formlar', 64),
  ('IPSOL', 'İntraperitoneal Çözelti', 'Intraperitoneal Solution', 'Sıvı Formlar', 65),
  ('IRSOL', 'İrrigasyon / Yıkama Çözeltisi', 'Irrigation Solution', 'Sıvı Formlar', 66),
  ('OPIRSOL', 'Göz Yıkama Çözeltisi', 'Ophthalmic Irrigation Solution', 'Sıvı Formlar', 67),
  ('DOUCHE', 'Duş / Lavaj Çözeltisi', 'Douche', 'Sıvı Formlar', 68),
  ('ENEMA', 'Rektal Lavman / Enema', 'Enema', 'Sıvı Formlar', 69),
  ('RECSOL', 'Rektal Çözelti', 'Rectal Solution', 'Sıvı Formlar', 70),
  ('TOPSOL', 'Topikal Çözelti', 'Topical Solution', 'Sıvı Formlar', 71),
  ('MUCTOPSOL', 'Mukoza Topikal Çözeltisi', 'Mucous Membrane Topical Solution', 'Sıvı Formlar', 72),
  ('LIN', 'Liniment (Sürme Sıvı)', 'Liniment', 'Sıvı Formlar', 73),
  ('TINC', 'Tentür', 'Tincture', 'Sıvı Formlar', 74),
  ('DROP', 'Damla', 'Drops', 'Sıvı Formlar', 75),
  ('ORDROP', 'Oral Damla', 'Oral Drops', 'Sıvı Formlar', 76),
  ('NDROP', 'Burun Damlası', 'Nasal Drops', 'Sıvı Formlar', 77),
  ('OPDROP', 'Göz Damlası', 'Ophthalmic Drops', 'Sıvı Formlar', 78),
  ('OTDROP', 'Kulak Damlası', 'Otic Drops', 'Sıvı Formlar', 79),
  ('OIL', 'Yağ', 'Oil', 'Sıvı Formlar', 80),
  ('TOPOIL', 'Topikal Yağ', 'Topical Oil', 'Sıvı Formlar', 81),
  ('LIQCLN', 'Sıvı Temizleyici', 'Liquid Cleanser', 'Sıvı Formlar', 82),
  ('LIQSOAP', 'İlaçlı Sıvı Sabun', 'Medicated Liquid Soap', 'Sıvı Formlar', 83),
  ('SHMP', 'Medikal Şampuan', 'Shampoo', 'Sıvı Formlar', 84),
  ('SUSP', 'Süspansiyon', 'Suspension', 'Süspansiyonlar, Jeller ve Patlar', 85),
  ('ORSUSP', 'Oral Süspansiyon', 'Oral Suspension', 'Süspansiyonlar, Jeller ve Patlar', 86),
  ('ERSUSP', 'Uzatılmış Salımlı Oral Süspansiyon', 'Extended-Release Suspension', 'Süspansiyonlar, Jeller ve Patlar', 87),
  ('ERSUSP12', '12 Saatlik Uzatılmış Salımlı Süspansiyon', '12 Hour Extended-Release Suspension', 'Süspansiyonlar, Jeller ve Patlar', 88),
  ('ERSUSP24', '24 Saatlik Uzatılmış Salımlı Süspansiyon', '24 Hour Extended Release Suspension', 'Süspansiyonlar, Jeller ve Patlar', 89),
  ('ITSUSP', 'İntratekal Süspansiyon', 'Intrathecal Suspension', 'Süspansiyonlar, Jeller ve Patlar', 90),
  ('OPSUSP', 'Göz Süspansiyonu', 'Ophthalmic Suspension', 'Süspansiyonlar, Jeller ve Patlar', 91),
  ('OTSUSP', 'Kulak Süspansiyonu', 'Otic Suspension', 'Süspansiyonlar, Jeller ve Patlar', 92),
  ('RECSUSP', 'Rektal Süspansiyon', 'Rectal Suspension', 'Süspansiyonlar, Jeller ve Patlar', 93),
  ('GEL', 'Jel', 'Gel', 'Süspansiyonlar, Jeller ve Patlar', 94),
  ('GELAPL', 'Aplikatörlü Jel', 'Gel with Applicator', 'Süspansiyonlar, Jeller ve Patlar', 95),
  ('TOPGEL', 'Topikal Jel', 'Topical Gel', 'Süspansiyonlar, Jeller ve Patlar', 96),
  ('NASGEL', 'Nazal Jel', 'Nasal Gel', 'Süspansiyonlar, Jeller ve Patlar', 97),
  ('OPGEL', 'Göz Jeli', 'Ophthalmic Gel', 'Süspansiyonlar, Jeller ve Patlar', 98),
  ('OTGEL', 'Kulak Jeli', 'Otic Gel', 'Süspansiyonlar, Jeller ve Patlar', 99),
  ('URETHGEL', 'Üretral Jel', 'Urethral Gel', 'Süspansiyonlar, Jeller ve Patlar', 100),
  ('VAGGEL', 'Vajinal Jel', 'Vaginal Gel', 'Süspansiyonlar, Jeller ve Patlar', 101),
  ('VGELAPL', 'Aplikatörlü Vajinal Jel', 'Vaginal Gel with Applicator', 'Süspansiyonlar, Jeller ve Patlar', 102),
  ('PASTE', 'Pat / Pasta', 'Paste', 'Süspansiyonlar, Jeller ve Patlar', 103),
  ('TPASTE', 'Medikal Diş Macunu', 'Toothpaste', 'Süspansiyonlar, Jeller ve Patlar', 104),
  ('PUD', 'Puding Kıvamlı Form', 'Pudding', 'Süspansiyonlar, Jeller ve Patlar', 105),
  ('CRM', 'Krem', 'Cream', 'Emülsiyonlar', 106),
  ('TOPCRM', 'Topikal Krem', 'Topical Cream', 'Emülsiyonlar', 107),
  ('ORCRM', 'Oral Krem', 'Oral Cream', 'Emülsiyonlar', 108),
  ('NASCRM', 'Nazal Krem', 'Nasal Cream', 'Emülsiyonlar', 109),
  ('OPCRM', 'Göz Kremi', 'Ophthalmic Cream', 'Emülsiyonlar', 110),
  ('OTCRM', 'Kulak Kremi', 'Otic Cream', 'Emülsiyonlar', 111),
  ('RECCRM', 'Rektal Krem', 'Rectal Cream', 'Emülsiyonlar', 112),
  ('VAGCRM', 'Vajinal Krem', 'Vaginal Cream', 'Emülsiyonlar', 113),
  ('VAGCRMAPL', 'Aplikatörlü Vajinal Krem', 'Vaginal Cream with Applicator', 'Emülsiyonlar', 114),
  ('OINT', 'Merhem / Pomad', 'Ointment', 'Emülsiyonlar', 115),
  ('OINTAPL', 'Aplikatörlü Merhem', 'Ointment with Applicator', 'Emülsiyonlar', 116),
  ('TOPOINT', 'Topikal Merhem', 'Topical Ointment', 'Emülsiyonlar', 117),
  ('NASOINT', 'Nazal Merhem', 'Nasal Ointment', 'Emülsiyonlar', 118),
  ('OPOINT', 'Göz Merhemi', 'Ophthalmic Ointment', 'Emülsiyonlar', 119),
  ('OTOINT', 'Kulak Merhemi', 'Otic Ointment', 'Emülsiyonlar', 120),
  ('RECOINT', 'Rektal Merhem', 'Rectal Ointment', 'Emülsiyonlar', 121),
  ('VAGOINT', 'Vajinal Merhem', 'Vaginal Ointment', 'Emülsiyonlar', 122),
  ('VAGOINTAPL', 'Aplikatörlü Vajinal Merhem', 'Vaginal Ointment with Applicator', 'Emülsiyonlar', 123),
  ('LTN', 'Losyon', 'Lotion', 'Emülsiyonlar', 124),
  ('TOPLTN', 'Topikal Losyon', 'Topical Lotion', 'Emülsiyonlar', 125),
  ('GASINHL', 'İnhalasyon Gazı', 'Gas for Inhalation', 'Gaz, İnhalasyon, Köpük ve Spreyler', 126),
  ('AER', 'Aerosol', 'Aerosol', 'Gaz, İnhalasyon, Köpük ve Spreyler', 127),
  ('BAINHL', 'Nefesle Tetiklenen İnhaler', 'Breath Activated Inhaler', 'Gaz, İnhalasyon, Köpük ve Spreyler', 128),
  ('INHLSOL', 'İnhalasyon / Nebülizasyon Çözeltisi', 'Inhalant Solution', 'Gaz, İnhalasyon, Köpük ve Spreyler', 129),
  ('MDINHL', 'Ölçülü Doz İnhaler (MDI)', 'Metered Dose Inhaler', 'Gaz, İnhalasyon, Köpük ve Spreyler', 130),
  ('NASSPRY', 'Nazal (Burun) Spreyi', 'Nasal Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 131),
  ('DERMSPRY', 'Dermal / Topikal Sprey', 'Dermal Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 132),
  ('RECSPRY', 'Rektal Sprey', 'Rectal Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 133),
  ('VAGSPRY', 'Vajinal Sprey', 'Vaginal Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 134),
  ('FOAM', 'Köpük', 'Foam', 'Gaz, İnhalasyon, Köpük ve Spreyler', 135),
  ('FOAMAPL', 'Aplikatörlü Köpük', 'Foam with Applicator', 'Gaz, İnhalasyon, Köpük ve Spreyler', 136),
  ('RECFORM', 'Rektal Köpük', 'Rectal foam', 'Gaz, İnhalasyon, Köpük ve Spreyler', 137),
  ('VAGFOAM', 'Vajinal Köpük', 'Vaginal foam', 'Gaz, İnhalasyon, Köpük ve Spreyler', 138),
  ('VAGFOAMAPL', 'Aplikatörlü Vajinal Köpük', 'Vaginal foam with applicator', 'Gaz, İnhalasyon, Köpük ve Spreyler', 139),
  ('INHL', 'İnhalant', 'Inhalant', 'Gaz, İnhalasyon, Köpük ve Spreyler', 140),
  ('BAINHLPWD', 'Nefesle Tetiklenen Kuru Toz İnhaler', 'Breath Activated Powder Inhaler', 'Gaz, İnhalasyon, Köpük ve Spreyler', 141),
  ('INHLPWD', 'İnhalasyon Tozu', 'Inhalant Powder', 'Gaz, İnhalasyon, Köpük ve Spreyler', 142),
  ('MDINHLPWD', 'Ölçülü Doz Kuru Toz İnhaler (DPI)', 'Metered Dose Powder Inhaler', 'Gaz, İnhalasyon, Köpük ve Spreyler', 143),
  ('NASINHL', 'Nazal İnhalant', 'Nasal Inhalant', 'Gaz, İnhalasyon, Köpük ve Spreyler', 144),
  ('ORINHL', 'Oral İnhalant', 'Oral Inhalant', 'Gaz, İnhalasyon, Köpük ve Spreyler', 145),
  ('PWDSPRY', 'Toz Sprey', 'Powder Spray', 'Gaz, İnhalasyon, Köpük ve Spreyler', 146),
  ('SPRYADAPT', 'Adaptörlü Sprey', 'Spray with Adaptor', 'Gaz, İnhalasyon, Köpük ve Spreyler', 147),
  ('APPFUL', 'Aplikatör Dolusu', 'Applicatorful', 'Uygulama Birimi Formları', 148),
  ('PUFF', 'Puf / Püskürtme', 'Puff', 'Uygulama Birimi Formları', 149),
  ('SCOOP', 'Ölçek / Kaşık', 'Scoops', 'Uygulama Birimi Formları', 150),
  ('SPRY', 'Sprey', 'Sprays', 'Uygulama Birimi Formları', 151)
ON CONFLICT (kod) DO UPDATE SET
  ad_tr = EXCLUDED.ad_tr,
  ad_en = EXCLUDED.ad_en,
  grup = EXCLUDED.grup,
  sira = EXCLUDED.sira,
  kaynak = 'HL7 v3-orderableDrugForm 4.0.0',
  aktif = true;

COMMIT;

-- Doğrulama çıktısı
SELECT
  COALESCE(grup, 'TOPLAM') AS grup,
  COUNT(*) AS kayit_sayisi
FROM public.farmasotik_formlar
WHERE aktif = true
GROUP BY ROLLUP (grup)
ORDER BY CASE WHEN grup IS NULL THEN 1 ELSE 0 END, MIN(sira);
