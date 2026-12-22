CREATE TABLE IF NOT EXISTS public.urun_endikasyonlar (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  urun_id    bigint NOT NULL REFERENCES public.urunler(id) ON DELETE CASCADE,
  sira       integer NOT NULL,
  endikasyon text NOT NULL,
  pozoloji   text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT urun_endikasyonlar_urun_sira_key UNIQUE (urun_id, sira)
);

ALTER TABLE public.urun_endikasyonlar ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.atc_problems
  ADD COLUMN IF NOT EXISTS endikasyon text NOT NULL DEFAULT '';

ALTER TABLE public.urunler
  ALTER COLUMN endikasyonlar DROP NOT NULL,
  ALTER COLUMN pozoloji DROP NOT NULL;
