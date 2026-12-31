'use client';

import { useState, useEffect, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import WelcomePage from './components/WelcomePage';
import LoginScreen from './components/LoginScreen';
import MainContent from './components/MainContent';
import AdminContent from './admin/AdminContent';

export const BASE_PATH = '/fast';
const LOGIN_PATH = `${BASE_PATH}/login`;

function isLoginPathname(pathname) {
  return pathname === LOGIN_PATH || pathname === `${LOGIN_PATH}/` || pathname === '/login';
}

// ============================================
// PWA SERVICE WORKER
// ============================================
function PWARegistration() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register(`${BASE_PATH}/service-worker.js`, { scope: `${BASE_PATH}/` })
        .catch(err => console.error('PWA Service Worker kaydedilemedi:', err));
    }
  }, []);

  return null;
}

// ============================================
// ANA UYGULAMA — Welcome / Login / Rol bazlı yönlendirme
// ============================================
function resolveInitialGuestView() {
  if (typeof window === 'undefined') return 'welcome';
  const path = window.location.pathname;
  if (isLoginPathname(path)) return 'login';
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone ||
    document.referrer.includes('android-app://');
  return isStandalone ? 'login' : 'welcome';
}

function App() {
  const { currentUser, yenilemeNo } = useAuth();
  const [guestView, setGuestView] = useState(resolveInitialGuestView);

  useEffect(() => {
    const handlePopState = () => {
      if (isLoginPathname(window.location.pathname)) {
        setGuestView('login');
      } else {
        setGuestView('welcome');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Kullanıcı giriş yaptığında URL /fast/login kalmışsa temizce /fast adresine çek
  useEffect(() => {
    if (currentUser && typeof window !== 'undefined' && isLoginPathname(window.location.pathname)) {
      window.history.replaceState(null, '', BASE_PATH);
    }
  }, [currentUser]);

  const goToLogin = useCallback(() => {
    setGuestView('login');
    if (typeof window !== 'undefined') {
      if (!isLoginPathname(window.location.pathname)) {
        window.history.pushState(null, '', LOGIN_PATH);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  const goToWelcome = useCallback(() => {
    setGuestView('welcome');
    if (typeof window !== 'undefined') {
      if (window.location.pathname !== BASE_PATH && window.location.pathname !== `${BASE_PATH}/`) {
        window.history.pushState(null, '', BASE_PATH);
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  if (!currentUser) {
    if (guestView === 'login') {
      return <LoginScreen onBackToWelcome={goToWelcome} />;
    }
    return <WelcomePage onGoToLogin={goToLogin} />;
  }

  if (currentUser.rol === 'admin' || currentUser.rol === 'yonetici') {
    return <AdminContent key={yenilemeNo} />;
  }
  return <MainContent key={yenilemeNo} />;
}

// ============================================
// ROOT — AuthProvider ile sar
// ============================================
export default function Root() {
  return (
    <ToastProvider>
      <AuthProvider>
        <PWARegistration />
        <App />
      </AuthProvider>
    </ToastProvider>
  );
}
