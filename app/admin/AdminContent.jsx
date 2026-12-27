'use client';

import { useState } from 'react';
import { Building2, Users, Pill, Leaf, BarChart3 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';
import Firmalar from './Firmalar';
import Kullanicilar from './Kullanicilar';
import Urunler from './Urunler';
import TegUrunler from './TegUrunler';
import Raporlar from './Raporlar';

export default function AdminContent() {
  const { currentUser, logout, ekraniYenile } = useAuth();
  const isAdmin = currentUser?.rol === 'admin';

  const [activeTab, setActiveTab] = useState(isAdmin ? 'firmalar' : 'kullanicilar');

  const TABS = [
    ...(isAdmin ? [{ id: 'firmalar', label: 'Firmalar', Icon: Building2 }] : []),
    { id: 'kullanicilar', label: 'Kullanıcılar', Icon: Users },
    { id: 'urunler',      label: 'İlaçlar',      Icon: Pill },
    { id: 'teg',          label: 'Takviye (TEG)', Icon: Leaf },
    { id: 'raporlar',     label: 'Raporlar',     Icon: BarChart3 },
  ];

  const baslik = isAdmin ? 'Admin Paneli' : 'Yönetici Paneli';

  return (
    <div className="admin-layout">

      <header className="admin-header">
        <div className="admin-shell admin-header__inner">
          <div>
            <div className="admin-header__logo">
              <button type="button" className="cursor-pointer" onClick={ekraniYenile} aria-label="Ekranı yenile" title="Yenile">
                <img src="/fast_logo.svg" alt="FAST AI" className="brand-logo brand-logo--header" />
              </button>
              <span className="admin-header__panel-title">— {baslik}</span>
            </div>
            <div className="admin-header__subtitle">{currentUser?.ad_soyad || currentUser?.rol}</div>
          </div>
          <Button variant="ghost" size="small" onClick={logout}>Çıkış</Button>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Panel sekmeleri">
        <div className="admin-shell admin-tabs__inner">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`admin-tab${activeTab === id ? ' admin-tab--active' : ''}`}
            >
              <Icon size={15} aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </nav>

      <main className="admin-body">
        <div className="admin-shell">
          <div className={`admin-card${activeTab === 'raporlar' ? ' admin-card--flush' : ''}`}>
            {activeTab === 'firmalar'     && <Firmalar />}
            {activeTab === 'kullanicilar' && <Kullanicilar />}
            {activeTab === 'urunler'      && <Urunler />}
            {activeTab === 'teg'          && <TegUrunler />}
            {activeTab === 'raporlar'     && <Raporlar />}
          </div>
        </div>
      </main>

    </div>
  );
}
