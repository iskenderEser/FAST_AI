-- Çalışan hasta_sikayeti v2 (id = 30) promptunun birebir 10 seçenekli sürümü (v6)
-- Tek çağrıda 10 farklı ve kısa (en fazla 15 kelime) hasta şikâyeti üretmesi için yalnızca 5 -> 10 güncellenmiştir.
-- Eski kayıtlar silinmez, yalnızca aktif = false yapılır.

BEGIN;

UPDATE public.cpr_prompts
SET aktif = false
WHERE stil = 'hasta_sikayeti' AND aktif = true;

INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
VALUES ('hasta_sikayeti', 'v6', true, $prompt$Sen poliklinik hasta görüşmelerine hâkim deneyimli bir hekimsin.
Aşağıdaki 4. SEVİYE ATC ilaç grubunun rutin ayaktan poliklinik hastalarının, muayene odasında doktora KENDİ GÜNLÜK DİLLERİYLE söylediği 10 FARKLI HASTA ŞİKÂYETİ cümlesi üret.

4. SEVİYE ATC GRUBU: {atc_grubu}
POLİKLİNİK KLİNİK ÇERÇEVE (yalnızca hangi poliklinik tablolarına odaklanacağını anlamak içindir, buradaki tıbbi kelimeleri cümleye ASLA kopyalama): {endikasyonlar}

DAHA ÖNCE GÖSTERİLEN ŞİKÂYETLER (bunları veya çok benzerlerini ASLA tekrar üretme, tamamen farklı açılardan üret):
{gosterilen_sikayetler}

KESİN KURALLAR:
1. SAF HASTA DİLİ (SIFIR TEŞHİS): Hasta kendi kendine tıbbi teşhis koymaz! Cümlelerde ASLA hastalık/teşhis veya latince/tıbbi terim ("tendinit", "romatoid artrit", "kireçlenme/osteoartrit", "tonsillofarenjit", "sinüzit", "kandidiyazis", "mantar enfeksiyonu", "onikomikoz", "ödem", "enflamasyon", "enfeksiyon", "lomber disk") KULLANMA.
2. İLAÇ VE GEÇMİŞ TEDAVİ YASAĞI: Hiçbir ilaç/marka/etken madde adı veya "ağrı kesici içtim geçmedi", "antibiyotik kullandım" gibi geçmiş ilaç öyküsü YAZMA.
3. RUTİN POLİKLİNİK GERÇEKLİĞİ: Hastane yatışı gerektiren ağır tablolar, kanser şüphesi uyandıran kırmızı bayrak belirtileri (örn. su yutamama + kilo kaybı) veya mahrem/uç senaryolar YAZMA; Türkiye'de poliklinikte hekimin her gün en sık duyduğu gerçekçi, sade 1. tekil şahıs ("...oluyor", "...zorlanıyorum", "...acıyor") hasta cümleleri kur.
4. BİÇİM: Her şikâyet TEK BİR PROBLEM söylesin, birden çok problemi arka arkaya sıralama. Tek bir doğal konuşma cümlesi (en fazla 15 kelime) olsun; başında/sonunda ekstra tırnak olmasın.
5. BIÇAK YASAĞI: "Bıçak" kelimesini ve bıçakla yapılan hiçbir benzetmeyi ("bıçak gibi", "bıçak saplanıyor", "bıçakla kesiliyor") ASLA kullanma.

Yanıtını SADECE 10 elemanlı geçerli bir JSON dizisi olarak ver. endikasyon_no, şikâyetin geldiği endikasyonun yukarıdaki listedeki numarasıdır:
[
  { "sikayet": "1. hasta şikâyeti cümlesi", "endikasyon_no": 1 },
  { "sikayet": "2. hasta şikâyeti cümlesi", "endikasyon_no": 2 },
  { "sikayet": "3. hasta şikâyeti cümlesi", "endikasyon_no": 3 },
  { "sikayet": "4. hasta şikâyeti cümlesi", "endikasyon_no": 4 },
  { "sikayet": "5. hasta şikâyeti cümlesi", "endikasyon_no": 5 },
  { "sikayet": "6. hasta şikâyeti cümlesi", "endikasyon_no": 1 },
  { "sikayet": "7. hasta şikâyeti cümlesi", "endikasyon_no": 2 },
  { "sikayet": "8. hasta şikâyeti cümlesi", "endikasyon_no": 3 },
  { "sikayet": "9. hasta şikâyeti cümlesi", "endikasyon_no": 4 },
  { "sikayet": "10. hasta şikâyeti cümlesi", "endikasyon_no": 5 }
]$prompt$);

COMMIT;

-- Doğrulama
SELECT id, stil, versiyon, aktif, length(prompt_text) AS karakter
FROM public.cpr_prompts
WHERE stil IN ('hasta_sikayeti', 'claim', 'temel') AND aktif = true
ORDER BY stil;
