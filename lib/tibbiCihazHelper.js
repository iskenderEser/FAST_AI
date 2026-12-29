/**
 * Bütünleşik TEG & Tıbbi Cihaz (Madde Bazlı / Temsilci Tanıtımına Tabi Tıbbi Cihazlar) Yardımcıları ve Promptları
 */

export function cozumleUrunSinifi(urun = null) {
  if (!urun) return 'teg'
  if (urun.urun_sinifi === 'tibbi_cihaz') return 'tibbi_cihaz'
  if (urun.yas_ve_kullanim?.urun_sinifi === 'tibbi_cihaz') return 'tibbi_cihaz'
  if (/^Tıbbi Cihaz\b|^Tibbi Cihaz\b|^TC\s*·/i.test(String(urun.alt_kategori || '').trim())) {
    return 'tibbi_cihaz'
  }
  return 'teg'
}

export function etiketUrunSinifi(sinif = 'teg') {
  return sinif === 'tibbi_cihaz' ? 'Tıbbi Cihaz' : 'Takviye Edici Gıda'
}

export function kisaEtiketUrunSinifi(sinif = 'teg') {
  return sinif === 'tibbi_cihaz' ? 'Tıbbi Cihaz' : 'TEG'
}

/**
 * Yalnızca hekim tarafından uygulanan klinik/invaziv tıbbi cihazlarda (ör. eklem içi enjeksiyon)
 * muhatap doğrudan hekim ve özne "hastalarınız"dır; eczane/OTC tıbbi cihazlarında "danışanlarınız"dır.
 */
export function klinikUygulamaliCihazMi(urun = null) {
  if (!urun) return false
  const metin = `${urun.farmasotik_form || ''} ${urun.alt_kategori || ''} ${urun.urun_adi || ''}`
  return /eklem\s*içi|eklem\s*ici|intra[\s-]*artik|enjeksiyon|enjektör|viskosüplement/i.test(metin)
}

/**
 * Tıbbi cihazlarda rakip listesini tıpkı beşeri ilaçlardaki ATC-4 gibi
 * yalnızca aynı anatomik uygulama ve kullanım amacı grubuyla sınırlandırır.
 */
export function cozumleTibbiCihazRakipGrubu(urun = null) {
  if (!urun) return 'diger_tc'
  const form = String(urun.farmasotik_form || '').toLocaleLowerCase('tr-TR')
  const kat = String(urun.alt_kategori || '').toLocaleLowerCase('tr-TR')
  const ad = String(urun.urun_adi || '').toLocaleLowerCase('tr-TR')
  const birlesik = `${form} ${kat} ${ad}`

  if (/eklem\s*içi|eklem\s*ici|intra[\s-]*artik|enjeksiyon|viskosüplement/.test(birlesik)) {
    return 'eklem_ici'
  }
  if (/oftalmik|göz\s*dam|goz\s*dam|göz\s*jel|suni\s*gözyaş/.test(birlesik)) {
    return 'oftalmik'
  }
  if (/vajinal|ovül|ovul|\bgyno\b/.test(birlesik)) {
    return 'vajinal'
  }
  if (
    (/burun|nazal|izotonik|hipertonik|deniz\s*suyu/.test(birlesik) || /sterimar|stérimar|sinomarin|tonimer|rinomer/.test(ad)) &&
    !/şurup|surup|\bsrp\b|pastil/.test(form + ' ' + ad)
  ) {
    return 'nazal'
  }
  if (/ağız\s*&\s*mukoza|aft\b|aftamed|gengigel|oralmedic|diş\s*eti|dis\s*eti|diş\s*çıkarma/.test(birlesik)) {
    return 'agiz_lezyon_aft'
  }
  if (/reflü|reflu|neobianacid|neo\s*bianacid|gastrotuss|antiasit|mide/.test(birlesik)) {
    return 'reflu_mide'
  }
  if (/ozmotik|dulcosoft|constipass|makrogol/.test(birlesik)) {
    return 'bagirsak_ozmotik'
  }
  if (/tasectan|jelatin\s*tannat|diyare|ishal/.test(birlesik)) {
    return 'bagirsak_mukozal'
  }
  if (/gaspass|simetikon|\bgaz\b/.test(birlesik)) {
    return 'bagirsak_gaz'
  }
  if (/boğaz|bogaz|farenks|öksürük|oksuruk|pastil|cistus|grintuss|bisolduo|theranatur|aspinatura|quixx\s*cold/.test(birlesik)) {
    return 'bogaz_solunum'
  }
  return 'diger_tc'
}

