'use client';

import { useState, useEffect } from 'react';
import { BarChart3, FileText, Pill, Leaf } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { FastCPRProvider } from '../context/FastCPRContext';
import { Modal } from './ui/Modal';
import S4Survey from './S4Survey';
import PDFStock from './PDFStock';
import Raporlar from '../admin/Raporlar';
import Kart1KonforAlani from './cards/Kart1KonforAlani';
import Kart2OgrenmStili from './cards/Kart2OgrenmStili';
import Kart3TedaviUrun from './cards/Kart3TedaviUrun';
import Kart5StilCPR from './cards/Kart5StilCPR';
import TegMainFlow from './TegMainFlow';

// ============================================
// PROFILE DROPDOWN COMPONENT
// ============================================

function ProfileDropdown({ isOpen, onClose, userName, firmName, onOpenS4Modal }) {
  if (!isOpen) return null;

  return (
    <>
      <div className="dropdown-overlay" onClick={onClose} />
      <div className="profile-dropdown">
        <div className="profile-dropdown-header">
          <div className="profile-dropdown-name">{userName || 'Kullanıcı'}</div>
          <div className="profile-dropdown-firm">{firmName}</div>
        </div>
        <div className="profile-dropdown-item" onClick={onOpenS4Modal}>
          <span>Sosyal Stil Testi</span>
          <span className="profile-dropdown-arrow">→</span>
        </div>
      </div>
    </>
  );
}

// ============================================
// HEADER COMPONENT
// ============================================

function Header({ initials, userName, firmName, onLogoClick, onProfileToggle, onLogout, profilDropdownOpen, onCloseDropdown, onOpenS4Modal }) {
  return (
    <header className="fast-app-header">
      <div className="fast-app-header__inner">
        <div className="fast-brand-group">
          <button type="button" className="fast-logo-btn cursor-pointer" onClick={onLogoClick} aria-label="Ekranı yenile" title="Yenile">
            <img src="/fast/fast_ai_logo.svg" alt="FAST-AI" className="brand-logo fast-brand-logo" />
          </button>
          <span className="fast-brand-tagline">Tanıtımın Verimliliğini Destekler</span>
        </div>
        <div className="header-actions fast-user-actions">
          <button type="button" className="fast-profile-pill" onClick={onProfileToggle}>
            <span className="fast-avatar">{initials}</span>
            <span>Profilim</span>
            <span className="dropdown-arrow">▾</span>
          </button>
          <button type="button" className="fast-ghost-top-btn" onClick={onLogout}>
            Çıkış
          </button>
          <ProfileDropdown
            isOpen={profilDropdownOpen}
            onClose={onCloseDropdown}
            userName={userName}
            firmName={firmName}
            onOpenS4Modal={onOpenS4Modal}
          />
        </div>
      </div>
    </header>
  );
}

// ============================================
// TOOLBAR COMPONENT
// ============================================

function Toolbar({ onToggleRaporlar, raporlarAcik, beseriKullanilabilir, tegKullanilabilir, aktifMod, onModDegis }) {
  const ciftModVar = Boolean(beseriKullanilabilir && tegKullanilabilir);
  return (
    <div className="fast-workspace-bar">
      {!raporlarAcik && ciftModVar ? (
        <div className="fast-mode-tabs" role="tablist" aria-label="Çalışma Alanı">
          <button
            type="button"
            role="tab"
            aria-selected={aktifMod === 'ilac'}
            className={`fast-mode-tab${aktifMod === 'ilac' ? ' is-active' : ''}`}
            onClick={() => onModDegis('ilac')}
          >
            <Pill size={16} aria-hidden="true" />
            <span>Beşeri İlaç</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aktifMod === 'teg'}
            className={`fast-mode-tab${aktifMod === 'teg' ? ' is-active' : ''}`}
            onClick={() => onModDegis('teg')}
          >
            <Leaf size={16} aria-hidden="true" />
            <span>TEG &amp; Tıbbi Cihaz</span>
          </button>
        </div>
      ) : (
        <div />
      )}

      <div className="fast-utility-group">
        <PDFStock />
        <button
          type="button"
          className={`fast-utility-btn${raporlarAcik ? ' is-active' : ''}`}
          onClick={onToggleRaporlar}
        >
          {raporlarAcik ? (
            <FileText size={16} aria-hidden="true" />
          ) : (
            <BarChart3 size={16} aria-hidden="true" />
          )}
          <span>{raporlarAcik ? 'CPR Üret' : 'Raporlar'}</span>
        </button>
      </div>
    </div>
  );
}

