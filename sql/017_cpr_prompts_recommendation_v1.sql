-- Recommendation promptu (v1). Claim ve Proposition promptlarına dokunmaz.
BEGIN;

UPDATE public.cpr_prompts
SET aktif = false
WHERE stil = 'recommendation' AND aktif = true;

INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
VALUES ('recommendation', 'v1', true, $prompt$Sen deneyimli bir tıbbi mümessilsin. Doktora ürününü anlatıyorsun.

Doktora az önce şunları söyledin:
{claim_cumlesi}
{proposition_cumlesi}

Ürün: {urun}
Kullanım şekli: {kullanim_sekli}
Pozolojisi: {pozoloji}
Hastanın hastalığı: {endikasyon}

Şimdi Recommendation'ı yazacaksın. Recommendation, sunduğun yararın doktor tarafından kabul edilip edilmediğini öğrenmek için sorulan sorudur.

Tek bir soru cümlesi yaz. Cümlede sırasıyla şunlar olsun:
1. Yarar: Az önce söylediğin yararı birkaç kelimeyle an.
2. Ürün: Ürünün adını söyle.
3. Hasta: Ürünü hangi şikâyetle gelen hastalar için önerdiğini söyle.
4. Pozoloji: Ürünün nasıl kullanılacağını söyle.
5. Soru: "önerir misiniz?" ile bitir.

Yeni bir özellik ya da yarar ekleme.

Yalnızca soru cümlesini yaz.$prompt$);

COMMIT;

SELECT id, stil, versiyon, aktif, prompt_text
FROM public.cpr_prompts
WHERE stil IN ('proposition', 'recommendation')
ORDER BY id;