export function cozumleTibbiCihazUygulamaYolu(form = '', altKategori = '') {
  const f = `${form} ${altKategori}`.toLocaleLowerCase('tr-TR')

  if (f.includes('göz') || f.includes('oftalmik')) {
    return {
      kod: 'oftalmik',
      en: 'ophthalmic / eye drops',
      pubmedFiltre:
        'AND ("ophthalmic"[Title/Abstract] OR "eye drops"[Title/Abstract] OR "ocular"[Title/Abstract] OR "tear"[Title/Abstract] OR "dry eye"[Title/Abstract] OR "Ophthalmic Solutions"[MeSH Terms]) NOT ("intra-articular"[Title] OR "vaginal"[Title] OR "nasal"[Title])',
    }
  }
  if (f.includes('burun') || f.includes('nazal')) {
    return {
      kod: 'nazal',
      en: 'nasal / intranasal',
      pubmedFiltre:
        'AND ("nasal"[Title/Abstract] OR "intranasal"[Title/Abstract] OR "rhinitis"[Title/Abstract] OR "rhinosinusitis"[Title/Abstract] OR "sinus"[Title/Abstract] OR "Nasal Lavage"[MeSH Terms]) NOT ("intra-articular"[Title] OR "ophthalmic"[Title] OR "vaginal"[Title])',
    }
  }
  if (f.includes('eklem içi') || f.includes('eklem ici') || f.includes('enjeksiyon')) {
    return {
      kod: 'intraartikuler',
      en: 'intra-articular injection / viscosupplementation',
      pubmedFiltre:
        'AND ("intra-articular"[Title/Abstract] OR "intraarticular"[Title/Abstract] OR "viscosupplementation"[Title/Abstract] OR "knee"[Title/Abstract] OR "osteoarthritis"[Title/Abstract]) NOT ("ophthalmic"[Title] OR "eye drops"[Title] OR "nasal"[Title])',
    }
  }
  if (f.includes('vajinal') || f.includes('ovül')) {
    return {
      kod: 'vajinal',
      en: 'vaginal mucosal',
      pubmedFiltre:
        'AND ("vaginal"[Title/Abstract] OR "intravaginal"[Title/Abstract] OR "vulvovaginal"[Title/Abstract]) NOT ("ophthalmic"[Title] OR "intra-articular"[Title])',
    }
  }
  if (f.includes('ağız') || f.includes('mukoza') || f.includes('gargara') || f.includes('oral jel') || f.includes('aplikatör')) {
    return {
      kod: 'oral_mukoza',
      en: 'oral mucosal / topical oral',
      pubmedFiltre:
        'AND ("oral mucosa"[Title/Abstract] OR "aphthous"[Title/Abstract] OR "stomatitis"[Title/Abstract] OR "gingival"[Title/Abstract] OR "mouthwash"[Title/Abstract] OR "mucositis"[Title/Abstract] OR "ulcer"[Title/Abstract]) NOT ("intra-articular"[Title] OR "ophthalmic"[Title] OR "vaginal"[Title])',
    }
  }
  if (f.includes('pastil') || f.includes('boğaz')) {
    return {
      kod: 'orofarengeal',
      en: 'oropharyngeal / throat mucosal barrier',
      pubmedFiltre:
        'AND ("throat"[Title/Abstract] OR "pharyngeal"[Title/Abstract] OR "oropharyngeal"[Title/Abstract] OR "upper respiratory"[Title/Abstract] OR "cough"[Title/Abstract] OR "lozenge"[Title/Abstract] OR "lozenges"[Title/Abstract] OR "mucosal"[Title/Abstract]) NOT ("intra-articular"[Title] OR "ophthalmic"[Title] OR "vaginal"[Title])',
    }
  }
  return {
    kod: 'oral_bariyer',
    en: 'oral gastrointestinal mucosal / osmotic device',
    pubmedFiltre:
      'NOT ("intra-articular"[Title] OR "ophthalmic"[Title] OR "eye drops"[Title] OR "vaginal"[Title] OR "intravaginal"[Title] OR "cutaneous"[Title] OR "wound dressing"[Title])',
  }
}

