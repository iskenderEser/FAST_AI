'use client';

import { useState, useEffect } from 'react';
import {
  LogIn,
  ArrowLeft,
  ChevronRight,
  Mic,
  FileCheck2,
  Compass,
  Users,
  Sparkles,
  Activity,
  ShieldCheck,
  X,
} from 'lucide-react';

const MODAL_CONTENT = {
  model: {
    title: 'F.A.S.T. Tanıtım Modeli Mimarisi',
    paragraphs: [
      {
        lead: '1. CCS (Compatible Communication Skills — Uyumlu İletişim Becerileri):',
        body: 'Davranışları ve özelliklerini tanımlama (Learn), S4 ile baskın stili ölçme (Measure) ve Konfor Alanı esnekliğiyle karşınızdakinin davranışlarına uyumlanma (Attune).',
      },
      {
        lead: '2. ROSS (Result-Oriented Sales Steps — Sonuç Odaklı Satış Adımları):',
        body: 'Kısa ve uzun süreli bellek kodlaması (ENCODE) ve beynin karar sırasına uygun Claim → Proposition → Recommendation (C·P·R) yapısı.',
      },
      {
        lead: '3. A-ROSS (Adaptive Result-Oriented Sales Steps — Uyumlanmış Sonuç Odaklı Satış Adımları):',
        body: 'Bilgiyi algılama ve işleme boyutlarına göre 4 öğrenme stiline (Activist, Reflector, Theorist, Pragmatist) özel CPR kararı.',
      },
    ],
  },
  terms: {
    title: 'FAST-AI Platform Kullanım Koşulları',
    paragraphs: [
      {
        lead: 'Kurumsal Erişim ve Kullanım:',
        body: 'FAST-AI, yetkilendirilmiş kurumsal erişim kodu ve kayıtlı kullanıcı doğrulamasıyla yalnızca sağlık sektöründeki kurumsal saha ve yönetim ekiplerinin mesleki hazırlık süreçleri için sunulur.',
      },
      {
        lead: 'Bilimsel ve Regülatif Çerçeve:',
        body: 'Platformda üretilen tanıtım söylemleri, tanımlı beşeri ilaç KÜB verileri ile TEG ve Tıbbi Cihaz resmi ürün/kullanım kılavuzu (IFU) içeriklerine dayanır; tıbbi tanı veya tedavi tavsiyesi yerine geçmez.',
      },
      {
        lead: 'Fikri Mülkiyet:',
        body: 'F.A.S.T. (Focused and Adaptive Selling Technique) metodolojisi, eğitim modelleri ve FAST-AI yazılım altyapısına ait tüm haklar saklıdır.',
      },
    ],
  },
  kvkk: {
    title: 'KVKK Aydınlatma Metni',
    paragraphs: [
      {
        lead: 'Veri Sorumlusu ve İşleme Amacı:',
        body: '6698 sayılı Kişisel Verilerin Korunması Kanunu kapsamında; kurumsal kullanıcı doğrulaması (cep telefonu ve erişim kaydı) ile platform içi çalışma arşiviniz yalnızca hizmetin güvenli sunulması ve kurumsal raporlama amacıyla işlenir.',
      },
      {
        lead: 'Veri Güvenliği ve Aktarım:',
        body: 'Verileriniz şifreli altyapıda saklanır; yasal yükümlülükler ve hizmetin teknik ifası dışında üçüncü kişilerle paylaşılmaz.',
      },
      {
        lead: 'Haklarınız:',
        body: 'KVKK’nın 11. maddesi kapsamındaki bilgi talep etme, düzeltme ve silme haklarınız için kurumsal yöneticiniz veya Mill Danışmanlık üzerinden başvuruda bulunabilirsiniz.',
      },
    ],
  },
};

