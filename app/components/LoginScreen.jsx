'use client';

import { useState, useEffect, useRef, createRef } from 'react';
import {
  Building2,
  Smartphone,
  Eye,
  EyeOff,
  LogIn,
  CheckCircle2,
  Info,
  Share,
  MoreVertical,
  ArrowLeft,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/Button';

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
    <>
      <div className="otp-info-box">
        <div className="otp-info-title">Doğrulama kodu gönderildi</div>
        <div className="otp-info-phone ui-inline-icon ui-inline-icon--center">
          <Smartphone size={14} aria-hidden="true" />
          <span>{phoneDisplay}</span>
        </div>
      </div>

      <div className="otp-input-row">
        {otpRefs.map((ref, idx) => (
          <input
            key={idx}
            ref={ref}
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete={idx === 0 ? 'one-time-code' : 'off'}
            maxLength={idx === 0 ? 6 : 1}
            className="otp-input"
            value={otpValues[idx]}
            onChange={e => onOtpChange(idx, e.target.value)}
            onKeyDown={e => onOtpKeyDown(idx, e)}
          />
        ))}
      </div>

      <div className="otp-timer">
        {otpTimerDisplay}
      </div>

      <Button
        variant="primary"
        className="w-full h-14 text-lg font-semibold"
        onClick={onVerify}
        disabled={isVerifying}
      >
        {isVerifying ? (
          <>
            <Loader2 size={18} className="ui-spin" aria-hidden="true" />
            <span>Doğrulanıyor...</span>
          </>
        ) : (
          <>
            <CheckCircle2 size={18} aria-hidden="true" />
            <span>Doğrula</span>
          </>
        )}
      </Button>

      <div className="otp-actions">
        <Button
          variant="ghost"
          size="small"
          className="!bg-transparent !border-0 !shadow-none !rounded-none !p-0"
          onClick={onBack}
          disabled={isVerifying}
        >
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Geri Dön</span>
        </Button>
        <Button 
          variant="ghost" 
          size="small"
          className="!bg-transparent !border-0 !shadow-none !rounded-none !p-0"
          onClick={onResend}
          disabled={resendDisabled || isVerifying}
        >
          {resendDisabled ? `Yeniden gönder (${resendTimeLeft}s)` : 'Yeniden gönder'}
        </Button>
      </div>
    </>
  );
}

// ============================================
// PWA BANNER COMPONENT
// ============================================

function PWABanner() {
  return (
    <div className="pwa-banner">
      <div className="pwa-banner-title ui-inline-icon">
        <Info size={14} aria-hidden="true" className="ui-icon-shrink" />
        <span>FAST'i telefonunuzun ya da tabletinizin ana ekranına ekleyebilirsiniz</span>
      </div>
      <div className="pwa-banner-item ui-inline-icon">
        <Smartphone size={13} aria-hidden="true" className="ui-icon-shrink" />
        <span>iPhone/iPad: Safari'de Paylaş (<Share size={11} className="ui-icon-inline" aria-hidden="true" />) → Ana Ekrana Ekle</span>
      </div>
      <div className="pwa-banner-item ui-inline-icon">
        <Smartphone size={13} aria-hidden="true" className="ui-icon-shrink" />
        <span>Android: Chrome Menü (<MoreVertical size={11} className="ui-icon-inline" aria-hidden="true" />) → Ana Ekrana Ekle</span>
      </div>
    </div>
  );
}

// ============================================
// MESSAGE COMPONENT
// ============================================

function MessageBanner({ message }) {
  if (!message.text) return null;
  
  return (
    <div className={`message-banner message-banner--${message.type}`}>
      {message.text}
    </div>
  );
}

// ============================================
// MAIN LOGIN SCREEN
// ============================================