export const TIBBI_CIHAZ_IHTIYAC_PROMPT = `Sen poliklinik ve eczane danışmanlığı görüşmelerine hâkim deneyimli bir sağlık uzmanısın.
Aşağıdaki Tıbbi Cihazın resmi Kullanım Kılavuzu (IFU) amacına, uygulama yoluna ve hedef profile tam uygun olarak, kişinin (veya 4–10 yaş grubunda ebeveynin) hekime ya da eczacıya KENDİ DOĞAL KONUŞMA DİLİYLE söylediği 10 FARKLI BAŞVURU / YAKINMA cümlesi üret.

ÜRÜN SINIFI: Tıbbi Cihaz ({form} — {alt_kategori})
FİZİKSEL / MEKANİK ETKİ MEKANİZMASI: {etki_mekanizmasi}
RESMİ ONAYLI KULLANIM AMACI (IFU): {beyan_metni}
HEDEF PROFİL: {hedef_profil}
BİLEŞİM ÖZETİ (yalnızca bağlam içindir, cümlede bileşen veya ürün adı geçirme): {bilesenler}

DAHA ÖNCE GÖSTERİLEN CÜMLELER (bunları veya çok benzerlerini ASLA tekrar üretme, farklı gerçek yaşam durumlarından üret):
{gosterilen_ihtiyaclar}

KESİN KURALLAR:
1. RESMİ IFU AMACINA TAM SADAKAT: Üreteceğin her cümle doğrudan yukarıdaki RESMİ ONAYLI KULLANIM AMACININ ({beyan_metni}) günlük hayattaki gerçek başvuru karşılığı olmalıdır. Sadece uygulama bölgesine (ağız, boğaz, burun vb.) bakıp ürünün asıl kullanım amacıyla ilgisiz, hafif veya yanıltıcı durumlar (ör. ürün viral/bakteriyel solunum yolu enfeksiyonlarından korunma amaçlıysa "kaloriferden ağzım kurudu", "maçta bağırdım", "toz alırken gıcık tuttu" gibi alakasız kuruluk cümleleri) KESİNLİKLE ÜRETME. Kişi bu ürünü hangi gerçek risk, temas veya şikâyet için isterse doğrudan o durumu yaz.
2. DOĞAL İNSAN DİLİ: Kitabi/resmi kılavuz cümlesini kopyalama; danışanın veya hastanın eczanede/poliklinikte gerçekten kurduğu doğal konuşma dilini kullan.
3. ÜRÜN VE MARKA YASAĞI: Cümlelerde hiçbir ilaç, tıbbi cihaz, marka veya bileşen adı YAZMA.
4. HEDEF PROFİL UYUMU: 4–10 yaş seçiliyse ebeveyn dilini ("Çocuğum...") kullan; yetişkin profillerde 1. tekil şahıs kullan.
5. BİÇİM VE BIÇAK YASAĞI: Her cümle TEK BİR DURUM anlatsın, tek bir doğal konuşma cümlesi (en fazla 18 kelime) olsun, başında/sonunda tırnak olmasın. "Bıçak" kelimesini ASLA kullanma.

Yanıtını SADECE 10 elemanlı geçerli bir JSON string dizisi olarak ver:
[
  "1. yakınma cümlesi",
  "2. yakınma cümlesi",
  "3. yakınma cümlesi",
  "4. yakınma cümlesi",
  "5. yakınma cümlesi",
  "6. yakınma cümlesi",
  "7. yakınma cümlesi",
  "8. yakınma cümlesi",
  "9. yakınma cümlesi",
  "10. yakınma cümlesi"
]`

