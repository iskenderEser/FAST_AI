BEGIN;

-- 1. KÜB'e göre üç ürünün endikasyon ve pozolojileri
INSERT INTO public.urun_endikasyonlar (urun_id, sira, endikasyon, pozoloji)
VALUES
  (3, 1, 'Bronşit', 'Günde tek doz 500 mg, 3 gün'),
  (3, 2, 'Hafif şiddette toplumda kazanılmış pnömoni', 'Günde tek doz 500 mg, 3 gün'),
  (3, 3, 'Deri ve yumuşak doku enfeksiyonları', 'Günde tek doz 500 mg, 3 gün'),
  (3, 4, 'Akut otitis media', 'Günde tek doz 500 mg, 3 gün'),
  (3, 5, 'Sinüzit dahil üst solunum yolu enfeksiyonları', 'Günde tek doz 500 mg, 3 gün'),
  (3, 6, 'Streptococcus pyogenes kaynaklı farenjit/tonsillit (penisilin alerjisi varlığında)', 'İlk gün 500 mg, sonraki 4 gün günde tek doz 250 mg'),
  (4, 1, 'Tinea pedis (ayak mantarı)', 'Haftada bir kez 150 mg'),
  (4, 2, 'Tinea corporis (gövde mantarı)', 'Haftada bir kez 150 mg'),
  (4, 3, 'Tinea cruris (kasık mantarı)', 'Haftada bir kez 150 mg'),
  (4, 4, 'Tinea versicolor', 'Haftada bir kez 300-400 mg'),
  (4, 5, 'Dermal kandida enfeksiyonları', 'Haftada bir kez 150 mg'),
  (4, 6, 'Onikomikoz (tırnak mantarı)', 'Haftada bir kez 150 mg'),
  (5, 1, 'Romatoid artrit belirti ve bulgularının tedavisi', 'Günde iki kez'),
  (5, 2, 'Osteoartrit belirti ve bulgularının tedavisi', 'Günde iki kez'),
  (5, 3, 'Ankilozan spondilit belirti ve bulgularının tedavisi', 'Günde iki kez'),
  (5, 4, 'Akut kas-iskelet sistemi ağrıları', 'Günde iki kez'),
  (5, 5, 'Akut gut artriti', 'Günde iki kez'),
  (5, 6, 'Dismenore', 'Başlangıçta 100 mg, ardından 4-6 saatte bir 50-100 mg')
ON CONFLICT (urun_id, sira) DO UPDATE
SET endikasyon = EXCLUDED.endikasyon,
    pozoloji   = EXCLUDED.pozoloji;

-- 2. Varsa diğer ürünlerin mevcut endikasyon ve pozolojilerini taşı
INSERT INTO public.urun_endikasyonlar (urun_id, sira, endikasyon, pozoloji)
SELECT u.id, e.sira, btrim(e.endikasyon), COALESCE(to_jsonb(u.pozoloji) ->> 0, '')
FROM public.urunler AS u
CROSS JOIN LATERAL unnest(u.endikasyonlar) WITH ORDINALITY AS e (endikasyon, sira)
WHERE u.id NOT IN (3, 4, 5)
  AND btrim(e.endikasyon) <> ''
ON CONFLICT (urun_id, sira) DO NOTHING;

-- 3. Hasta şikâyeti promptu, şikâyetin geldiği endikasyonun numarasını da döndürsün
UPDATE public.cpr_prompts
SET prompt_text = left(prompt_text, strpos(prompt_text, 'Yanıtını SADECE') - 1) ||
'Yanıtını SADECE 5 elemanlı geçerli bir JSON dizisi olarak ver. endikasyon_no, şikâyetin geldiği endikasyonun yukarıdaki listedeki numarasıdır:
[
  { "sikayet": "1. hasta şikâyeti cümlesi", "endikasyon_no": 1 },
  { "sikayet": "2. hasta şikâyeti cümlesi", "endikasyon_no": 2 },
  { "sikayet": "3. hasta şikâyeti cümlesi", "endikasyon_no": 3 },
  { "sikayet": "4. hasta şikâyeti cümlesi", "endikasyon_no": 4 },
  { "sikayet": "5. hasta şikâyeti cümlesi", "endikasyon_no": 5 }
]'
WHERE stil = 'hasta_sikayeti'
  AND aktif = true
  AND strpos(prompt_text, 'Yanıtını SADECE') > 0;

COMMIT;

SELECT u.urun_adi, e.sira, e.endikasyon, e.pozoloji
FROM public.urun_endikasyonlar AS e
JOIN public.urunler AS u ON u.id = e.urun_id
ORDER BY u.id, e.sira;
