-- FAST-CPR Takviye Edici Gıda (TEG) Veritabanı Şeması (Idempotent)
-- Mevcut Beşeri Tıbbi Ürünler tablolarına (urunler, urun_endikasyonlar, atc_*) ve v18 akışına DOKUNMAZ.
-- Oluşturulma Tarihi: 27 Aralık 2026

BEGIN;

-- 1. public.firmalar üzerinde çift portföy bayrakları (geriye dönük uyumlu)
-- Mevcut aktif alanı genel firma aktifliğini temsil etmeye devam eder; login ve TİTCK akışları etkilenmez.
ALTER TABLE public.firmalar
  ADD COLUMN IF NOT EXISTS beseri_aktif boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS teg_aktif boolean NOT NULL DEFAULT false;

-- 2. Merkezi Takviye Edici Gıda (TEG) Kataloğu (4.653 temiz SKU)
CREATE TABLE IF NOT EXISTS public.teg_urunler (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  barkod            text NOT NULL,
  urun_adi          text NOT NULL,
  marka             text NOT NULL DEFAULT '',
  ana_firma         text NOT NULL DEFAULT '',
  firma_id          uuid REFERENCES public.firmalar(id) ON DELETE SET NULL,
  alt_kategori      text NOT NULL DEFAULT '',
  kategori_kaynagi  text NOT NULL DEFAULT '',
  firma_kaynagi     text NOT NULL DEFAULT '',
  veri_kaynagi      text NOT NULL DEFAULT '',
  barkod_uyarisi    text NOT NULL DEFAULT '',
  mevzuat_uyarisi   text NOT NULL DEFAULT '',
  farmasotik_form   text NOT NULL DEFAULT '',
  icerik_adresi     text NOT NULL DEFAULT '',
  bilesenler        jsonb NOT NULL DEFAULT '[]'::jsonb,
  ozellikler        jsonb NOT NULL DEFAULT '[]'::jsonb,
  yas_ve_kullanim   jsonb NOT NULL DEFAULT '{}'::jsonb,
  aktif             boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teg_urunler_barkod_key UNIQUE (barkod)
);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_aktif_ad
  ON public.teg_urunler (aktif, urun_adi);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_firma_id_aktif
  ON public.teg_urunler (firma_id, aktif, urun_adi);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_ana_firma
  ON public.teg_urunler (ana_firma);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_alt_kategori
  ON public.teg_urunler (alt_kategori);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_marka
  ON public.teg_urunler (marka);

ALTER TABLE public.teg_urunler ENABLE ROW LEVEL SECURITY;

-- 3. TİTCK Resmi Sağlık Beyanları Referans Tablosu (Ek-1 ve Ek-2)
-- Dayanak: Gıda ve Takviye Edici Gıdalarda Sağlık Beyanı Kullanımı Hakkında Yönetmelik (RG: 20.04.2023 / 32169)
CREATE TABLE IF NOT EXISTS public.teg_saglik_beyanlari (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bilesen_adi      text NOT NULL,
  bilesen_norm     text NOT NULL,
  ek_tipi          text NOT NULL CHECK (ek_tipi IN ('Ek-1', 'Ek-2')),
  beyan_metni      text NOT NULL,
  kullanim_kosulu  text NOT NULL DEFAULT '',
  min_brd_yuzde    numeric(6,2),
  min_miktar_notu  text NOT NULL DEFAULT '',
  kaynak_referans  text NOT NULL DEFAULT '',
  aktif            boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teg_saglik_beyanlari_tekil_key UNIQUE (bilesen_norm, ek_tipi, beyan_metni)
);

CREATE INDEX IF NOT EXISTS idx_teg_saglik_beyanlari_bilesen
  ON public.teg_saglik_beyanlari (bilesen_norm, ek_tipi, aktif);

ALTER TABLE public.teg_saglik_beyanlari ENABLE ROW LEVEL SECURITY;

-- 4. Tarım ve Orman Bakanlığı Günlük Üst Limitler ve Kısıtlı Maddeler Tablosu
-- Dayanak: TGK Takviye Edici Gıdalar Tebliği (2013/49 & 2015/44) Ek-3 + Kısıtlı Maddeler Listesi + TGK Etiketleme Yön. (BRD)
CREATE TABLE IF NOT EXISTS public.teg_kisitli_maddeler (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bilesen_adi      text NOT NULL,
  bilesen_norm     text NOT NULL,
  grup             text NOT NULL CHECK (grup IN ('vitamin', 'mineral', 'diger_kisitli')),
  brd_4_ustu       numeric(12,3),
  brd_birim        text NOT NULL DEFAULT '',
  max_4_10_yas     numeric(12,3),
  max_11_ustu      numeric(12,3),
  limit_birim      text NOT NULL DEFAULT '',
  yas_alt_siniri   integer,
  durum            text NOT NULL DEFAULT 'izinli' CHECK (durum IN ('izinli', 'kosullu', 'teg_kapsam_disi')),
  uyari_metni      text NOT NULL DEFAULT '',
  kaynak_referans  text NOT NULL DEFAULT '',
  aktif            boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teg_kisitli_maddeler_bilesen_key UNIQUE (bilesen_norm)
);

CREATE INDEX IF NOT EXISTS idx_teg_kisitli_maddeler_grup_durum
  ON public.teg_kisitli_maddeler (grup, durum, aktif);

ALTER TABLE public.teg_kisitli_maddeler ENABLE ROW LEVEL SECURITY;

-- 5. Ürün ↔ Resmi Sağlık Beyanı ve Pozoloji Eşleşme Tablosu (urun_endikasyonlar karşılığı)
CREATE TABLE IF NOT EXISTS public.teg_urun_beyanlari (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  teg_urun_id       bigint NOT NULL REFERENCES public.teg_urunler(id) ON DELETE CASCADE,
  sira              integer NOT NULL,
  saglik_beyani_id  bigint REFERENCES public.teg_saglik_beyanlari(id) ON DELETE SET NULL,
  beyan_metni       text NOT NULL,
  pozoloji          text NOT NULL DEFAULT '',
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT teg_urun_beyanlari_urun_sira_key UNIQUE (teg_urun_id, sira)
);

CREATE INDEX IF NOT EXISTS idx_teg_urun_beyanlari_urun
  ON public.teg_urun_beyanlari (teg_urun_id, sira);

ALTER TABLE public.teg_urun_beyanlari ENABLE ROW LEVEL SECURITY;

COMMIT;

-- Doğrulama
SELECT
  (SELECT COUNT(*) FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'firmalar' AND column_name IN ('beseri_aktif', 'teg_aktif')) AS firmalar_yeni_kolon_sayisi,
  (SELECT COUNT(*) FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name IN ('teg_urunler', 'teg_saglik_beyanlari', 'teg_kisitli_maddeler', 'teg_urun_beyanlari')) AS teg_tablo_sayisi;
