-- FAST AI — Öğrenme Stili Değerlendirmesi (LSA / lsa_questions) Meslekten ve Ürün Sınıfından Bağımsız Evrensel Gözlem İfadeleri
-- Kapsam: CE (1–8), AC (9–16), RO (17–24) ve AE (25–32) kadranlarındaki 32 aktif maddenin
-- hem Beşeri İlaç hem TEG & Tıbbi Cihaz tanıtımlarında (hekim, eczacı, eczane teknisyeni vb.)
-- doğal karşılık bulacak şekilde güncellenmesi.
-- Oluşturulma Tarihi: 31 Aralık 2026

WITH yeni_lsa_sorular (sira, kategori, eksen, stil, soru) AS (
  VALUES
    -- 1. BİLGİYİ ALGILAMA — YAŞAYARAK (CE: sira 1–8)
    (1,  'Algılama', 'CE'::char(2), 'Değişimci',  'Tanıtımda teorik açıklamalardan çok, yaşanan gerçek şikâyetlere ve somut deneyim öykülerine odaklanır.'),
    (2,  'Algılama', 'CE'::char(2), 'Değişimci',  'Kitabi anlatımlar yerine, günlük pratiğinde karşılaştığı gerçek örnekler üzerinden konuşmayı tercih eder.'),
    (3,  'Algılama', 'CE'::char(2), 'Değişimci',  'Sayısal verilerden çok, tedavi veya üründen elde edilen gerçek deneyimlere ve geri bildirimlere ilgi gösterir.'),
    (4,  'Algılama', 'CE'::char(2), 'Değişimci',  'Değerlendirme yaparken kişinin günlük yaşamında ve konforunda oluşan değişimi ön planda tutar.'),
    (5,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Broşürdeki veya ekrandaki tablo ve şemalardan çok, karşılıklı deneyim paylaşımına dayalı anlatımlara ilgi gösterir.'),
    (6,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Anlatılan yeni bir bilgiyi, daha önce gözlemlediği gerçek sonuç ve deneyimlerle kıyaslayarak yorumlar.'),
    (7,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Soyut teorik açıklamalardan çok, güvendiği meslektaşlarının saha deneyimlerini önemser.'),
    (8,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Görüşme sırasında kendisine iletilen gerçek şikâyet cümlelerini ve günlük pratiğinde yaşadığı diyalogları sıkça paylaşır.'),

    -- 2. BİLGİYİ ALGILAMA — KAVRAMSALLAŞTIRARAK (AC: sira 9–16)
    (9,  'Algılama', 'AC'::char(2), 'Kuramcı',    'Tanıtımda kişisel deneyim öykülerinden çok, etki mekanizmasına ve içerik özelliklerine odaklanır.'),
    (10, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Sunulan iddiaların "neden" ve "nasıl" sorularına yanıt verecek şekilde sebep–sonuç ilişkisiyle açıklanmasını bekler.'),
    (11, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Dağınık ifade ya da anlatımlar yerine, konunun net bir çerçeve ve mantıksal sıra içinde sunulmasını ilgiyle dinler.'),
    (12, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Yeni bir seçeneği değerlendirirken güncel bilimsel kılavuzlardaki yerini ve resmi referanslara uyumunu sorar.'),
    (13, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Kişisel geri bildirimlerden çok, bilimsel çalışma sonuçlarına ve ölçülebilir sayısal verilere itibar eder.'),
    (14, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Sözlü deneyim anlatımlarından çok, broşürdeki veya ekrandaki grafik, tablo ve şemaları incelemeye ilgi gösterir.'),
    (15, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Seçenekleri karşılaştırırken saha izlenimlerinden çok, doz, biyoyararlanım, form ve etki süresi gibi net teknik parametrelere bakar.'),
    (16, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Görüşme sırasında günlük diyaloglar yerine, kullanım kriterleri, bilimsel ilkeler ve mesleki kavramlar üzerinden konuşmayı tercih eder.'),

    -- 3. BİLGİYİ İŞLEME — GÖZLEMLEYEREK (RO: sira 17–24)
    (17, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Tanıtımda sunulan bilgi ve kaynakları görüşme sonrasında detaylıca incelemek üzere talep eder.'),
    (18, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Tanıtım sırasında araya girip hızlı hüküm vermek yerine, anlatımı sonuna kadar dinledikten sonra yorum yapar.'),
    (19, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Yeni bir seçeneği değerlendirirken artı ve eksilerini mevcut alternatiflerle farklı açılardan karşılaştırır.'),
    (20, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Hemen deneme çağrısı içeren hızlı kapanışlardan çok, kendisine düşünme payı bırakan tanıtımlara olumlu yaklaşır.'),
    (21, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Yeni tanıtılan bir seçeneği ilk ziyarette hemen tercih etmek yerine, birkaç ziyaret boyunca değerlendirdikten sonra benimser.'),
    (22, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Mevcut tercih alışkanlığını değiştirmeden önce yeni seçeneğe dair yeterli gözlem ve saha deneyiminin birikmesini bekler.'),
    (23, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Yeni sunulan bilgileri önceki ziyaretlerde anlatılanlarla karşılaştırarak tutarlılığını sorgular.'),
    (24, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Karar vermeden önce yalnızca avantajları değil, olası sınırları ve dikkat edilmesi gereken yönleri de sorar.'),

    -- 4. BİLGİYİ İŞLEME — YAPARAK (AE: sira 25–32)
    (25, 'İşleme',   'AE'::char(2), 'Değişimci',  'Yeni bir seçeneği uygun gördüğü ilk durumda değerlendirip sonucunu doğrudan görmeyi tercih eder.'),
    (26, 'İşleme',   'AE'::char(2), 'Değişimci',  'Sunulan bilginin günlük çalışma şartlarında uygulanabilir olup olmadığını ve pratikte ne işe yarayacağını sorgular.'),
    (27, 'İşleme',   'AE'::char(2), 'Değişimci',  'Tanıtımı dinlerken bunu hangi durumlarda hemen deneyebileceğini veya önerebileceğini dile getirir.'),
    (28, 'İşleme',   'AE'::char(2), 'Değişimci',  'Alışılmış rutinine bağlı kalmak yerine, yeni yaklaşımları günlük pratiğinde denemeye açık davranır.'),
    (29, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Sadece dinleyici kalmak yerine, sorduğu sorularla görüşmeyi pratik kullanıma ve uygulamaya yönlendirir.'),
    (30, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Tanıtımda uzun arka plan açıklamalarından sıkılır ve doğrudan pratik sonuca geçilmesini ister.'),
    (31, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Sunulan yaklaşıma ikna olduğunda kararını ertelemez ve kısa sürede tercih etmeye başlar.'),
    (32, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Kesin kanaatini teorik anlatımla değil, bizzat kendi pratiğinde gözlemlediği gerçek sonuçla oluşturur.')
),
guncellenen AS (
  UPDATE public.lsa_questions AS q
  SET
    kategori = v.kategori,
    eksen    = v.eksen,
    stil     = v.stil,
    soru     = v.soru,
    aktif    = true
  FROM yeni_lsa_sorular AS v
  WHERE q.sira = v.sira
  RETURNING q.sira
)
INSERT INTO public.lsa_questions (sira, kategori, eksen, stil, soru, aktif)
SELECT v.sira, v.kategori, v.eksen, v.stil, v.soru, true
FROM yeni_lsa_sorular AS v
WHERE NOT EXISTS (
  SELECT 1
  FROM guncellenen AS g
  WHERE g.sira = v.sira
);

-- Bütünlük doğrulaması: aktif kayıt sayısı tam 32 ve her eksen tam 8 kayıt olmalı
DO $$
DECLARE
  v_toplam integer;
  v_ce     integer;
  v_ac     integer;
  v_ro     integer;
  v_ae     integer;
BEGIN
  SELECT
    COUNT(*) FILTER (WHERE aktif = true),
    COUNT(*) FILTER (WHERE aktif = true AND trim(eksen) = 'CE'),
    COUNT(*) FILTER (WHERE aktif = true AND trim(eksen) = 'AC'),
    COUNT(*) FILTER (WHERE aktif = true AND trim(eksen) = 'RO'),
    COUNT(*) FILTER (WHERE aktif = true AND trim(eksen) = 'AE')
  INTO v_toplam, v_ce, v_ac, v_ro, v_ae
  FROM public.lsa_questions;

  IF v_toplam <> 32 OR v_ce <> 8 OR v_ac <> 8 OR v_ro <> 8 OR v_ae <> 8 THEN
    RAISE EXCEPTION 'lsa_questions doğrulama hatası: toplam=%, CE=%, AC=%, RO=%, AE=%',
      v_toplam, v_ce, v_ac, v_ro, v_ae;
  END IF;
END $$;
