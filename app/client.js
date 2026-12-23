'use client';

import { useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ui/Toast';
import LoginScreen from './components/LoginScreen';
import MainContent from './components/MainContent';
import AdminContent from './admin/AdminContent';

// ============================================
// PWA SERVICE WORKER
// ============================================
function PWARegistration() {
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/service-worker.js')
        .catch(err => console.error('PWA Service Worker kaydedilemedi:', err));
    }
  }, []);

  return null;
}

// ============================================
// ANA UYGULAMA — Login / rol bazlı yönlendirme
// ============================================
function App() {
  const { currentUser, yenilemeNo } = useAuth();

  if (!currentUser) return <LoginScreen />;
  if (currentUser.rol === 'admin' || currentUser.rol === 'yonetici') return <AdminContent key={yenilemeNo} />;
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
