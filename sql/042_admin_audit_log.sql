-- FAST Admin İşlem Geçmişi (Denetim İzi) Tablosu (İsteğe Bağlı Kalıcı Tablo — Idempotent)
-- Not: Uygulama bu tablo henüz çalıştırılmamış olsa bile hata vermez; canlı veritabanı hareketlerinden denetim izini üretir.

BEGIN;

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id bigserial PRIMARY KEY,
  baslik text NOT NULL,
  detay text NOT NULL DEFAULT '',
  yapi text NOT NULL DEFAULT 'med' CHECK (yapi IN ('med', 'teg')),
  ikon text NOT NULL DEFAULT 'activity',
  kullanici_id uuid REFERENCES public.kullanicilar(id) ON DELETE SET NULL,
  firma_id uuid REFERENCES public.firmalar(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_yapi_tarih
  ON public.admin_audit_log (yapi, created_at DESC);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

COMMIT;
