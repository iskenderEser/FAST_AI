-- FAST-CPR Tek Ana Ürün Listesi (TEG & Tıbbi Cihaz) Anatomik Bölge Etiketleri ve Kanıt Künyesi Şeması
-- Mevcut Beşeri Tıbbi Ürünler (urunler, atc_*, v18) tablolarına DOKUNMAZ.
-- Uygulama katmanı hem bu kolonlarla hem de yas_ve_kullanim JSONB alanıyla çift yönlü uyumlu çalışır.

BEGIN;

ALTER TABLE public.teg_urunler
  ADD COLUMN IF NOT EXISTS bolge_etiketleri text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS etiket_kanit_durumu text NOT NULL DEFAULT 'inceleme_bekliyor'
    CHECK (etiket_kanit_durumu IN ('dogrulandi', 'admin_onayli', 'inceleme_bekliyor')),
  ADD COLUMN IF NOT EXISTS etiket_kaynak_tipi text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS etiket_kaynak_detayi text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS etiket_kaynak_url text NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_teg_urunler_bolge_etiketleri
  ON public.teg_urunler USING GIN (bolge_etiketleri);

CREATE INDEX IF NOT EXISTS idx_teg_urunler_etiket_kanit_durumu
  ON public.teg_urunler (etiket_kanit_durumu, aktif);

COMMIT;