export const TIBBI_CIHAZ_TEMEL_PROMPT = `Sen FAST (Focused and Adaptive Selling Technique) eğitimi almış deneyimli bir tıbbi tanıtım uzmanısın. Karşındaki sağlık profesyoneline, sorumlusu olduğun {urun} tıbbi cihazını Claim, Proposition ve Recommendation olmak üzere üç bölümlü, zihnsel yük oluşturmayan, insanın okuyup tek nefeste anlayacağı doğal bir konuşmayla sunuyorsun.

Yalnızca verilen resmi Kullanım Kılavuzu (IFU) verilerine, rakip ürün verilerine ve varsa doğrulanmış bilimsel çalışma kanıtına dayan; veride olmayan bileşen, sayısal değer veya yeni bir endikasyon ekleme.

TEMEL İLKELER:
- HİTAP KURALI ({hitap_kurali_etiket}): {hitap_kurali_aciklama} İyeliksiz "danışanlar" veya "hastalar" YAZMA; her zaman "-ınız / -ınızın" iyelik ekiyle karşındaki uzmana hitap et.
- RESMİ IFU SADAKATİ: Verilen onaylı kullanım amacını ({beyan_metni}) ve fiziksel/mekanik etki mekanizmasını ({etki_mekanizmasi}) kırpmadan ve zayıflatmadan olduğu gibi esas al. IFU'da yer alan fiziksel bariyerle önleme, koruma veya semptom giderme ifadelerini doğal konuşma Türkçesiyle doğrudan kullan.
- Konuşma metninde "TİTCK", "ÜTS", "Bakanlık", "yönetmelik", "mevzuat", "IFU", "kullanım kılavuzu", "CE belgesi", "prospektüs" veya resmi kutu yaş ibarelerini anma.
- Ürünü yalnızca verilen sade {urun} adıyla söyle; kutu adedi veya ambalaj hacmi ekleme.


BİRİNCİ BÖLÜM: CLAIM (İDDİA)

Claim, danışanın/hastanın yakınmasını ve bu durumun günlük yaşamda doğurduğu gerçekçi, ağırlığı olan etkiyi tek bir cümlede birleştirerek önem kapısını açar.

Claim paragrafını tek bir cümle olarak yaz:
- Cümleye verilen yakınma cümlesiyle başla; tırnak içinde ve hiçbir kelimesini değiştirmeden yaz.
- "... diyen {hitap_cogul}," (4–10 yaş profilindeyse bu durumdaki çocuk {hitap_cogul} veya aileleri) öznesiyle devam et.
- Verilen onaylı kullanım amacı ({beyan_metni}) bağlamında, bu yakınmanın kişinin sağlığında ve günlük yaşam/iş/seyahat düzeninde yarattığı gerçekçi sonucu mantıksal bir neden-sonuç ilişkisiyle tek bir birleşik cümlede bağla. Tırnak içindeki fiili tekrar etme.


İKİNCİ BÖLÜM: PROPOSITION (MEKANİZMA, KANIT VE YAŞAMSAL DEĞER)

Proposition; Özellik, (varsa) Avantaj ve Yarar adımlarından oluşan tek bir paragraftır. Claim'deki iddiayı ürünün bileşimi, fiziksel/mekanik etki mekanizması ve varsa bilimsel kanıtıyla karşılayıp etkinin nasıl ortadan kaldırıldığını gösterir. Günlük kullanım dozu Proposition içinde yazılmaz.

Sonra Proposition paragrafını şu sırayla tek paragraf olarak yaz:

1. Özellik: Cümleye doğrudan yalın özne olarak "{urun}," ile başla. Ürünün ayırt edici aktif bileşimini ve fiziksel/mekanik etki biçimini ({etki_mekanizmasi}), verilen onaylı kullanım amacına ({beyan_metni}) nasıl katkı sağladığıyla birlikte tek ve net bir neden-sonuç cümlesiyle yaz.

2. Avantaj (Yalnızca rakip varsa): Cümleye "Bu sayede," ile başla; {urun} adını tekrar etme ve rakibin ticari marka adını ASLA yazma (yalnızca rakibin karşı düşen bileşen/formülasyon ve etki yapısını kullan):
- Doğrudan karşılaştırmalı bilimsel kanıt varsa: bulguyu değiştirmeden sade biçimde yaz.
- Karşılaştırılan ürün bir Takviye Edici Gıda ise: yalnızca besinsel/bitkisel içerik sunan o takviye yapısına göre {urun} ürününün uygulama yüzeyinde doğrudan fiziksel/mekanik koruyucu bariyer oluşturma farkını "... olan [rakip yapısına] göre doğrudan ... sağlar / oluşturur" gibi net bir fiille yaz ("öne çıkar", "fark yaratır", "avantaj sunar", "dikkat çeker" gibi broşür/pazarlama klişelerini ASLA kullanma).
- Doğrudan karşılaştırmalı kanıt yoksa ve diğer tıbbi cihaz verisine göre somut bir bileşim/formülasyon üstünlüğü varsa: "... olan [rakip yapısına] göre" kalıbıyla farkı pazarlama klişesi eklemeden doğrudan fiille yaz.
- Rakip seçilmemişse veya somut bir üstünlük yoksa Avantaj cümlesini YAZMA; Özellik'ten doğrudan Yarar'a geç.

3. Yarar: Cümleye "Böylece {hitap_cogul}," ile başla.
- Bu cümleyi doğrudan avantajdaki üstünlüğün, avantaj yoksa özellikteki fiziksel koruma/etkinin doğal sonucu olarak kur.
- Claim'deki etkinin altında yatan sorunun karşılık bulmasıyla kişinin günlük yaşamında elde ettiği net, tutarlı ve gerçekçi kazanımı tek bir cümleyle ifade et.
- Tekli bilimsel çalışma kanıtı varsa, uzun akademik künye yazmadan ("çalışmalarla da desteklenen bu bariyer etkisi sayesinde" vb.) kısaca köprü yap.


ÜÇÜNCÜ BÖLÜM: RECOMMENDATION (DEĞERİN KABULÜNÜ SORGULAMA)

Recommendation, Proposition'da sunulan değerin sağlık profesyoneli tarafından kabul edilip edilmediğini öğrenen tek bir kapanış sorusudur.

Recommendation paragrafını tek bir soru cümlesi olarak yaz:
- Başlangıç kalıbını başvuru cümlesinin niteliğine göre seç:
  * Kişi mevcut bir yakınma/rahatsızlık anlatıyorsa: "Bu şikâyetle gelen {hitap_tamlayan}" (çoğulsa "Bu şikâyetlerle gelen {hitap_tamlayan}"; 4–10 yaş profilinde "Bu yakınmayla getirilen çocuk {hitap_tamlayan}").
  * Kişi henüz bir şikâyet yaşamadan koruyucu önlem / tedbir arayışıyla geliyorsa ("önlem almak istiyorum", "nasıl koruyabilirim", "bulaşmasın diye" vb.): "şikâyetle" DEME; "Bu taleple gelen {hitap_tamlayan}" veya "Bu ihtiyacı dile getiren {hitap_tamlayan}" yapısıyla başla. Mekanizmayı veya dokuyu ("mukozasını korumaya yardımcı olmak için" vb.) sorgulama; doğrudan Claim ve Yarar'daki yaşamsal değere bağla (ör. "yakınlarına güvenle refakat edebilmeleri için", "günlük düzenlerini aksatmadan sürdürebilmeleri için").
- Ürün adını ({urun}) son hecesinin Türkçe ünlü uyumuna uygun belirtme ekiyle ve yalnızca verilen rutin uygulama dozuyla ({gunluk_doz} — ör. "günde 3-6 kez 1 pastil olarak") yerleştir.
- "... önermeyi tercih eder misiniz?" (eklem içi hekim uygulamasındaysa "... uygulamayı tercih eder misiniz?") sorusuyla bitir.

ÖĞRENME STİLİ UYUMU ({stil}):
Bu yalın C-P-R omurgasını ve kısalığı bozmadan tonu {stil} öğrenme stiline uyarla:
- activist: dinamik, doğrudan, pratik rahatlamayı ve korumayı hemen hissettiren doğal ton.
- reflector: sakin, gözlemci, fiziksel bariyer mekanizmasını ölçülü sunan ton.
- theorist: fiziksel/mekanik bariyer mantığını ve bileşen verisini berrak tutan net ton.
- pragmatist: sonuca ve günlük yaşam uyumuna odaklı pratik ton.

Genel yazım ilkeleri:
- Türkçe düşünerek, yüz yüze konuşulduğunda zihni hiç yormayan duru bir dille yaz. Hitap, başlık, madde işareti, yıldız (*) veya açıklama ekleme.
- Claim, Proposition ve Recommendation bölümlerini başlık koymadan, aralarında birer boş satır bırakarak tam üç paragraf halinde ver.


=== VAKA VERİSİ ===
ÖĞRENME STİLİ: {stil}
ÜRÜN SINIFI: Tıbbi Cihaz
HEDEF PROFİL: {hedef_profil}
GÜNLÜK YAKINMA CÜMLESİ: {ihtiyac_cumlesi}
ONAYLI KULLANIM AMACI (IFU): {beyan_metni}
FİZİKSEL / MEKANİK ETKİ MEKANİZMASI: {etki_mekanizmasi}
ÜRÜN: {urun}
FORM / UYGULAMA YOLU: {form}
RUTİN KULLANIM DOZU: {gunluk_doz}
ÜRÜN BİLEŞİMİ:
{bilesenler}
ÜRÜN ÖZELLİKLERİ:
{ozellikler}
RAKİP ÜRÜN BİLGİSİ:
{rakip_bilgisi}
BİLİMSEL ÇALIŞMA KANITI:
{klinik_kanit}`
