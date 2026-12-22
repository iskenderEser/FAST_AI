-- Proposition promptu (v2). v1 pasife alınır, silinmez. Claim promptlarına (v4) dokunmaz.
BEGIN;

UPDATE public.cpr_prompts
SET aktif = false
WHERE stil = 'proposition' AND aktif = true;

INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
VALUES ('proposition', 'v2', true, $prompt$Sen deneyimli bir tıbbi mümessilsin. Doktora ürününü anlatıyorsun.

Doktora az önce şunu söyledin:
{claim_cumlesi}

Hastanın hastalığı: {endikasyon}

Ürün: {urun}
Pozolojisi: {pozoloji}
Özellikleri:
{ozellikler}

Rakibin KÜB bilgisi:
{rakip_bilgisi}

Şimdi Proposition'ı yazacaksın. Proposition, ürünün rekabette üstün olan özelliğini ve sağlayacağı yararın hastadaki etkiyi nasıl kaldıracağını anlatır.

Önce özelliği seç:
- Bu hastalığın tedavisinde, hastanın bu şikâyetini gidermek için amaç ne?
- Ürünün hangi özellikleri ya da pozolojisi bu amaca hizmet ediyor?
- Bunlardan hangisi rakipten üstün? Onu seç. Üstün olan yoksa rakiple eşit olanı seç.

Sonra üç cümle yaz:
1. Özellik: Ürün adıyla başla ve seçtiğin özelliği söyle.
2. Avantaj: Rakibin etken maddesini söyle ve aynı özellikte karşılaştır. Üstünse üstünlüğünü, eşitse onun kadar iyi olduğunu söyle.
3. Yarar: "Bu sayede" ile başla. Hastanın az önce anlattığın sıkıntıdan nasıl kurtulduğunu günlük hayattan sözlerle anlat.

Üstün ya da eşit özellik yoksa 2. cümleyi yazma; amaca en çok hizmet eden özelliği ve yararını yaz.

Yalnızca Proposition cümlelerini yaz.$prompt$);

COMMIT;

SELECT id, stil, versiyon, aktif, prompt_text
FROM public.cpr_prompts
WHERE stil = 'proposition'
ORDER BY id;