export default function WelcomePage({ onGoToLogin }) {
  const [activeModal, setActiveModal] = useState(null);

  useEffect(() => {
    if (!activeModal) return;
    const handleKey = (e) => {
      if (e.key === 'Escape') setActiveModal(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeModal]);

  const modalData = activeModal ? MODAL_CONTENT[activeModal] : null;

  return (
    <div id="top" className="fast-welcome-page">
      {/* ÜST GEZİNME ÇUBUĞU */}
      <header className="fast-welcome-header" aria-label="Karşılama gezinmesi">
        <div className="fast-welcome-container fast-welcome-header__inner">
          <a href="#top" className="fast-welcome-brand">
            <img
              src="/fast/fast_ai_logo.svg"
              alt="FAST-AI"
              className="fast-welcome-brand__logo"
            />
            <span className="fast-welcome-brand__divider" aria-hidden="true" />
            <span className="fast-welcome-brand__tagline">
              Focused and Adaptive Selling Technique
            </span>
          </a>

          <nav className="fast-welcome-nav">
            <div className="fast-welcome-nav__links">
              <a href="#felsefe" className="fast-welcome-nav__link">
                FAST Felsefesi
              </a>
              <a href="#fast-ai" className="fast-welcome-nav__link">
                FAST-AI Nedir?
              </a>
              <a href="#yarari" className="fast-welcome-nav__link">
                Yararı Nedir?
              </a>
              <a href="#nasil-kullanilir" className="fast-welcome-nav__link">
                Nasıl Kullanılır?
              </a>
              <a href="/" className="fast-welcome-nav__link fast-welcome-nav__link--mill">
                Mill
              </a>
            </div>
            <div className="fast-welcome-nav__actions">
              <a href="/" className="fast-welcome-mill-mobile" aria-label="Mill ana sayfası">
                Mill
              </a>
              <button
                type="button"
                className="fast-welcome-login-btn"
                onClick={onGoToLogin}
              >
                <LogIn size={15} aria-hidden="true" />
                <span>Giriş</span>
              </button>
            </div>
          </nav>
        </div>
      </header>

      {/* HERO (KAPAK) */}
      <section className="fast-welcome-hero">
        <img
          src="/fast/fast_fingerprint_watermark.svg"
          alt=""
          aria-hidden="true"
          className="fast-welcome-hero__watermark"
        />
        <div className="fast-welcome-container fast-welcome-hero__inner">
          <div className="fast-welcome-hero__top">
            <span className="fast-welcome-eyebrow">
              <span className="fast-welcome-eyebrow__dot" aria-hidden="true" />
              <span>YENİ NESİL TANITIM ASİSTANI</span>
            </span>
            <button
              type="button"
              className="fast-welcome-model-pill"
              onClick={() => setActiveModal('model')}
            >
              <span>F.A.S.T. MODEL MİMARİSİ (CCS · ROSS · A-ROSS)</span>
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>

          <h1 className="fast-welcome-hero__h1">
            İnsanın yetkinliği, <strong>teknolojinin gücüyle</strong> buluşuyor.
          </h1>

          <p className="fast-welcome-hero__lead">
            Tıbbi tanıtımda her paydaş farklı iletişim kurar, farklı hatırlar ve farklı öğrenir.{' '}
            <strong>FAST-AI</strong>, sahadaki iletişim uyumunu ve öğrenme stillerine özel{' '}
            <strong>C·P·R</strong> kurgusunu kanıta dayalı ürün verisiyle birleştirir.
          </p>

          <div className="fast-welcome-scopes">
            <span className="fast-welcome-scope-chip">
              <i aria-hidden="true" />
              Beşeri İlaçlar
            </span>
            <span className="fast-welcome-scope-chip">
              <i aria-hidden="true" />
              Takviye Edici Gıdalar (TEG)
            </span>
            <span className="fast-welcome-scope-chip">
              <i aria-hidden="true" />
              Tıbbi Cihazlar
            </span>
          </div>
        </div>
      </section>

      {/* 1. SORU: FAST'İN FELSEFESİ NEDİR? */}
      <section id="felsefe" className="fast-welcome-section">
        <div className="fast-welcome-container">
          <div className="fast-welcome-section__head">
            <span className="fast-welcome-eyebrow">01 · MODELİN TEMELİ</span>
            <h2 className="fast-welcome-section__h2">
              FAST’in felsefesi <span>nedir?</span>
            </h2>
            <p className="fast-welcome-section__sub">
              <strong>Focused and Adaptive Selling Technique (F.A.S.T.)</strong>, tek tip ürün
              anlatımı yerine karşınızdakinin davranışına ve öğrenme biçimine uyumlanmayı esas alır.
              Üç bilimsel sütun üzerinde yükselir:
            </p>
            <div className="fast-welcome-quote">
              <span>“İlişkini geliştir, satışını geliştir.”</span>
            </div>
          </div>

          <div className="fast-welcome-pillars">
            <article className="fast-welcome-pillar">
              <div className="fast-welcome-pillar__top">
                <span className="fast-welcome-pillar__code">CCS</span>
                <span className="fast-welcome-pillar__en">Compatible Communication Skills</span>
              </div>
              <h3 className="fast-welcome-pillar__title">Uyumlu İletişim Becerileri</h3>
              <p className="fast-welcome-pillar__desc">
                İletişim karşılıklıdır; uyumlu iletişim ise karşımızdakinin sözlü ve sözsüz
                davranışlarına göre kendi iletişim tarzımızı esnetebilme becerisidir. Konfor
                alanındaki farkları yöneterek iletişim bariyerini kaldırır.
              </p>
              <div className="fast-welcome-pillar__meta">
                <span className="fast-welcome-pillar__tag">8 Davranış Boyutu</span>
                <span className="fast-welcome-pillar__tag">Konfor Alanı Uyumu</span>
              </div>
            </article>

            <article className="fast-welcome-pillar">
              <div className="fast-welcome-pillar__top">
                <span className="fast-welcome-pillar__code fast-welcome-pillar__code--red">
                  ROSS
                </span>
                <span className="fast-welcome-pillar__en">Result-Oriented Sales Steps</span>
              </div>
              <h3 className="fast-welcome-pillar__title">Sonuç Odaklı Satış Adımları</h3>
              <p className="fast-welcome-pillar__desc">
                Tanıtımın değeri, görüşme bittikten sonra <strong>hatırlanabilmesiyle</strong>{' '}
                ölçülür. Belleğin kodlama yapısına ve beynin karar sırasına uygun{' '}
                <strong>Claim · Proposition · Recommendation</strong> akışıyla kalıcı mesaj kurar.
              </p>
              <div className="fast-welcome-pillar__meta">
                <span className="fast-welcome-pillar__tag">ENCODE &amp; Bellek</span>
                <span className="fast-welcome-pillar__tag">C · P · R Yapısı</span>
              </div>
            </article>

            <article className="fast-welcome-pillar">
              <div className="fast-welcome-pillar__top">
                <span className="fast-welcome-pillar__code">A-ROSS</span>
                <span className="fast-welcome-pillar__en">
                  Adaptive Result-Oriented Sales Steps
                </span>
              </div>
              <h3 className="fast-welcome-pillar__title">Öğrenme Stiline Uyumlanmış Tanıtım</h3>
              <p className="fast-welcome-pillar__desc">
                Bilgiyi algılama ve işleme biçimi kişiden kişiye değişir. Aynı klinik ya da ürün
                gerçeği; <em>Activist, Reflector, Theorist</em> ve <em>Pragmatist</em> öğrenme
                stillerinde dört farklı karar diliyle karşılık bulur.
              </p>
              <div className="fast-welcome-pillar__meta">
                <span className="fast-welcome-pillar__tag">Kolb &amp; Honey-Mumford</span>
                <span className="fast-welcome-pillar__tag">4 Öğrenme Stili</span>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 2. SORU: FAST-AI NEDİR? */}
      <section id="fast-ai" className="fast-welcome-section fast-welcome-section--alt">
        <div className="fast-welcome-container">
          <div className="fast-welcome-section__head">
            <span className="fast-welcome-eyebrow">02 · PLATFORM TANIMI</span>
            <h2 className="fast-welcome-section__h2">
              FAST-AI <span>nedir?</span>
            </h2>
            <p className="fast-welcome-section__sub">
              F.A.S.T. metodolojisini yapay zekâ ve doğrulanmış ürün kütüphanesiyle birleştiren;
              Tıbbi Tanıtım Temsilcilerinin ziyaret öncesi hazırlık ve söylem geliştirme
              asistanıdır.
            </p>
          </div>

          <div className="fast-welcome-bridge">
            <div className="fast-welcome-bridge__points">
              <div className="fast-welcome-bridge__item">
                <div className="fast-welcome-bridge__ico">
                  <Mic size={18} aria-hidden="true" />
                </div>
                <div>
                  <h4>Saha Gerçeğine Uygun Konuşma Dili</h4>
                  <p>
                    Kitabi metinler üretmez; hekim ve eczane görüşmelerinin doğal akışına uygun,
                    yalın ve doğrudan söylenebilir tanıtım cümleleri kurar.
                  </p>
                </div>
              </div>

              <div className="fast-welcome-bridge__item">
                <div className="fast-welcome-bridge__ico">
                  <FileCheck2 size={18} aria-hidden="true" />
                </div>
                <div>
                  <h4>Resmi KÜB ve IFU Sadakati</h4>
                  <p>
                    Beşeri ilaçlarda onaylı KÜB verisine, TEG ve Tıbbi Cihazlarda resmi kullanım
                    kılavuzu (IFU) ve içerik sınırlarına sadık kalarak güvenli içerik üretir.
                  </p>
                </div>
              </div>

              <div className="fast-welcome-bridge__item">
                <div className="fast-welcome-bridge__ico">
                  <Compass size={18} aria-hidden="true" />
                </div>
                <div>
                  <h4>Tek Ürün, Dört Farklı Öğrenme Stili</h4>
                  <p>
                    Seçilen ürün, hasta ihtiyacı ve rakip bağlamını dört öğrenme stilinin karar
                    filtresine göre ayrı ayrı yapılandırır.
                  </p>
                </div>
              </div>
            </div>

            <div className="fast-welcome-styles-matrix" aria-label="4 Öğrenme Stili Karşılığı">
              <div className="fast-welcome-style-tile">
                <div className="fast-welcome-style-tile__head">
                  <span className="fast-welcome-style-tile__name">Activist</span>
                  <span className="fast-welcome-style-tile__tr">Değişimci</span>
                </div>
                <p className="fast-welcome-style-tile__desc">
                  Hızlı giriş, dinamik aksiyon ve günlük pratikte anında karşılık bulan net etki.
                </p>
              </div>
              <div className="fast-welcome-style-tile">
                <div className="fast-welcome-style-tile__head">
                  <span className="fast-welcome-style-tile__name">Reflector</span>
                  <span className="fast-welcome-style-tile__tr">Yansıtıcı</span>
                </div>
                <p className="fast-welcome-style-tile__desc">
                  Gözlem, güven profili, çok yönlü değerlendirme ve karar baskısı kurmayan sakin
                  dil.
                </p>
              </div>
              <div className="fast-welcome-style-tile">
                <div className="fast-welcome-style-tile__head">
                  <span className="fast-welcome-style-tile__name">Theorist</span>
                  <span className="fast-welcome-style-tile__tr">Kuramcı</span>
                </div>
                <p className="fast-welcome-style-tile__desc">
                  Etki mekanizması, bilimsel dayanak ve tutarlı neden-sonuç kurgusu.
                </p>
              </div>
              <div className="fast-welcome-style-tile">
                <div className="fast-welcome-style-tile__head">
                  <span className="fast-welcome-style-tile__name">Pragmatist</span>
                  <span className="fast-welcome-style-tile__tr">Uygulayıcı</span>
                </div>
                <p className="fast-welcome-style-tile__desc">
                  “Sahada işe yarar mı?” sorusuna yanıt veren somut uygulama ve hasta uyumu
                  kolaylığı.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. SORU: KULLANILIRSA YARARI NEDİR? */}
      <section id="yarari" className="fast-welcome-section">
        <div className="fast-welcome-container">
          <div className="fast-welcome-section__head">
            <span className="fast-welcome-eyebrow">03 · DEĞER ÖNERİSİ</span>
            <h2 className="fast-welcome-section__h2">
              Kullanılırsa yararı <span>nedir?</span>
            </h2>
            <p className="fast-welcome-section__sub">
              Ziyaret hazırlığını kişisel doğaçlamaya bırakmadan; iletişim uyumu, bellek kalıcılığı
              ve kurumsal mesaj tutarlılığını aynı potada buluşturur.
            </p>
          </div>

          <div className="fast-welcome-benefits">
            <div className="fast-welcome-benefit">
              <div className="fast-welcome-benefit__head">
                <span className="fast-welcome-benefit__badge">
                  <Users size={15} aria-hidden="true" />
                </span>
                <h3 className="fast-welcome-benefit__title">
                  Görüşmede İletişim Direncini Azaltır
                </h3>
              </div>
              <p className="fast-welcome-benefit__text">
                Ziyaret öncesinde kendi davranış profiliniz ile karşınızdakinin profili arasındaki
                farkları görünür kılar; hangi davranışları esneterek uyumlu iletişim kuracağınızı
                somutlaştırır.
              </p>
            </div>

            <div className="fast-welcome-benefit">
              <div className="fast-welcome-benefit__head">
                <span className="fast-welcome-benefit__badge">
                  <Sparkles size={15} aria-hidden="true" />
                </span>
                <h3 className="fast-welcome-benefit__title">
                  Mesajın Bellekte Kalıcılığını Artırır
                </h3>
              </div>
              <p className="fast-welcome-benefit__text">
                Dağınık özellik sıralamak yerine; problemi tanımlayan (<strong>Claim</strong>),
                rekabetçi çözümü ve faydayı kuran (<strong>Proposition</strong>) ve kabulü ölçen (
                <strong>Recommendation</strong>) net bir iz bırakır.
              </p>
            </div>

            <div className="fast-welcome-benefit">
              <div className="fast-welcome-benefit__head">
                <span className="fast-welcome-benefit__badge">
                  <Activity size={15} aria-hidden="true" />
                </span>
                <h3 className="fast-welcome-benefit__title">
                  Ziyaret Hazırlığını Saniyelere İndirir
                </h3>
              </div>
              <p className="fast-welcome-benefit__text">
                Semptom, hasta ihtiyacı ve rakip ürün bağlamına göre kişiselleştirilmiş söylemleri
                hızla üreterek temsilcinin sahada hazırlıklı ve özgüvenli olmasını destekler.
              </p>
            </div>

            <div className="fast-welcome-benefit">
              <div className="fast-welcome-benefit__head">
                <span className="fast-welcome-benefit__badge">
                  <ShieldCheck size={15} aria-hidden="true" />
                </span>
                <h3 className="fast-welcome-benefit__title">
                  Saha Ekiplerinde Ortak ve Ölçülebilir Dil Kurar
                </h3>
              </div>
              <p className="fast-welcome-benefit__text">
                Eğitimde öğrenilen F.A.S.T. metodolojisinin günlük saha pratiğine taşınmasını
                sağlar; arşivlenen CPR çıktılarıyla gelişimin sürekliliğini korur.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. SORU: NASIL KULLANILIR? */}
      <section id="nasil-kullanilir" className="fast-welcome-section fast-welcome-section--alt">
        <div className="fast-welcome-container">
          <div className="fast-welcome-section__head">
            <span className="fast-welcome-eyebrow">04 · UYGULAMA AKIŞI</span>
            <h2 className="fast-welcome-section__h2">
              Nasıl <span>kullanılır?</span>
            </h2>
            <p className="fast-welcome-section__sub">
              Her ziyaret öncesinde dört yalın adımda davranış uyumunuzu analiz eder ve öğrenme
              stiline özel tanıtım söyleminizi oluşturursunuz.
            </p>
          </div>

          <div className="fast-welcome-steps">
            <div className="fast-welcome-step">
              <div className="fast-welcome-step__num">ADIM 01</div>
              <h3 className="fast-welcome-step__title">Konfor Alanı</h3>
              <p className="fast-welcome-step__desc">
                Karşınızdakinin gözlemlediğiniz davranışlarıyla kendi davranışlarınızı işaretleyin;
                uyumlu yönlerinizi ve uyumlanma fırsatlarınızı görün.
              </p>
            </div>

            <div className="fast-welcome-step">
              <div className="fast-welcome-step__num">ADIM 02</div>
              <h3 className="fast-welcome-step__title">Öğrenme Stili</h3>
              <p className="fast-welcome-step__desc">
                Görüşeceğiniz kişinin öğrenme stilini doğrudan seçin ya da <strong>LSA</strong>{' '}
                (Öğrenme Stili Değerlendirmesi) aracılığıyla belirleyin.
              </p>
            </div>

            <div className="fast-welcome-step">
              <div className="fast-welcome-step__num">ADIM 03</div>
              <h3 className="fast-welcome-step__title">Tanıtım İçeriği</h3>
              <p className="fast-welcome-step__desc">
                Beşeri İlaç veya TEG &amp; Tıbbi Cihaz akışında tanıtım yapmak istediğiniz ürünü,
                hasta şikâyetini/ihtiyacını ve rakip ürünü seçin.
              </p>
            </div>

            <div className="fast-welcome-step">
              <div className="fast-welcome-step__num">ADIM 04</div>
              <h3 className="fast-welcome-step__title">Stile Özel CPR</h3>
              <p className="fast-welcome-step__desc">
                Seçtiğiniz öğrenme stillerine göre üretilen <strong>C·P·R</strong> söylemlerinizi
                inceleyin, sesli dinleyin veya CPR arşivinize kaydedin.
              </p>
            </div>
          </div>

          <div className="fast-welcome-cpr-strip" aria-label="CPR Açılımı">
            <div className="fast-welcome-cpr-cell">
              <div className="fast-welcome-cpr-letter">C</div>
              <div className="fast-welcome-cpr-copy">
                <strong>Claim · Problem ve Etki</strong>
                <p>
                  Hastalığın veya ihtiyacın yarattığı problemi ve günlük yaşama etkisini tanımlar.
                </p>
              </div>
            </div>
            <div className="fast-welcome-cpr-cell">
              <div className="fast-welcome-cpr-letter fast-welcome-cpr-letter--p">P</div>
              <div className="fast-welcome-cpr-copy">
                <strong>Proposition · Üstünlük ve Değer</strong>
                <p>
                  Ürünün rekabette öne çıkan özelliğini ve etkiyi nasıl ortadan kaldırdığını ortaya
                  koyar.
                </p>
              </div>
            </div>
            <div className="fast-welcome-cpr-cell">
              <div className="fast-welcome-cpr-letter fast-welcome-cpr-letter--r">R</div>
              <div className="fast-welcome-cpr-copy">
                <strong>Recommendation · Kabul ve Kapanış</strong>
                <p>
                  Sunulan değerin karşınızdaki tarafından kabul edilip edilmediğini netleştirir.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ALT BİLGİ (Footer) */}
      <footer className="fast-welcome-footer">
        <div className="fast-welcome-container">
          <div className="fast-welcome-footer__top">
            <div className="fast-welcome-brand">
              <img
                src="/fast/fast_ai_logo.svg"
                alt="FAST-AI"
                className="fast-welcome-brand__logo"
              />
              <span className="fast-welcome-brand__divider" aria-hidden="true" />
              <span className="fast-welcome-footer__motto">
                Yeteneğinizi, teknolojiyle birleştirin
              </span>
            </div>
            <div className="fast-welcome-footer__links">
              <button
                type="button"
                className="fast-welcome-footer__link-btn"
                onClick={() => setActiveModal('terms')}
              >
                Kullanım Koşulları
              </button>
              <button
                type="button"
                className="fast-welcome-footer__link-btn"
                onClick={() => setActiveModal('kvkk')}
              >
                KVKK Aydınlatma Metni
              </button>
              <a href="/" className="fast-welcome-footer__mill-link">
                Mill Danışmanlık · İstanbul
              </a>
            </div>
          </div>
          <div className="fast-welcome-footer__bottom">
            <span>
              © 2026 FAST-AI · Focused and Adaptive Selling Technique · Tüm hakları saklıdır.
            </span>
            <span>Beşeri İlaçlar · Takviye Edici Gıdalar · Tıbbi Cihazlar</span>
          </div>
        </div>
      </footer>

      {/* BİLGİ VE YASAL METİN MODALI */}
      {modalData && (
        <div
          className="fast-welcome-modal-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <div className="fast-welcome-modal" role="dialog" aria-modal="true">
            <div className="fast-welcome-modal__head">
              <h3>{modalData.title}</h3>
              <button
                type="button"
                className="fast-welcome-modal__close"
                onClick={() => setActiveModal(null)}
                aria-label="Kapat"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="fast-welcome-modal__body">
              {modalData.paragraphs.map((item, idx) => (
                <p key={idx} style={{ margin: 0 }}>
                  <strong>{item.lead}</strong> {item.body}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
