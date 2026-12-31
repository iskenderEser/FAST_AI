'use client';

import { useState, useEffect, useRef, createRef } from 'react';
import {
  Building2,
  Smartphone,
  Eye,
  EyeOff,
  LogIn,
  CheckCircle2,
  AlertCircle,
  Share,
  MoreVertical,
  ArrowLeft,
  ChevronDown,
  Download,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

// ============================================
// TELEFON MASKELEME YARDIMCISI — (5XX) XXX XX XX
// ============================================

function extractTrPhoneDigits(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('90') && d.length > 10) d = d.slice(2);
  if (d.startsWith('0')) d = d.slice(1);
  return d.slice(0, 10);
}

function formatTrPhoneDisplay(digits) {
  if (!digits) return '';
  if (digits.length <= 3) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  if (digits.length <= 8) return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)} ${digits.slice(6)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8, 10)}`;
}

// ============================================
// OTP VERIFICATION STEP COMPONENT
// ============================================

function OtpVerificationStep({
  phoneDisplay,
  otpValues,
  otpRefs,
  onOtpChange,
  onOtpKeyDown,
  otpTimerDisplay,
  onVerify,
  onBack,
  onResend,
  resendDisabled,
  resendTimeLeft,
  isVerifying,
}) {
  return (
    <div style={{ display: 'grid', gap: '18px' }}>
      <div className="fast-otp-target-box">
        <span className="fast-otp-phone-badge">
          <Smartphone size={15} aria-hidden="true" />
          <span>{phoneDisplay}</span>
        </span>
        <span className="fast-otp-timer-pill">{otpTimerDisplay}</span>
      </div>

      <div className="fast-otp-grid" aria-label="6 haneli doğrulama kodu">
        {otpRefs.map((ref, idx) => (
          <input
            key={idx}
            ref={ref}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={idx === 0 ? 6 : 1}
            placeholder="·"
            className={`fast-otp-cell${otpValues[idx] ? ' is-filled' : ''}`}
            value={otpValues[idx]}
            onChange={e => onOtpChange(idx, e.target.value)}
            onKeyDown={e => onOtpKeyDown(idx, e)}
          />
        ))}
      </div>

      <button
        type="button"
        className="fast-auth-submit"
        onClick={onVerify}
        disabled={isVerifying}
      >
        {isVerifying ? (
          <>
            <Loader2 size={17} className="ui-spin" aria-hidden="true" />
            <span>Doğrulanıyor...</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>Doğrula ve Devam Et</span>
          </>
        )}
      </button>

      <div className="fast-otp-footer-links">
        <button
          type="button"
          className="fast-auth-link-btn"
          onClick={onBack}
          disabled={isVerifying}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Geri Dön</span>
        </button>
        <button
          type="button"
          className="fast-auth-link-btn fast-auth-link-btn--accent"
          onClick={onResend}
          disabled={resendDisabled || isVerifying}
        >
          {resendDisabled ? `Yeniden gönder (${resendTimeLeft}s)` : 'Kodu Yeniden Gönder'}
        </button>
      </div>
    </div>
  );
}

// ============================================
// YALIN PWA KURULUM ŞERİDİ
// ============================================

function PWASection({ deferredPrompt, onInstallClick, platform }) {
  if (deferredPrompt) {
    return (
      <div className="fast-pwa-section">
        <button type="button" className="fast-pwa-direct-link" onClick={onInstallClick}>
          <Download size={15} aria-hidden="true" />
          <span>FAST-AI uygulamasını bu cihaza yükleyin</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fast-pwa-section">
      <details className="fast-pwa-drawer">
        <summary>
          <Download size={15} className="fast-pwa-ico" aria-hidden="true" />
          <span>Telefon veya tablete uygulama olarak ekle</span>
          <ChevronDown size={15} className="fast-pwa-chev" aria-hidden="true" />
        </summary>
        <div className="fast-pwa-plain-hint">
          {(platform === 'ios' || platform === 'other') && (
            <div>
              <strong>iPhone / iPad:</strong> Safari&apos;de Paylaş (
              <Share size={12} className="fast-pwa-inline-ico" aria-hidden="true" />
              ) simgesine dokunup <em>Ana Ekrana Ekle</em>&apos;yi seçin.
            </div>
          )}
          {(platform === 'android' || platform === 'other') && (
            <div>
              <strong>Android:</strong> Chrome menüsünden (
              <MoreVertical size={12} className="fast-pwa-inline-ico" aria-hidden="true" />
              ) <em>Uygulamayı yükle / Ana ekrana ekle</em>&apos;yi seçin.
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

// ============================================
// MESSAGE COMPONENT
// ============================================

function MessageBanner({ message }) {
  if (!message.text) return null;
  const isSuccess = message.type === 'success';

  return (
    <div className={`fast-auth-alert fast-auth-alert--${isSuccess ? 'success' : 'error'}`}>
      {isSuccess ? (
        <CheckCircle2 size={15} aria-hidden="true" />
      ) : (
        <AlertCircle size={15} aria-hidden="true" />
      )}
      <span>{message.text}</span>
    </div>
  );
}

// ============================================
// MAIN LOGIN SCREEN
// ============================================

export default function LoginScreen({ onBackToWelcome }) {
  const { login } = useAuth();

  // Form state (phone saf 10 haneli rakam olarak tutulur)
  const [companyCode, setCompanyCode] = useState('');
  const [phone, setPhone] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // OTP state
  const [otpVisible, setOtpVisible] = useState(false);
  const [otpValues, setOtpValues] = useState(['', '', '', '', '', '']);
  const [otpPhoneDisplay, setOtpPhoneDisplay] = useState('');

  // Timer state
  const [otpTimeLeft, setOtpTimeLeft] = useState(300);
  const [resendTimeLeft, setResendTimeLeft] = useState(60);
  const [resendDisabled, setResendDisabled] = useState(true);

  // Mesaj ve yüklenme state'leri
  const [message, setMessage] = useState({ text: '', type: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Pending auth ref
  const pendingAuth = useRef(null);

  // Timer ref'leri
  const otpTimerRef = useRef(null);
  const resendTimerRef = useRef(null);

  // OTP input ref'leri
  const otpRefs = useRef([...Array(6)].map(() => createRef()));

  // PWA state
  const [showPWABanner, setShowPWABanner] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [platform, setPlatform] = useState('other');

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone ||
      document.referrer.includes('android-app://');
    setShowPWABanner(!isStandalone);

    const ua = window.navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
      setPlatform('ios');
    } else if (/Android/i.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('other');
    }

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  useEffect(() => {
    return () => {
      if (otpTimerRef.current) clearInterval(otpTimerRef.current);
      if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    };
  }, []);

  async function handleInstallPWA() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  }

  // ============================================
  // YARDIMCI FONKSİYONLAR
  // ============================================

  function getDeviceFingerprint() {
    let deviceId = localStorage.getItem('fast_device_id');

    if (!deviceId) {
      deviceId =
        'dev_' +
        crypto.randomUUID().replace(/-/g, '').slice(0, 12);

      localStorage.setItem('fast_device_id', deviceId);
    }

    return deviceId;
  }

  function handlePhoneChange(e) {
    setPhone(extractTrPhoneDigits(e.target.value));
  }

  function showError(msg) {
    setMessage({ text: msg, type: 'error' });
    setTimeout(() => setMessage({ text: '', type: '' }), 4000);
  }

  function showSuccess(msg) {
    setMessage({ text: msg, type: 'success' });
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  }

  // ============================================
  // TIMER FONKSİYONLARI
  // ============================================

  function startOTPTimer() {
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    setOtpTimeLeft(300);
    otpTimerRef.current = setInterval(() => {
      setOtpTimeLeft(prev => {
        if (prev <= 1) { clearInterval(otpTimerRef.current); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  function startResendTimer() {
    if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    setResendDisabled(true);
    setResendTimeLeft(60);
    resendTimerRef.current = setInterval(() => {
      setResendTimeLeft(prev => {
        if (prev <= 1) { clearInterval(resendTimerRef.current); setResendDisabled(false); return 0; }
        return prev - 1;
      });
    }, 1000);
  }

  const otpTimerDisplay = otpTimeLeft === 0
    ? 'Kod süresi doldu!'
    : `Kalan süre · ${String(Math.floor(otpTimeLeft / 60)).padStart(2, '0')}:${String(otpTimeLeft % 60).padStart(2, '0')}`;

  // ============================================
  // OTP INPUT YÖNETİMİ
  // ============================================

  function handleOtpChange(idx, val) {
    const digits = String(val || '').replace(/\D/g, '');
    if (digits.length > 1) {
      const next = [...otpValues];
      for (let i = 0; i < digits.length && idx + i < 6; i++) {
        next[idx + i] = digits[i];
      }
      setOtpValues(next);
      const focusIdx = Math.min(5, idx + digits.length);
      otpRefs.current[focusIdx]?.current?.focus();
      return;
    }
    if (!/^[0-9]?$/.test(digits)) return;
    const newValues = [...otpValues];
    newValues[idx] = digits;
    setOtpValues(newValues);
    if (digits && idx < 5) otpRefs.current[idx + 1].current?.focus();
  }

  function handleOtpKeyDown(idx, e) {
    if (e.key === 'Backspace' && !otpValues[idx] && idx > 0) {
      otpRefs.current[idx - 1].current?.focus();
    }
    if (e.key === 'Enter') {
      handleVerifyCode();
    }
  }

  function resetOtpInputs() {
    setOtpValues(['', '', '', '', '', '']);
  }

  // ============================================
  // GERİ DÖN
  // ============================================

  function handleBackToLogin() {
    setOtpVisible(false);
    resetOtpInputs();
    if (otpTimerRef.current) clearInterval(otpTimerRef.current);
    if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    setOtpTimeLeft(300);
    setResendTimeLeft(60);
    setResendDisabled(true);
  }

  // ============================================
  // GİRİŞ YAP — ROL BAZLI AKIŞ
  // ============================================

  async function handleSendCode() {
    if (isSubmitting) return;
    const company = companyCode.trim();

    if (!company || phone.length !== 10) {
      showError('Lütfen tüm alanları doldurunuz.');
      return;
    }

    const fullPhone = '0' + phone;
    const device_id = getDeviceFingerprint();

    setIsSubmitting(true);
    try {
      const response = await fetch('/fast/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telefon: fullPhone,
          device_id,
          gps_lat: null,
          gps_lon: null,
          otp_code: 'BYPASS'
        })
      });

      const data = await response.json();

      if (!data.success) {
        if (data.otp_required) {
          const displayPhone = `+90 ${formatTrPhoneDisplay(phone)}`;

          let gps_lat = null;
          let gps_lon = null;
          try {
            const pos = await new Promise((res, rej) =>
              navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3000 })
            );
            gps_lat = pos.coords.latitude;
            gps_lon = pos.coords.longitude;
          } catch (e) {}

          const sessionRes = await fetch('/fast/api/auth/check-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telefon: fullPhone, device_id, gps_lat, gps_lon, firma_kodu: company })
          });
          const sessionData = await sessionRes.json();

          if (sessionData.success && sessionData.skip_otp) {
            const verifyRes = await fetch('/fast/api/auth/verify-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                telefon: fullPhone,
                firma_kodu: company,
                device_id,
                gps_lat,
                gps_lon,
                otp_code: 'SESSION_BYPASS'
              })
            });
            const verifyData = await verifyRes.json();
            if (verifyData.success) {
              login(verifyData);
              return;
            }
          }

          setOtpPhoneDisplay(displayPhone);
          pendingAuth.current = { phone: fullPhone, device_id, gps_lat, gps_lon };

          await fetch('/fast/api/auth/send-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ firma_kodu: company, telefon: fullPhone })
          });

          setOtpVisible(true);
          startOTPTimer();
          startResendTimer();
          return;
        }

        showError(data.error || 'Giriş başarısız.');
        return;
      }

      login(data);

    } catch (err) {
      showError('Bir hata oluştu: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  // ============================================
  // YENİDEN KOD GÖNDER
  // ============================================

  async function handleResendCode() {
    const pending = pendingAuth.current;
    if (!pending) return;

    try {
      await fetch('/fast/api/auth/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ firma_kodu: companyCode.trim(), telefon: pending.phone })
      });
      resetOtpInputs();
      startOTPTimer();
      startResendTimer();
      showSuccess('Yeni kod gönderildi.');
    } catch (err) {
      showError('Kod gönderilemedi.');
    }
  }

  // ============================================
  // KODU DOĞRULA
  // ============================================

  async function handleVerifyCode() {
    if (isVerifying) return;
    const code = otpValues.join('');

    if (code.length !== 6) {
      showError('Lütfen 6 haneli kodu giriniz.');
      return;
    }

    const pending = pendingAuth.current;
    if (!pending) {
      showError('Oturum bilgisi kayboldu, tekrar deneyin.');
      return;
    }

    setIsVerifying(true);
    try {
      const response = await fetch('/fast/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          telefon: pending.phone,
          device_id: pending.device_id,
          gps_lat: pending.gps_lat,
          gps_lon: pending.gps_lon,
          otp_code: code
        })
      });

      const data = await response.json();

      if (!data.success) {
        showError(data.error || 'Hatalı kod.');
        resetOtpInputs();
        otpRefs.current[0].current?.focus();
        return;
      }

      login(data);

    } catch (err) {
      showError('Doğrulama hatası: ' + err.message);
    } finally {
      setIsVerifying(false);
    }
  }

  // ============================================
  // RENDER
  // ============================================

  return (
    <div id="loginScreen" className="fast-auth-page">
      <img
        src="/fast/fast_fingerprint_watermark.svg"
        alt=""
        aria-hidden="true"
        className="fast-auth-watermark"
      />

      <div className="fast-auth-shell">
        <section className="fast-auth-card" aria-labelledby="fastAuthHeading">
          <header className="fast-auth-head">
            <div className="fast-auth-brand-row">
              <img
                src="/fast/fast_ai_logo.svg"
                alt="FAST-AI"
                className="fast-auth-logo"
              />
              <span className="fast-auth-badge">
                {otpVisible ? 'SMS Doğrulaması' : 'Güvenli Erişim'}
              </span>
            </div>
            <h1 id="fastAuthHeading" className="fast-auth-title">
              {otpVisible ? 'Doğrulama Kodunu Girin' : 'Tanıtımın Verimliliğini Destekler'}
            </h1>
            {otpVisible && (
              <p className="fast-auth-subtitle">
                Cep telefonunuza gönderilen 6 haneli tek kullanımlık doğrulama kodunu girin.
              </p>
            )}
          </header>

          <div className="fast-auth-body">
            <MessageBanner message={message} />

            {!otpVisible ? (
              <div style={{ display: 'grid', gap: '18px' }}>
                <div className="fast-auth-field">
                  <label htmlFor="loginCompanyCode" className="fast-auth-label">
                    <Building2 size={15} aria-hidden="true" />
                    <span>Firma Erişim Kodu</span>
                  </label>
                  <div className="fast-auth-input-box">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      id="loginCompanyCode"
                      className="fast-auth-input fast-auth-input--secret"
                      placeholder="Firma erişim kodunuzu girin"
                      autoComplete="off"
                      value={companyCode}
                      onChange={e => setCompanyCode(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          document.getElementById('loginPhoneNumber')?.focus();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="fast-auth-eye-btn"
                      title="Göster/Gizle"
                      aria-label="Firma erişim kodunu göster veya gizle"
                      onClick={() => setShowPassword(prev => !prev)}
                    >
                      {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </div>
                </div>

                <div className="fast-auth-field">
                  <label htmlFor="loginPhoneNumber" className="fast-auth-label">
                    <Smartphone size={15} aria-hidden="true" />
                    <span>Kayıtlı Cep Telefonu</span>
                  </label>
                  <div className="fast-auth-input-box">
                    <span className="fast-auth-phone-prefix">+90</span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      id="loginPhoneNumber"
                      className="fast-auth-input fast-auth-input--phone"
                      placeholder="(5XX) XXX XX XX"
                      maxLength={15}
                      autoComplete="tel-national"
                      value={formatTrPhoneDisplay(phone)}
                      onChange={handlePhoneChange}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSendCode();
                        }
                      }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  className="fast-auth-submit"
                  onClick={handleSendCode}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 size={17} className="ui-spin" aria-hidden="true" />
                      <span>Giriş yapılıyor...</span>
                    </>
                  ) : (
                    <>
                      <LogIn size={17} aria-hidden="true" />
                      <span>Giriş Yap</span>
                    </>
                  )}
                </button>
              </div>
            ) : (
              <OtpVerificationStep
                phoneDisplay={otpPhoneDisplay}
                otpValues={otpValues}
                otpRefs={otpRefs.current}
                onOtpChange={handleOtpChange}
                onOtpKeyDown={handleOtpKeyDown}
                otpTimerDisplay={otpTimerDisplay}
                onVerify={handleVerifyCode}
                onBack={handleBackToLogin}
                onResend={handleResendCode}
                resendDisabled={resendDisabled}
                resendTimeLeft={resendTimeLeft}
                isVerifying={isVerifying}
              />
            )}
          </div>

          {showPWABanner && (
            <PWASection
              deferredPrompt={deferredPrompt}
              onInstallClick={handleInstallPWA}
              platform={platform}
            />
          )}
        </section>

        {onBackToWelcome && (
          <button
            type="button"
            className="fast-auth-back-welcome"
            onClick={onBackToWelcome}
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>FAST-AI’ı tanıyın</span>
          </button>
        )}
      </div>

      <footer className="fast-auth-footer">
        <p className="fast-auth-motto">Yeteneğinizi, teknolojiyle birleştirin</p>
        <div className="fast-auth-copyright">
          © 2026 FAST-AI ·{' '}
          <a href="/" className="fast-auth-mill-link">
            Mill Danışmanlık
          </a>{' '}
          · Tüm hakları saklıdır
        </div>
      </footer>
    </div>
  );
}
