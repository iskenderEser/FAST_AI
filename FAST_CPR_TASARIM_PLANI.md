# FAST AI — Adım Adım Ortak Tasarım Geliştirme Planı

**Oluşturulma Tarihi:** 17 Aralık 2026  
**Proje Dizini:** `/Users/iskendereser/Desktop/fast-cpr`

> **Çalışma ve Takip Kuralları:**
> 1. Bu plandaki maddeler **sırayla, adım adım** uygulanır.
> 2. Hiçbir adımda kullanıcı onayı alınmadan kod veya stil değişikliği yapılmaz.
> 3. Tamamlanan her maddenin başındaki `- [ ]` kutusu `- [x] ✅` olarak güncellenir ve hemen altındaki **`Yapılan işlem:`** satırına yapılan çalışma 1–2 cümleyle yazılır.
> 4. Her adım tamamlandığında kısa açıklama sunulur ve **bir sonraki adım için onay istenir**.

---

## Adım 1 — Tek Ortak Tasarım Sistemi (Token ve Ortak UI Bileşenleri)

Amaç: Projedeki 3 farklı stil dilini (`app/globals.css`, `app/theme.css` ve kartlardaki sabit renkli `inline style` tanımları) tek bir tutarlı tasarım standardında toplamak.

- [x] ✅ **1.1. Ortak tasarım değişkenlerinin (token) tek merkezde toplanması:** Renk, kenarlık, yazı boyutu, köşe yuvarlaklığı ve boşluk değerlerinin tek merkezde standartlaştırılması (`app/theme.css` / `app/globals.css`).
  - **Yapılan işlem:** `app/globals.css` içine gömülü olan tüm `:root` tasarım değişkenleri ve yeni standart form/yüzey/tipografi tokenları tek merkez olarak `app/theme.css` dosyasında toplandı. `app/globals.css` içindeki `body { font-family: var(--senas); }` yazım hatası `var(--sans)` olarak düzeltilip `layout.tsx`'teki Geist yazı tipine bağlandı.

- [x] ✅ **1.2. Ortak temel form bileşenlerinin oluşturulması (`app/components/ui/`):** Temsilci ekranı ile Yönetici/Admin panelinde aynı görünümü verecek ortak `FormField`, `TextInput` ve `ReadonlyField` bileşenlerinin hazırlanması.
  - **Yapılan işlem:** `app/components/ui/` altında merkezi tokenlara bağlı `FormField.jsx`, `TextInput.jsx` (`TextInput` + `TextArea`) ve `ReadonlyField.jsx` bileşenleri ile `app/globals.css` içinde ortak `.ui-*` form sınıfları oluşturuldu.

- [x] ✅ **1.3. Inline stillerin ortak bileşenlere taşınması:** `app/components/cards/Kart3TedaviUrun.jsx` ve diğer kartlardaki sabit `style={{ ... }}` bloklarının ortak tasarım sınıfı ve bileşenlerine geçirilmesi.
  - **Yapılan işlem:** `Kart3TedaviUrun.jsx` içindeki tüm sabit inline stil blokları kaldırılıp ortak `FormField`, `TextInput`, `ReadonlyField` bileşenleri ile `globals.css`'teki merkezi tokenlı `.ui-*` ve `.kart3-*` sınıflarına taşındı; diğer tüm kartların (`Kart1`, `Kart2`, `Kart5`) halihazırda inline stil içermediği doğrulandı.

---

## Adım 2 — Tüm Listeler İçin Ortak "Aranabilir Dökülen Liste" (Combobox)

Amaç: Tarayıcının ham `<select>` kutusu yerine, tüm cihazlarda aynı görünen ve yazarak anında filtreleme yapılabilen tek bir ortak dökülen liste bileşeni kullanmak.

- [x] ✅ **2.1. Ortak `SearchableSelect` bileşeninin geliştirilmesi (`app/components/ui/SearchableSelect.jsx`):** Grup başlığı (`grup`), anlık Türkçe uyumlu arama/filtreleme, klavye navigasyonu (`↑`, `↓`, `Enter`, `Esc`), temizleme ve mevcut eski değeri koruma destekli ortak bileşenin hazırlanması.
  - **Yapılan işlem:** `lib/searchableSelectUtils.js` (Türkçe karakter uyumlu arama/filtreleme, gruplama ve eski kayıt koruma) ile `app/components/ui/SearchableSelect.jsx` (portal konumlandırma, klavye navigasyonu, temizleme) bileşeni ve `globals.css` içinde `.ui-combo*` stilleri oluşturuldu.

- [x] ✅ **2.2. Temsilci ekranı listelerinin yeni bileşene bağlanması:** `app/components/cards/Kart3TedaviUrun.jsx` içindeki **Ürün Seçiniz**, **Hasta Şikayeti** ve **Rakip Farmasötik Form (151 HL7)** alanlarının ortak aranabilir dökülen listeye geçirilmesi.
  - **Yapılan işlem:** `Kart3TedaviUrun.jsx` içindeki **Ürün Seçiniz**, **Hasta Şikayeti** ve 7 gruplu 151 maddelik **Rakip Farmasötik Form** alanları ortak `SearchableSelect` bileşenine bağlandı; farmasötik form araması Türkçe ad, İngilizce HL7 adı ve kod üzerinden eşleşecek şekilde ayarlandı.

