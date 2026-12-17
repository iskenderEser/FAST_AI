# FAST-CPR Geliştirme Planı

**Oluşturulma Tarihi:** 16 Aralık 2026  
**Proje Dizini:** `/Users/iskendereser/Desktop/fast-cpr`

> **Takip Formatı:** Tamamlanan her iş maddesinin başındaki `- [ ]` kutusu `- [x] ✅` olarak güncellenecek ve hemen altındaki **`Yapılan işlem:`** satırına yapılan düzenleme 1–2 cümleyle yazılacaktır.

---

## 1. Doğrudan Düzeltilecek Sorunlar

### 1.1. Güvenlik ve Giriş Akışı

- [x] ✅ **Yönetici ve Admin girişlerinde doğrulama eksikliği:** Giriş ekranında Yönetici ve Admin rolleri için de firma erişim kodu ve SMS doğrulama kontrolünün zorunlu hâle getirilmesi.
  - **Yapılan işlem:** OTP maliyeti nedeniyle Yönetici ve Admin için mevcut telefonla doğrudan giriş yapısı korundu; değişiklik yapılmadı.

- [x] ✅ **Arka plan işlemlerinde yetki ve oturum kontrolü:** Firma, kullanıcı, ürün, CPR üretimi, arşiv ve rapor işlemlerinin tamamında işlemi yapan kişinin giriş yapmış ve ilgili role/firmaya yetkili olduğunun doğrulanması.
  - **Yapılan işlem:** Giriş doğrulandığında tarayıcıya imzalı oturum çerezi (`HttpOnly`) tanımlandı ve çıkışta temizlenmesi sağlandı. İçerideki tüm işlem adreslerine (firma, kullanıcı, ürün, CPR, arşiv ve rapor) aktif kullanıcı, rol ve firma kapsamı kontrolü eklendi; veritabanı SQL değişikliği gerekmedi.

- [x] ✅ **24 saatlik hızlı giriş kontrolünün sunucuda doğrulanması:** Aynı cihaz ve yakın konumdan 24 saat içinde SMS'siz giriş kolaylığının dışarıdan taklit edilememesi için süre ve konum şartının arka planda da kontrol edilmesi.
  - **Yapılan işlem:** SMS'siz hızlı giriş (`SESSION_BYPASS`) adımında firma kodu, aynı cihaz, 24 saatlik süre ve 500 metre konum koşullarının veritabanından sunucu tarafında bizzat doğrulanması zorunlu kılındı; ön kontrol sorgusunun oturum süresini doğrulamasız uzatması kapatıldı.

- [x] ✅ **Telefon numaralarının güçlü bir yöntemle gizlenmesi:** Kolay çözülebilir mevcut numara gizleme yönteminin güvenli standartlara uygun hâle getirilmesi ve mevcut kayıtlarla geçiş uyumunun sağlanması.
  - **Yapılan işlem:** Tarayıcıdaki basit numara gizleme kaldırılarak sunucu gizli anahtarlı `HMAC-SHA256` (`v2:...`) yöntemine geçildi ve telefon biçimi standartlaştırıldı. Mevcut kullanıcıların kesintisiz giriş yapabilmesi ve ilk giriş/OTP işleminde kayıtlarının otomatik olarak yeni güvenli özete yükseltilmesi sağlandı.

- [x] ✅ **Sayfa yenilendiğinde oturumun korunması:** Tarayıcı sayfası yenilendiğinde veya sekme kapatılıp açıldığında geçerli oturum süresi boyunca kullanıcının giriş ekranına düşmemesinin sağlanması.
  - **Yapılan işlem:** Cihazı eline alan yetkisiz kişilerin ekranlara doğrudan ulaşmasını önlemek amacıyla her açılışta firma erişim kodu ve kayıtlı telefon numarası istenmesi yönündeki mevcut yapı korundu; 24 saat ve 500 m içinde SMS'siz giriş kolaylığı mevcut olduğundan kod değişikliği yapılmadı.

### 1.2. Ekran İşlevleri ve Veri Doğruluğu

- [x] ✅ **Ürünlerdeki "Düzenlenebilir" ayarının çalıştırılması:** Yönetici panelinde işaretlenen kullanım şekli ve pozoloji (doz) düzenlenebilirlik ayarlarının mümessil ekranına yansıtılması.
  - **Yapılan işlem:** Ürün özellik, form ve pozoloji sabitlerinin temsilci inisiyatifine bırakılmaması kararı doğrultusunda yönetici/admin ürün ekleme-düzenleme ekranındaki üç "Düzenlenebilir" kutucuğu kaldırıldı ve temsilci ekranındaki ürün bilgileri salt okunur olarak sabitlendi.