// ============================================
// S4 MODAL CONTENT
// ============================================

function S4ModalContent({ socialStyle, onStyleCalculated, onClose }) {
  return (
    <div className="s4-modal-content">
      {socialStyle && (
        <div className="s4-current-style">
          Mevcut stil: <strong>{socialStyle}</strong>
        </div>
      )}
      <S4Survey onStyleCalculated={onStyleCalculated} />
    </div>
  );
}

// ============================================
// MAIN CONTENT
// ============================================

export default function MainContent() {
  const { currentUser, logout, ekraniYenile } = useAuth();

  const [profilDropdownOpen, setProfilDropdownOpen] = useState(false);
  const [s4ModalOpen, setS4ModalOpen]               = useState(false);
  const [socialStyle, setSocialStyle]               = useState('');
  const [raporlarAcik, setRaporlarAcik]             = useState(false);
  const [aktifMod, setAktifMod]                     = useState('ilac');
  const [beseriVar, setBeseriVar]                   = useState(true);
  const [tegVar, setTegVar]                         = useState(currentUser?.rol === 'admin');

  useEffect(() => {
    if (!currentUser || currentUser.rol === 'admin') return undefined;
    let iptal = false;
    fetch('/fast/api/teg/rep-catalog?mode=own')
      .then(r => r.json())
      .then(data => {
        if (!iptal && data?.success) {
          const bVar = data.beseri_aktif !== false;
          const tVar = Boolean(data.has_teg_products);
          setBeseriVar(bVar);
          setTegVar(tVar);
          if (!bVar && tVar) {
            setAktifMod('teg');
          } else if (!tVar) {
            setAktifMod('ilac');
          }
        }
      })
      .catch(() => {});
    return () => { iptal = true; };
  }, [currentUser]);

  function handleLogout() {
    if (confirm('Çıkış yapmak istediğinize emin misiniz?')) logout();
  }

  const kullaniciAd = currentUser?.ad_soyad || currentUser?.telefon || '';
  const firmaAd     = currentUser?.firma_adi || '';
  const initials    = kullaniciAd
    ? kullaniciAd.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
    : 'KU';

  const handleS4StyleCalculated = (style) => {
    setSocialStyle(style);
  };

  return (
    <FastCPRProvider>
      <div id="mainContent">
        <Header
          initials={initials}
          userName={kullaniciAd}
          firmName={firmaAd}
          onLogoClick={ekraniYenile}
          onProfileToggle={() => setProfilDropdownOpen(prev => !prev)}
          onLogout={handleLogout}
          profilDropdownOpen={profilDropdownOpen}
          onCloseDropdown={() => setProfilDropdownOpen(false)}
          onOpenS4Modal={() => {
            setProfilDropdownOpen(false);
            setS4ModalOpen(true);
          }}
        />

        <Toolbar
          onToggleRaporlar={() => setRaporlarAcik(prev => !prev)}
          raporlarAcik={raporlarAcik}
          beseriKullanilabilir={beseriVar}
          tegKullanilabilir={tegVar}
          aktifMod={aktifMod}
          onModDegis={setAktifMod}
        />

        {raporlarAcik && (
          <div className="raporlar-container">
            <Raporlar />
          </div>
        )}

        {!raporlarAcik && (
          <main className="fast-flow-shell">
            <Kart1KonforAlani />
            <Kart2OgrenmStili />
            {aktifMod === 'teg' ? (
              <TegMainFlow />
            ) : (
              <>
                <Kart3TedaviUrun />
                <Kart5StilCPR />
              </>
            )}
          </main>
        )}

        <Modal
          isOpen={s4ModalOpen}
          onClose={() => setS4ModalOpen(false)}
          title="Sosyal Stil Testi"
          size="default"
        >
          <S4ModalContent
            socialStyle={socialStyle}
            onStyleCalculated={handleS4StyleCalculated}
            onClose={() => setS4ModalOpen(false)}
          />
        </Modal>
      </div>
    </FastCPRProvider>
  );
}