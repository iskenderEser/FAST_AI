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

- [ ] **Admin ürün düzenleme ekranında firma bilgisinin dolu gelmesi:** Admin mevcut bir ürünü düzenlemek için açtığında ürünün ait olduğu firmanın otomatik seçili gelmesi.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Çoklu öğrenme stili üretiminde arşiv ve rapor sayımının düzeltilmesi:** Aynı anda birden fazla öğrenme stili için CPR üretilip tek PDF olarak arşivlendiğinde, yalnızca son stilin değil arşivlenen tüm stillerin raporlarda "arşivlendi" olarak sayılması.
  - **Yapılan işlem:** _Henüz yapılmadı._

### 1.3. Performans ve Proje Temizliği

- [ ] **Veritabanı hızlandırıcılarının (indekslerin) eklenmesi:** Kayıt sayısı arttıkça raporların, ürün listesinin ve CPR arşivinin yavaşlamaması için veritabanında gerekli arama hızlandırıcılarının tanımlanması.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Tarayıcı sekme başlığı ve dil bilgisinin düzeltilmesi:** Tarayıcı sekmesinde görünen varsayılan `Create Next App` başlığının ve sayfa dil tanımının `FAST AI` ve Türkçe olarak güncellenmesi.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Ana ekrana ekleme (uygulama gibi kullanma) ve gereksiz dış yüklemelerin düzenlenmesi:** Eksik olan ana ekrana ekleme yapılandırmasının tamamlanması (veya kullanılmayacaksa kaldırılması) ve zaten sistemde yüklü olan PDF/grafik araçlarının internetten ikinci kez indirilmesinin durdurulması.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Kullanılmayan eski yedeklerin ve açık şifre notlarının temizlenmesi:** Repodaki eski yedek klasörünün (`backup_05042026`) ve artık kullanılmayan eski "Temel CPR" dosyalarının temizlenmesi; yerel klasördeki açık anahtar notlarının güvenli şekilde kaldırılması.
  - **Yapılan işlem:** _Henüz yapılmadı._

---

## 2. Tutarlılık ve Geleceğe Dönük Risk İyileştirmeleri

- [ ] **Yapay zekâ yönergesindeki tüm şablon etiketlerinin eksiksiz doldurulması:** Ürün, şikâyet, özellikler, kullanım şekli, pozoloji, problem ve rakip bilgilerinin yönergede yalnızca ilk geçtiği yerde değil, alt kurallardaki tüm tekrar noktalarında da gerçek verilerle değiştirilmesi.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Telefon numarası tekillik kuralının uyumlu hâle getirilmesi:** Bir telefon numarasının sistem genelinde tekil mi yoksa firma bazında ayrı mı olacağı kuralının veritabanı ve giriş ekranı arasında birebir uyumlu hâle getirilmesi.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Hasta şikâyeti ve problem eşleşmesinin sıra numarasına bağlanması:** İleride herhangi bir şikâyet veya problem satırı pasife alındığında kayma yaşanmaması için eşleştirmenin liste sırası yerine doğrudan kayıt sıra numarası üzerinden yapılması.
  - **Yapılan işlem:** _Henüz yapılmadı._

---

## 3. Tasarım Kararı Sonrası Uygulanacak Gelişim Alanları

- [ ] **Rakip ve ürün doz bilgilerinin yapay zekâ kullanım sınırının netleştirilmesi:** Yapay zekânın kendi bilgisinden rakip doz/mg karşılaştırması eklemesinin korunup korunmayacağının veya yalnızca girilen onaylı ürün bilgileriyle sınırlandırılıp sınırlandırılmayacağının kararlaştırılıp uygulanması.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Raporlarda bugünkü çalışmaların gösterim kuralı:** Günlük, haftalık ve aylık raporların bir önceki gün sonunda mı biteceği yoksa aynı gün yapılan üretimleri anlık olarak kapsayıp kapsamayacağının kararlaştırılıp uygulanması.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **Sosyal Stil Testi sonucunun kullanıcı hesabına kalıcı kaydedilmesi:** Sosyal Stil Testi sonucunun yalnız kullanılan cihazın hafızasında kalmak yerine veritabanındaki kullanıcı kaydına yazılarak her cihazda korunması.
  - **Yapılan işlem:** _Henüz yapılmadı._

- [ ] **PDF çıktısı ve arşiv kaydının içerik kapsamı:** İndirilen PDF belgesinde ve arşivde Tedavi Alanı açık adının, girilen rakip ürün bilgisinin, Sosyal Stil sonucunun ve Konfor Alanı analizinin yer alıp almayacağının belirlenip uygulanması.
  - **Yapılan işlem:** _Henüz yapılmadı._