- [x] ✅ **2.3. Yönetici / Admin paneli listelerinin yeni bileşene bağlanması:** `app/admin/Urunler.jsx` içindeki **Firma**, **ATC Kodu (91 kayıt)** ve **Farmasötik Form (151 HL7)** seçicilerinin aynı ortak aranabilir dökülen listeye geçirilmesi.
  - **Yapılan işlem:** `Urunler.jsx` içindeki **Firma**, **ATC Kodu (91 kayıt)** ve 151 maddelik **Farmasötik Form** alanları ortak `SearchableSelect` bileşenine bağlandı; modal içinde `Esc` tuşunun önce yalnızca açık listeyi kapatması ve mevcut eski form değerlerinin korunması sağlandı.

---

## Adım 3 — Mobil ve Saha Kullanımına Uygun Responsive Grid

Amaç: Sahada telefon ve tablet kullanan temsilciler ile masaüstü kullanıcıları için ekranların bozulmadan, taşmadan ve sıkışmadan görünmesini sağlamak.

- [x] ✅ **3.1. Ürün ve Rakip 3 sütunlu alanlarının responsive hâle getirilmesi:** `Kart3TedaviUrun.jsx` içindeki sabit inline 3 sütunlu blokların (`Tedavi Alanı | Kullanım Şekli | Pozoloji` ve `Ürün Adı | Etken Madde | Farmasötik Form`) masaüstünde 3 sütun yan yana, dar/mobil ekranlarda otomatik tek sütun alt alta dizilecek ortak CSS grid sınıfına alınması.
  - **Yapılan işlem:** `Kart3TedaviUrun.jsx` içindeki her iki 3 sütunlu blok ortak `.kart3-grid3` responsive grid sınıfına bağlanarak masaüstünde 3 sütun yan yana, `600px` altındaki mobil ekranlarda otomatik tek sütun alt alta dizilecek şekilde doğrulandı.

- [x] ✅ **3.2. Yönetici / Admin tabloları ve üst çubuğun mobil uyumu:** `AdminContent.jsx`, `Urunler.jsx`, `Kullanicilar.jsx`, `Firmalar.jsx` ve `Raporlar.jsx` görünümlerinin dar ekranlarda yatay taşma veya düğme kırılması yapmayacak şekilde düzenlenmesi.
  - **Yapılan işlem:** Tüm yönetim ve rapor tabloları yatay kaydırmalı `.admin-table-wrap` içine alındı; `AdminContent` sekmeleri taşmasız yatay kaydırmaya, üst çubuk ve rapor metrik/kart ızgaraları mobil/tablet kırılım noktalarına (`768px` / `480px`) uyumlu hâle getirildi.

---

## Adım 4 — Tarayıcı `alert()` Pencereleri Yerine Ortak Bildirim (Toast) ve Modal

Amaç: Tarayıcının ham `window.alert` / `window.confirm` pencerelerini tamamen kaldırıp, tüm uygulama genelinde kurumsal ve kesintisiz bildirim deneyimi sağlamak.

- [x] ✅ **4.1. Ortak Toast bildirim bileşeni ve sağlayıcısının eklenmesi:** Başarı, uyarı ve hata mesajları için otomatik kapanan ortak `Toast` yapısının (`app/components/ui/Toast.jsx` + global context) eklenmesi.
  - **Yapılan işlem:** Portal tabanlı, otomatik kapanan ve 4 durum destekli (`success`, `warning`, `error`, `info`) `ToastProvider` / `useToast` bileşeni (`app/components/ui/Toast.jsx`) oluşturularak `app/client.js` üzerinden tüm uygulamaya bağlandı.

- [x] ✅ **4.2. Mevcut `alert()` çağrılarının ortak bildirim yapısına geçirilmesi:** Başta `app/components/cards/Kart5StilCPR/hooks/useStyleCPR.js` olmak üzere uygulama genelindeki tüm tarayıcı `alert()` çağrılarının tespit edilip ortak `Toast` / `Modal` yapısına dönüştürülmesi.
  - **Yapılan işlem:** `useStyleCPR.js` (4 `alert`), `S4Survey.jsx` (1 `alert`) ve yönetim ekranlarındaki bildirimler ortak `Toast` yapısına; `PDFStock.jsx` içindeki silme `confirm()` penceresi ise ortak `Modal` teyidine taşındı.

---

## Adım 5 — Kurumsal İkon ve Etiket Standardı

Amaç: İşletim sistemine göre farklı görünen emojiler yerine tek tip kurumsal vektör ikonlara geçmek ve ekranlar arasındaki alan adı tutarsızlıklarını gidermek.

- [x] ✅ **5.1. Kurumsal vektör ikon setine geçiş (`lucide-react`):** `MainContent.jsx`, `AdminContent.jsx`, `Urunler.jsx` ve ilgili kart/bildirim metinlerindeki emojilerin (`🧠`, `🏢`, `👥`, `💊`, `📊`, `🤖`, `⚠️`, `✅`, `❌`) tek tip kurumsal ikonlarla değiştirilmesi.
  - **Yapılan işlem:** `lucide-react` paketi kurularak giriş, temsilci, yönetici/admin, arşiv, rapor, anket ve tüm kart ekranlarındaki emojiler tek tip kurumsal vektör ikonlarla değiştirildi.

- [x] ✅ **5.2. Ekranlar arası etiket birliğinin sağlanması:** Temsilci ekranındaki `Kullanım Şekli` etiketinin Yönetici/Admin paneli ve Rakip alanıyla uyumlu olacak şekilde **`Farmasötik Form`** standardına alınması ve tüm ekran etiketlerinin son kontrolü.
  - **Yapılan işlem:** `Kart3TedaviUrun.jsx` ürün detay kartındaki `Kullanım Şekli` etiketi ve `Urunler.jsx` tablo başlığındaki `Kullanım` etiketi tüm ekranlarda tutarlı olacak şekilde **`Farmasötik Form`** olarak standartlaştırıldı.
