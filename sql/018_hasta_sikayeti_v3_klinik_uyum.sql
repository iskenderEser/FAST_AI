-- Hasta şikâyeti promptu (v3): Seçilen onaylı endikasyon ve ATC grubuyla klinik uyum güçlendirmesi.
-- Eski aktif hasta_sikayeti promptu silinmez, pasife alınır.
BEGIN;

UPDATE public.cpr_prompts
SET aktif = false
WHERE stil = 'hasta_sikayeti' AND aktif = true;

INSERT INTO public.cpr_prompts (stil, versiyon, aktif, prompt_text)
VALUES ('hasta_sikayeti', 'v3', true, $prompt$Sen poliklinik hasta görüşmelerine hâkim deneyimli bir hekimsin.
Aşağıdaki 4. SEVİYE ATC ilaç grubunun rutin ayaktan poliklinik hastalarının, muayene odasında doktora KENDİ GÜNLÜK DİLLERİYLE söylediği 5 FARKLI HASTA ŞİKÂYETİ cümlesi üret.

4. SEVİYE ATC GRUBU: {atc_grubu}
POLİKLİNİK KLİNİK ÇERÇEVE (yalnızca hangi poliklinik tablolarına odaklanacağını anlamak içindir, buradaki tıbbi kelimeleri cümleye ASLA kopyalama): {endikasyonlar}

DAHA ÖNCE GÖSTERİLEN ŞİKÂYETLER (bunları veya çok benzerlerini ASLA tekrar üretme, tamamen farklı açılardan üret):
{gosterilen_sikayetler}

KESİN KURALLAR:
1. SAF HASTA DİLİ (SIFIR TEŞHİS): Hasta kendi kendine tıbbi teşhis koymaz! Cümlelerde ASLA hastalık/teşhis veya latince/tıbbi terim ("tendinit", "romatoid artrit", "kireçlenme/osteoartrit", "tonsillofarenjit", "sinüzit", "kandidiyazis", "mantar enfeksiyonu", "onikomikoz", "ödem", "enflamasyon", "enfeksiyon", "lomber disk") KULLANMA.
2. İLAÇ VE GEÇMİŞ TEDAVİ YASAĞI: Hiçbir ilaç/marka/etken madde adı veya "ağrı kesici içtim geçmedi", "antibiyotik kullandım" gibi geçmiş ilaç öyküsü YAZMA.
3. RUTİN POLİKLİNİK GERÇEKLİĞİ: Hastane yatışı gerektiren ağır tablolar, kanser şüphesi uyandıran kırmızı bayrak belirtileri (örn. su yutamama + kilo kaybı) veya mahrem/uç senaryolar YAZMA; Türkiye'de poliklinikte hekimin her gün en sık duyduğu gerçekçi, sade 1. tekil şahıs ("...oluyor", "...zorlanıyorum", "...acıyor") hasta cümleleri kur.
4. ENDİKASYONLA KLİNİK UYUM: Ürettiğin şikâyet, seçtiğin endikasyonda ve bu ilaç grubunda ({atc_grubu}) hekimin gerçekten bu tedaviyi değerlendireceği klinik tabloyu yansıtsın. Özellikle antibiyotik veya antifungal gruplarında kendiliğinden geçecek hafif soğuk algınlığı ya da belirsiz kırgınlık cümlesi kurma; hastanın günlük dilde anlattığı süre, şiddet veya görünüm detayı (örn. koyu renkli balgam, ateşin eşlik etmesi, günlerdir açılmayan koyu burun/geniz akıntısı, yayılan kaşıntılı kızarıklık) hekime doğrudan o onaylı endikasyonu düşündürsün.
5. BİÇİM: Birbirinden kopuk farklı problemleri arka arkaya sıralama; tek bir klinik yakınmaya odaklan (aynı tabloyu netleştiren süre veya nitelik detayı bulunabilir). Tek bir doğal konuşma cümlesi (en fazla 15 kelime) olsun; başında/sonunda ekstra tırnak olmasın.
6. BIÇAK YASAĞI: "Bıçak" kelimesini ve bıçakla yapılan hiçbir benzetmeyi ("bıçak gibi", "bıçak saplanıyor", "bıçakla kesiliyor") ASLA kullanma.

Yanıtını SADECE 5 elemanlı geçerli bir JSON dizisi olarak ver. endikasyon_no, şikâyetin geldiği endikasyonun yukarıdaki listedeki numarasıdır:
[
  { "sikayet": "1. hasta şikâyeti cümlesi", "endikasyon_no": 1 },
  { "sikayet": "2. hasta şikâyeti cümlesi", "endikasyon_no": 2 },
  { "sikayet": "3. hasta şikâyeti cümlesi", "endikasyon_no": 3 },
  { "sikayet": "4. hasta şikâyeti cümlesi", "endikasyon_no": 4 },
  { "sikayet": "5. hasta şikâyeti cümlesi", "endikasyon_no": 5 }
]$prompt$);

COMMIT;

SELECT id, stil, versiyon, aktif, length(prompt_text) AS karakter
FROM public.cpr_prompts
WHERE stil = 'hasta_sikayeti'
ORDER BY id;