- [x] ✅ **Admin ürün düzenleme ekranında firma bilgisinin dolu gelmesi:** Admin mevcut bir ürünü düzenlemek için açtığında ürünün ait olduğu firmanın otomatik seçili gelmesi.
  - **Yapılan işlem:** Ürün detay yanıtına `firma_id` alanı eklendi, Admin ürün düzenleme ekranında mevcut firmanın otomatik seçili gelmesi ve Admin tarafından değiştirildiğinde güncellenebilmesi sağlandı.

- [x] ✅ **Çoklu öğrenme stili üretiminde arşiv ve rapor sayımının düzeltilmesi:** Aynı anda birden fazla öğrenme stili için CPR üretilip tek PDF olarak arşivlendiğinde, yalnızca son stilin değil arşivlenen tüm stillerin raporlarda "arşivlendi" olarak sayılması.
  - **Yapılan işlem:** Üretim kayıt kimlikleri her öğrenme stili için ayrı ayrı tutuldu ve PDF arşivlendiğinde belgeye dahil edilen tüm stillerin kayıtları topluca `arsivlendi: true` olarak güncellendi. Ayrıca arşivlenmeden vazgeçilen çoklu stillerde geri bildirim nedenlerinin ilgili tüm kayıtlara doğru eşleşmesi sağlandı.

### 1.3. Performans ve Proje Temizliği

- [x] ✅ **Veritabanı hızlandırıcılarının (indekslerin) eklenmesi:** Kayıt sayısı arttıkça raporların, ürün listesinin ve CPR arşivinin yavaşlamaması için veritabanında gerekli arama hızlandırıcılarının tanımlanması.
  - **Yapılan işlem:** Raporlama (`cpr_feedback`), CPR arşivi (`pdf_stock`), ürün listesi (`urunler`) ve telefonla giriş (`kullanicilar`) sorguları için 6 adet veritabanı indeksi `sql/001_performans_indeksleri.sql` olarak eklendi ve canlı Supabase üzerinde çalıştırılarak doğrulandı.

- [x] ✅ **Tarayıcı sekme başlığı ve dil bilgisinin düzeltilmesi:** Tarayıcı sekmesinde görünen varsayılan `Create Next App` başlığının ve sayfa dil tanımının `FAST AI` ve Türkçe olarak güncellenmesi.
  - **Yapılan işlem:** `app/layout.tsx` içinde sekme başlığı `FAST AI`, sayfa açıklaması `Tanıtımın Verimliliğini Destekler`, sayfa dili `tr` ve yazı tipi karakter seti Türkçe (`latin-ext`) destekli olarak güncellendi.

- [x] ✅ **Ana ekrana ekleme (uygulama gibi kullanma) ve gereksiz dış yüklemelerin düzenlenmesi:** Eksik olan ana ekrana ekleme yapılandırmasının tamamlanması (veya kullanılmayacaksa kaldırılması) ve zaten sistemde yüklü olan PDF/grafik araçlarının internetten ikinci kez indirilmesinin durdurulması.
  - **Yapılan işlem:** Eksik olan PWA uygulama tanımı (`public/manifest.json`), uygulama ikonu (`public/icon.svg`) ve `public/service-worker.js` eklendi. `app/client.js` içindeki mükerrer CDN (`chart.js` ve `pdfmake`) indirmeleri kaldırılarak PDF üretiminin doğrudan kurulu `pdfmake` paketi üzerinden çalışması sağlandı.

- [x] ✅ **Kullanılmayan eski yedeklerin ve açık şifre notlarının temizlenmesi:** Repodaki eski yedek klasörünün (`backup_05042026`) ve artık kullanılmayan eski "Temel CPR" dosyalarının temizlenmesi; yerel klasördeki açık anahtar notlarının güvenli şekilde kaldırılması.
  - **Yapılan işlem:** `backup_05042026` klasörü, kullanılmayan eski `app/api/cpr/generate` ve `app/api/cpr/recommendation` uç noktaları ile atıl `lib/otpStore.js` dosyası repodan kaldırıldı; yerel `NOTLAR.md` dosyası kullanıcı kararıyla korundu.

---

## 2. Tutarlılık ve Geleceğe Dönük Risk İyileştirmeleri

