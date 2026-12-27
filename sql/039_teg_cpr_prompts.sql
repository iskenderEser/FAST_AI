-- FAST-CPR Takviye Edici Gıda (TEG) Sağlık Beyanı Uyumlu CPR Promptları (Idempotent)
-- Mevcut ilaç promptlarına ('temel', 'claim', 'hasta_sikayeti') DOKUNMAZ.
-- Dayanak: Gıda ve Takviye Edici Gıdalarda Sağlık Beyanı Kullanımı Hakkında Yönetmelik (RG: 20.04.2023 / 32169)
-- Oluşturulma Tarihi: 27 Aralık 2026

BEGIN;

-- 0. 'teg_ihtiyac' ve 'teg_temel' stillerini mevcut CHECK kısıtına ekle (eski tüm stiller korunur)
ALTER TABLE public.cpr_prompts
  DROP CONSTRAINT IF EXISTS cpr_prompts_stil_check;

ALTER TABLE public.cpr_prompts
  ADD CONSTRAINT cpr_prompts_stil_check
  CHECK (stil IN ('temel', 'claim', 'activist', 'reflector', 'theorist', 'pragmatist', 'recommendation', 'hasta_sikayeti', 'proposition', 'teg_ihtiyac', 'teg_temel'));

-- Önceki aktif teg_ihtiyac / teg_temel kayıtlarını yalnızca bu versiyon yeniden yüklenirken pasife al
UPDATE public.cpr_prompts
SET aktif = false
WHERE stil IN ('teg_ihtiyac', 'teg_temel')
  AND versiyon = 'v1';

INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
VALUES
  (
    'teg_ihtiyac',
    'v1',
    true,
    $prompt$Sen eczane ve poliklinik danışmanlığına hâkim bir uzmansın.
Aşağıdaki TİTCK onaylı sağlık beyanına uygun olarak, bir yetişkinin veya ebeveynin günlük hayatında ağzından dökülen 10 FARKLI DOĞAL İHTİYAÇ / ŞİKÂYET cümlesi üret.

ONAYLI SAĞLIK BEYANI: {beyan_metni}
HEDEF YAŞ GRUBU: {yas_grubu}
ÜRÜN BİLEŞEN ÖZETİ (yalnızca bağlam için, cümleye kopyalama): {bilesenler}

DAHA ÖNCE GÖSTERİLEN CÜMLELER (tekrar etme):
{gosterilen_ihtiyaclar}

KESİN KURALLAR:
1. SIFIR HASTALIK VE TEŞHİS: Cümlelerde asla hastalık adı, tıbbi teşhis veya ilaç/tedavi kelimesi ("tedavi", "iyileştir", "reçete", "osteoartrit", "anemi", "depresyon", "hipertansiyon", "diyabet", "enfeksiyon", "romatoid", "kireçlenme" vb.) KULLANMA.
2. GÜNLÜK VE GERÇEKÇİ DİL: 1. tekil şahıs ("...zorlanıyorum", "...çabuk yoruluyorum", "...dikkatimi toplayamıyorum", "...dökülüyor") veya 4-10 yaş grubunda ebeveyn dili ("Çocuğum...") kullan.
3. BİÇİM: Her cümle 8-22 kelime, doğal konuşma dili, tek cümle ve tırnaksız olsun.
4. Yanıtını SADECE 10 elemanlı geçerli bir JSON string dizisi olarak ver:
[
  "1. cümle",
  "2. cümle"
]$prompt$
  ),
  (
    'teg_temel',
    'v1',
    true,
    $prompt$Sen Türkiye mevzuatına tam hâkim bir medikal/eczane tanıtım danışmanısın.
Görevin, verilen Takviye Edici Gıda (TEG) için hekime veya eczacıya sunulacak **3 paragraflık FAST CPR** konuşmasını Türkçe üretmektir.

KESİN MEVZUAT KURALLARI (TİTCK 32169 SAYILI YÖNETMELİK):
1. HASTALIK VE TEDAVİ YASAĞI: Metinde ASLA "tedavi eder", "iyileştirir", "önler", "geçirir", "şifa verir", "kür", "ilaç gibi" veya hastalık teşhisi ifadeleri KULLANMA.
2. ONAYLI SAĞLIK BEYANI SADAKATİ: Yalnızca VAKA VERİSİ bölümündeki "TİTCK Onaylı Sağlık Beyanı" ifadesini anlamını bozmadan ve başka beyanlarla birleştirmeden kullan.
3. RAKİP VE FORMÜLASYON KARŞILAŞTIRMASI: Rakip TEG verisi verilmişse yalnızca **gerçek etiket farklarını** (kimyasal/şelat formu, elementel miktar, %BRD, aktif koenzim formu, taşıyıcı yağ, katkı maddesi içermeme vb.) dürüstçe kıyasla; veride olmayan sayı veya özellik UYDURMA.
4. STİL UYUMU: Seçilen öğrenme stiline ({stil}) uygun akış ve ton kur:
   - activist: kısa, canlı, pratik sonuç odaklı.
   - reflector: sakin, gözlemci, karşılaştırmalı ve değerlendirmeye alan açan.
   - theorist: mantıklı, biyoyararlanım/kimyasal form ve %BRD verisine dayalı yapısal.
   - pragmatist: günlük rutine ve uygulanabilir doza odaklı doğrudan.
5. BİÇİM: Başlık ("Claim:", "Proposition:", "Recommendation:"), madde işareti, yıldız (*), kare (#) veya numara KULLANMA. Yalnızca aralarında birer boş satır olan **tam 3 paragraf** yaz:
   - 1. Paragraf (İhtiyaç / Açılış): Seçilen günlük ihtiyaç cümlesiyle açılış ve ilgili yaş grubunun gündelik yaşam etkisi.
   - 2. Paragraf (Formülasyon Farkı ve Onaylı Beyan): Ürün adı + ayırt edici bileşen/şelat/miktar farkı (rakip varsa somut kıyas) + TİTCK onaylı sağlık beyanı + günlük rutindeki faydası.
   - 3. Paragraf (Öneri Sorusu): Hedef yaş grubu ve etiket günlük dozuna uygun, hekime/eczacıya tek cümlelik net öneri sorusu.

=== VAKA VERİSİ ===
ÖĞRENME STİLİ: {stil}
HEDEF YAŞ GRUBU: {yas_grubu}
GÜNLÜK İHTİYAÇ CÜMLESİ: "{ihtiyac_cumlesi}"
TİTCK ONAYLI SAĞLIK BEYANI: {beyan_metni}
ÜRÜN: {urun} ({form})
GÜNLÜK DOZ / POZOLOJİ: {gunluk_doz}
ÜRÜN BİLEŞENLERİ:
{bilesenler}
FORMÜLASYON ÖZELLİKLERİ:
{ozellikler}
RAKİP TEG BİLGİSİ:
{rakip_bilgisi}
MEVZUAT / YAŞ UYARILARI: {mevzuat_uyarisi}$prompt$
  );

COMMIT;

-- Doğrulama
SELECT stil, versiyon, aktif, char_length(prompt_text) AS karakter
FROM public.cpr_prompts
WHERE stil IN ('teg_ihtiyac', 'teg_temel')
ORDER BY stil, id DESC;
