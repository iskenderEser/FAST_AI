-- CPR promptları v4: yalnızca Claim (hasta şikâyeti + etki). Proposition ve Recommendation sonradan eklenecek.
-- Önce app/api/cpr/convert/route.js güncellemesi canlıya alınmalı, sonra bu dosya çalıştırılmalıdır.
-- v3 ve önceki kayıtlar silinmez, pasife alınır.

BEGIN;

-- 1. Aktif promptları pasife al
UPDATE public.cpr_prompts
SET aktif = false
WHERE stil IN ('activist', 'reflector', 'theorist', 'pragmatist')
  AND COALESCE(versiyon, '') <> 'v4'
  AND aktif = true;

-- 2. v4 daha önce eklendiyse güncelle, eklenmediyse ekle
WITH v4 (prompt_text) AS (
  VALUES ('Sen deneyimli bir tıbbi mümessilsin. Doktora hastasını anlatıyorsun.

Claim, hasta şikâyeti ve etkiden oluşur. Hasta şikâyeti hazır, sen yalnızca etkiyi yazacaksın.

Etki, hasta şikâyetine bağlı olarak, hayatın olağan akışı içinde bu şikâyetin kişinin yaşamında yarattığı etkiyi anlatır.

Hasta şikâyeti: "{hasta_sikayeti}"

Aşağıdaki cümleyi etkiyle tamamla. Yalnızca noktalı yere gelecek kısmı yaz:

"{hasta_sikayeti}" diyen hastalarınız, ...')
),
guncellenen AS (
  UPDATE public.cpr_prompts AS p
  SET prompt_text = v4.prompt_text,
      aktif       = true
  FROM v4
  WHERE p.versiyon = 'v4'
    AND p.stil IN ('activist', 'reflector', 'theorist', 'pragmatist')
  RETURNING p.stil
)
INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
SELECT s.stil, 'v4', true, v4.prompt_text
FROM v4
CROSS JOIN (VALUES ('activist'), ('reflector'), ('theorist'), ('pragmatist')) AS s (stil)
WHERE NOT EXISTS (SELECT 1 FROM guncellenen AS g WHERE g.stil = s.stil);

COMMIT;

-- 3. Doğrulama: 4 stilde yalnızca v4 aktif olmalı
SELECT id, stil, versiyon, aktif
FROM public.cpr_prompts
WHERE stil IN ('activist', 'reflector', 'theorist', 'pragmatist')
ORDER BY stil, versiyon;
