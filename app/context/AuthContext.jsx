'use client';

import { createContext, useContext, useState, useCallback } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [yenilemeNo, setYenilemeNo]   = useState(0);

  const login = useCallback((kullanici) => {
    setCurrentUser(kullanici);
    // Geriye dönük uyumluluk için window.currentUser da set ediliyor
    // API route'larına geçiş tamamlandıkça bu satır kaldırılacak
    if (typeof window !== 'undefined') {
      window.currentUser = kullanici;
    }
    console.log('✅ Giriş başarılı:', kullanici.rol);
  }, []);

  const logout = useCallback(() => {
    setCurrentUser(null);
    if (typeof window !== 'undefined') {
      window.currentUser = null;
      fetch('/fast/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    console.log('🚪 Çıkış yapıldı');
  }, []);

  // Ekranı oturumu kapatmadan baştan yükler; tarayıcı yenilemesi giriş ekranına döndürür
  const ekraniYenile = useCallback(() => setYenilemeNo(no => no + 1), []);

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, yenilemeNo, ekraniYenile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalıdır');
  return ctx;
}