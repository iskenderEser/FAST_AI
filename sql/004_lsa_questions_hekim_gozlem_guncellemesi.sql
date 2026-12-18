-- FAST-CPR Öğrenme Stilleri Anketi (lsa_questions) Hekim Gözlem İfadeleri Güncellemesi
-- Kapsam: CE (1–8), AC (9–16), RO (17–24) ve AE (25–32) kadranlarındaki 32 aktif maddenin
-- FAST A-ROSS öğretisi, Honey-Mumford / Kolb modeli ve mümessil-doktor ziyaret gözlemine uygun güncellenmesi.
-- Not: Geçici tablo kullanmaz; tek atomik CTE sorgusu ile çalışır.
-- Oluşturulma Tarihi: 18 Aralık 2026

WITH yeni_lsa_sorular (sira, kategori, eksen, stil, soru) AS (
  VALUES
    -- 1. BİLGİYİ ALGILAMA — YAŞAYARAK (CE: sira 1–8)
    (1,  'Algılama', 'CE'::char(2), 'Değişimci',  'Tanıtımda hastalık mekanizmalarından çok, hastaların yaşadığı gerçek şikâyetlere ve vaka öykülerine odaklanır.'),
    (2,  'Algılama', 'CE'::char(2), 'Değişimci',  'Kitabi anlatımlar yerine, poliklinikte karşılaştığı gerçek hasta örnekleri üzerinden konuşmayı tercih eder.'),
    (3,  'Algılama', 'CE'::char(2), 'Değişimci',  'Sayısal verilerden çok, ilacı kullanan hastaların yaşadığı deneyime ve geri bildirimlerine ilgi gösterir.'),
    (4,  'Algılama', 'CE'::char(2), 'Değişimci',  'Tedaviyi değerlendirirken hastanın günlük yaşamında ve konforunda oluşan değişimi ön planda tutar.'),
    (5,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Broşürdeki veya ekrandaki tablo ve şemalardan çok, karşılıklı vaka paylaşımına dayalı anlatımlara ilgi gösterir.'),
    (6,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Anlatılan yeni bir bilgiyi, kendi takip ettiği hastaların geçmiş tedavi deneyimleriyle kıyaslayarak yorumlar.'),
    (7,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Soyut teorik açıklamalardan çok, güvendiği meslektaşlarının ve diğer kliniklerin saha deneyimlerini önemser.'),
    (8,  'Algılama', 'CE'::char(2), 'Yansıtıcı',  'Görüşme sırasında hastaların kendisine kurduğu şikâyet cümlelerini ve poliklinikte yaşadığı diyalogları sıkça paylaşır.'),

    -- 2. BİLGİYİ ALGILAMA — KAVRAMSALLAŞTIRARAK (AC: sira 9–16)
    (9,  'Algılama', 'AC'::char(2), 'Kuramcı',    'Tanıtımda hasta öykülerinden çok, ilacın etki mekanizmasına ve farmakolojik özelliklerine odaklanır.'),
    (10, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Sunulan klinik iddiaların "neden" ve "nasıl" sorularına yanıt verecek şekilde sebep–sonuç ilişkisiyle açıklanmasını bekler.'),
    (11, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Dağınık vaka sohbetleri yerine, konunun net bir çerçeve ve mantıksal sıra içinde sunulduğu anlatımları ilgiyle dinler.'),
    (12, 'Algılama', 'AC'::char(2), 'Kuramcı',    'Yeni bir tedaviyi değerlendirirken ilacın güncel tanı-tedavi kılavuzlarındaki yerini ve standart protokollere uyumunu sorar.'),
    (13, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Kişisel hasta geri bildirimlerinden çok, klinik çalışma sonuçlarına ve ölçülebilir sayısal verilere itibar eder.'),
    (14, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Sözlü vaka anlatımlarından çok, broşürdeki veya ekrandaki grafik, tablo ve algoritma şemalarını incelemeye ilgi gösterir.'),
    (15, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'İlaçları karşılaştırırken saha izlenimlerinden çok, yarılanma ömrü, biyoyararlanım ve etki süresi gibi net parametrelere bakar.'),
    (16, 'Algılama', 'AC'::char(2), 'Uygulayıcı', 'Görüşme sırasında hasta diyalogları yerine, endikasyon kriterleri, tedavi ilkeleri ve tıbbi kavramlar üzerinden konuşur ya da konuşulmasına ilgi duyar.'),

    -- 3. BİLGİYİ İŞLEME — GÖZLEMLEYEREK (RO: sira 17–24)
    (17, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Tanıtımda sunulan bilgi ve kaynakları görüşme sonrasında detaylıca incelemek üzere talep eder.'),
    (18, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Tanıtım sırasında araya girip hızlı hüküm vermek yerine, anlatımı sonuna kadar dinledikten sonra yorum yapar.'),
    (19, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Yeni bir ilacı değerlendirirken ürünün artı ve eksilerini mevcut tedavilerle farklı açılardan karşılaştırır.'),
    (20, 'İşleme',   'RO'::char(2), 'Yansıtıcı',  'Hemen deneme çağrısı içeren hızlı kapanışlardan çok, kendisine düşünme payı bırakan tanıtımlara olumlu yaklaşır.'),
    (21, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Yeni tanıtılan bir ilacı ilk ziyarette reçete etmek yerine, birkaç ziyaret boyunca değerlendirdikten sonra benimser.'),
    (22, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Mevcut tedavi alışkanlığını değiştirmeden önce yeni ilaca dair yeterli klinik gözlem ve deneyimin birikmesini bekler.'),
    (23, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Yeni sunulan bilgileri önceki ziyaretlerde anlatılanlarla karşılaştırarak tutarlılığını sorgular.'),
    (24, 'İşleme',   'RO'::char(2), 'Kuramcı',    'Karar vermeden önce ürünün yalnızca avantajlarını değil, olası sınırlarını ve dikkat edilmesi gereken yönlerini de sorar.'),

    -- 4. BİLGİYİ İŞLEME — YAPARAK (AE: sira 25–32)
    (25, 'İşleme',   'AE'::char(2), 'Değişimci',  'Yeni bir tedaviyi uygun gördüğü ilk hastasında uygulayarak sonucunu doğrudan görmeyi tercih eder.'),
    (26, 'İşleme',   'AE'::char(2), 'Değişimci',  'Sunulan bilginin günlük poliklinik şartlarında uygulanabilir olup olmadığını ve pratikte ne işe yarayacağını sorgular.'),
    (27, 'İşleme',   'AE'::char(2), 'Değişimci',  'Tanıtımı dinlerken ilacı hangi hastalarında hemen deneyebileceğini dile getirir.'),
    (28, 'İşleme',   'AE'::char(2), 'Değişimci',  'Alışılmış reçete rutinine bağlı kalmak yerine, yeni tedavi yaklaşımlarını kliniğinde denemeye açık davranır.'),
    (29, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Sadece dinleyici kalmak yerine, sorduğu sorularla görüşmeyi ilacın pratik kullanımına yönlendirir.'),
    (30, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Tanıtımda uzun arka plan açıklamalarından sıkılır ve doğrudan pratik sonuca geçilmesini ister.'),
    (31, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Sunulan tedaviye ikna olduğunda kararını ertelemez ve ilacı kısa sürede reçete etmeye başlar.'),
    (32, 'İşleme',   'AE'::char(2), 'Uygulayıcı', 'Bir ilaca dair kesin kanaatini teorik anlatımla değil, bizzat kullandığı hastalarda gördüğü sonuçla oluşturur.')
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

-- Doğrulama çıktısı
SELECT
  sira,
  kategori,
  trim(eksen) AS eksen,
  stil,
  soru
FROM public.lsa_questions
WHERE aktif = true
ORDER BY sira;