export default function LoginScreen() {
  const { login } = useAuth();

  // Form state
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

  // OTP input ref'leri - useRef ile stabilize edildi
  const otpRefs = useRef([...Array(6)].map(() => createRef()));

  // PWA Banner
  const [showPWABanner, setShowPWABanner] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone ||
      document.referrer.includes('android-app://');
    setShowPWABanner(!isStandalone);
  }, []);

  useEffect(() => {
    return () => {
      if (otpTimerRef.current) clearInterval(otpTimerRef.current);
      if (resendTimerRef.current) clearInterval(resendTimerRef.current);
    };
  }, []);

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
    const onlyNums = e.target.value.replace(/\D/g, '');
    if (onlyNums.length <= 10) setPhone(onlyNums);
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
    : `Kalan süre: ${Math.floor(otpTimeLeft / 60)}:${String(otpTimeLeft % 60).padStart(2, '0')}`;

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
      const response = await fetch('/api/auth/verify-otp', {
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
          const displayPhone = fullPhone.replace(/(\d{4})(\d{3})(\d{2})(\d{2})/, '$1 $2 $3 $4');

          let gps_lat = null;
          let gps_lon = null;
          try {
            const pos = await new Promise((res, rej) =>
              navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3000 })
            );
            gps_lat = pos.coords.latitude;
            gps_lon = pos.coords.longitude;
          } catch (e) {}

          const sessionRes = await fetch('/api/auth/check-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ telefon: fullPhone, device_id, gps_lat, gps_lon, firma_kodu: company })
          });
          const sessionData = await sessionRes.json();

          if (sessionData.success && sessionData.skip_otp) {
            const verifyRes = await fetch('/api/auth/verify-otp', {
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

          await fetch('/api/auth/send-otp', {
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
      await fetch('/api/auth/send-otp', {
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
      const response = await fetch('/api/auth/verify-otp', {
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
    <div id="loginScreen" className="min-h-screen flex items-center justify-center">
      <div className="login-container w-full max-w-md mx-auto px-4 sm:px-6">
        <div className="login-header">
          <h1 className="font-bold">
            <img src="/fast_logo.svg" alt="FAST AI" className="brand-logo brand-logo--login" />
          </h1>
          {showPWABanner && <PWABanner />}
        </div>

        <div className="login-form flex flex-col gap-4">
          <MessageBanner message={message} />

          {!otpVisible ? (
            <>
              <div className="login-form-group">
                <label htmlFor="loginCompanyCode" className="ui-inline-icon">
                  <Building2 size={15} aria-hidden="true" />
                  <span>Firma Erişim Kodu</span>
                </label>
                <div className="login-input-wrapper">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="loginCompanyCode"
                    placeholder="Firma erişim kodunu giriniz"
                    autoComplete="off"
                    value={companyCode}
                    onChange={e => setCompanyCode(e.target.value)}
                    onKeyPress={e => { if (e.key === 'Enter') document.getElementById('loginPhoneNumber')?.focus(); }}
                  />
                  <button
                    type="button"
                    className="login-eye-icon"
                    title="Göster/Gizle"
                    aria-label="Firma erişim kodunu göster veya gizle"
                    onClick={() => setShowPassword(prev => !prev)}
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              <div className="login-form-group">
                <label htmlFor="loginPhoneNumber" className="ui-inline-icon">
                  <Smartphone size={15} aria-hidden="true" />
                  <span>Kayıtlı Cep Telefonu Numarası</span>
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  id="loginPhoneNumber"
                  placeholder="5XX XXX XX XX"
                  maxLength={10}
                  autoComplete="tel-national"
                  value={phone}
                  onChange={handlePhoneChange}
                  onKeyDown={e => { if (e.key === 'Enter') handleSendCode(); }}
                />
                <span className="login-field-hint">Başında sıfır olmadan 10 hane olarak giriniz.</span>
              </div>

              <Button
                variant="primary"
                className="w-full min-h-[52px]"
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
              </Button>
            </>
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

        <div className="login-footer">
          © 2026 FAST AI - Tüm hakları saklıdır
        </div>
      </div>
    </div>
  );
}