- [x] ✅ **Yapay zekâ yönergesindeki tüm şablon etiketlerinin eksiksiz doldurulması:** Ürün, şikâyet, özellikler, kullanım şekli, pozoloji, problem ve rakip bilgilerinin yönergede yalnızca ilk geçtiği yerde değil, alt kurallardaki tüm tekrar noktalarında da gerçek verilerle değiştirilmesi.
  - **Yapılan işlem:** `app/api/cpr/convert/route.js` içindeki tekil `.replace()` çağrıları tüm şablonu tek geçişte tarayan genel değiştirme yapısına çevrildi; yönergedeki 22–23 tekrar noktasının tamamının eksiksiz doldurulması sağlandı.

- [x] ✅ **Telefon numarası tekillik kuralının uyumlu hâle getirilmesi:** Bir telefon numarasının sistem genelinde tekil mi yoksa firma bazında ayrı mı olacağı kuralının veritabanı ve giriş ekranı arasında birebir uyumlu hâle getirilmesi.
  - **Yapılan işlem:** `kullanicilar` tablosundaki eski `(firma_id, telefon_hash)` kısıtı kaldırılıp uygulama kurgusuyla birebir uyumlu sistem geneli `UNIQUE (telefon_hash)` kısıtı ve `idx_kullanicilar_firma_id` indeksi `sql/002_kullanicilar_telefon_tekillik.sql` ile canlı veritabanında uygulandı ve doğrulandı.

- [x] ✅ **Hasta şikâyeti ve problem eşleşmesinin sıra numarasına bağlanması:** İleride herhangi bir şikâyet veya problem satırı pasife alındığında kayma yaşanmaması için eşleştirmenin liste sırası yerine doğrudan kayıt sıra numarası üzerinden yapılması.
  - **Yapılan işlem:** `app/context/FastCPRContext.jsx` içindeki şikâyet–problem eşleştirmesi dizi sırası (`findIndex`) yerine doğrudan veritabanı `sira` numarası (`p.sira === seciliClaim.sira`) üzerinden yapılacak şekilde güncellendi.

---

## 3. Tasarım Kararı Sonrası Uygulanacak Gelişim Alanları

- [x] ✅ **Rakip ve ürün doz bilgilerinin yapay zekâ kullanım sınırının netleştirilmesi:** Yapay zekânın kendi bilgisinden rakip doz/mg karşılaştırması eklemesinin korunup korunmayacağının veya yalnızca girilen onaylı ürün bilgileriyle sınırlandırılıp sınırlandırılmayacağının kararlaştırılıp uygulanması.
  - **Yapılan işlem:** `lib/openFdaClient.js` servisi oluşturularak `/api/cpr/convert` akışına bağlandı; girilen Türkçe etken madde (INN çevirisiyle) ve seçili HL7 farmasötik forma ait somut pozoloji verisi `openFDA`'da bulunduğunda yapay zekânın bu resmî referansa bağlı kalması sağlandı. `openFDA`'da ilgili form bulunamadığında, somut doz metni çıkmadığında veya servis zaman aşımına uğradığında akış kesilmeyerek yapay zekânın serbest üretim yapması korundu.

- [x] ✅ **Raporlarda bugünkü çalışmaların gösterim kuralı:** Günlük, haftalık ve aylık raporların bir önceki gün sonunda mı biteceği yoksa aynı gün yapılan üretimleri anlık olarak kapsayıp kapsamayacağının kararlaştırılıp uygulanması.
  - **Yapılan işlem:** Günlük ve periyodik raporların anlık değil, tamamlanmış önceki gün/dönem esasına göre çalışması kuralı doğrulandı; mevcut yapı bu kuralla uyumlu olduğundan kod değişikliği yapılmadı.

- [x] ✅ **Sosyal Stil Testi sonucunun kullanıcı hesabına kalıcı kaydedilmesi:** Sosyal Stil Testi sonucunun yalnız kullanılan cihazın hafızasında kalmak yerine veritabanındaki kullanıcı kaydına yazılarak her cihazda korunması.
  - **Yapılan işlem:** Kullanıcı kararıyla Sosyal Stil Testi sonucunun veritabanındaki kullanıcı kaydına kalıcı olarak yazılmamasına karar verildi; mevcut geçici yapı korundu ve kod değişikliği yapılmadı.

- [x] ✅ **PDF çıktısı ve arşiv kaydının içerik kapsamı:** İndirilen PDF belgesinde ve arşivde Tedavi Alanı açık adının, girilen rakip ürün bilgisinin, Sosyal Stil sonucunun ve Konfor Alanı analizinin yer alıp almayacağının belirlenip uygulanması.
  - **Yapılan işlem:** Kullanıcı kararıyla mevcut PDF çıktısı ve arşiv kaydının içerik kapsamı olduğu gibi korundu; ek alan eklenmedi ve kod değişikliği yapılmadı.
