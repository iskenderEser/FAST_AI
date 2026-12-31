'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutGrid,
  Building2,
  Package,
  Users,
  FlaskConical,
  BarChart3,
  ShieldCheck,
  Clock,
  Menu,
  Info,
  LogOut,
  Pill,
  Leaf,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import { AdminDrawer, ScopeTag } from './AdminDrawer';
import OverviewView from './views/OverviewView';
import CompaniesView from './views/CompaniesView';
import ProductsView from './views/ProductsView';
import UsersView from './views/UsersView';
import LiveTestView from './views/LiveTestView';
import { ReportsView, QualityView, AuditLogView } from './views/ReportsAndAuditView';
import './fastAdmin.css';

export default function AdminContent() {
  const { currentUser, logout, ekraniYenile } = useAuth();
  const { toast } = useToast();
  const isAdmin = currentUser?.rol === 'admin';

  const [yapi, setYapi] = useState('med');
  const [izinliYapilar, setIzinliYapilar] = useState(['med', 'teg']);
  const [page, setPage] = useState('home');
  const [filtre, setFiltre] = useState('aylik');

  const [overviewData, setOverviewData] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [yenileTetik, setYenileTetik] = useState(0);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);
  const [syncCalisiyor, setSyncCalisiyor] = useState('');

  // Firma yöneticisi için yalnızca firmasının yetkili olduğu yapıları aç
  useEffect(() => {
    if (isAdmin) {
      setIzinliYapilar(['med', 'teg']);
      return undefined;
    }
    let iptal = false;
    fetch('/fast/api/admin/firms')
      .then((r) => r.json())
      .then((json) => {
        if (iptal || !json.success) return;
        const firma = (json.data || [])[0];
        if (!firma) return;
        const yapilar = [];
        if (firma.beseri_aktif !== false) yapilar.push('med');
        if (firma.teg_aktif) yapilar.push('teg');
        const sonListe = yapilar.length > 0 ? yapilar : ['med'];
        setIzinliYapilar(sonListe);
        if (!sonListe.includes('med') && sonListe.includes('teg')) {
          setYapi('teg');
        }
      })
      .catch(() => {});
    return () => {
      iptal = true;
    };
  }, [isAdmin]);

  const yukleOverview = useCallback(async () => {
    setOverviewLoading(true);
    try {
      const res = await fetch(
        `/fast/api/admin/overview?yapi=${encodeURIComponent(yapi)}&filtre=${encodeURIComponent(filtre)}`
      );
      const json = await res.json();
      if (json.success) {
        setOverviewData(json);
      }
    } catch {
      // Sessizce geç
    } finally {
      setOverviewLoading(false);
    }
  }, [yapi, filtre]);

  useEffect(() => {
    yukleOverview();
  }, [yukleOverview, yenileTetik]);

  const tetikleYenile = useCallback(() => {
    setYenileTetik((s) => s + 1);
  }, []);

  const navGruplar = useMemo(() => [
    {
      etiket: 'GENEL YÖNETİM',
      ogeler: [
        { id: 'home', label: 'Genel Bakış', Icon: LayoutGrid },
        ...(isAdmin ? [{ id: 'companies', label: 'Firma Yönetimi', Icon: Building2 }] : []),
        { id: 'products', label: 'Ürün Katalogları', Icon: Package },
        { id: 'users', label: 'Kullanıcılar ve Yetkiler', Icon: Users },
      ],
    },
    {
      etiket: 'KALİTE VE PERFORMANS',
      ogeler: [
        { id: 'test', label: 'Canlı Test', Icon: FlaskConical },
        { id: 'reports', label: 'Kullanım Raporları', Icon: BarChart3 },
        { id: 'quality', label: 'AI Kalite Denetimi', Icon: ShieldCheck },
        ...(isAdmin ? [{ id: 'audit', label: 'İşlem Geçmişi', Icon: Clock }] : []),
      ],
    },
  ], [isAdmin]);

  const aktifSayfaBasligi = useMemo(() => {
    for (const g of navGruplar) {
      const bulunan = g.ogeler.find((x) => x.id === page);
      if (bulunan) return bulunan.label;
    }
    return 'Genel Bakış';
  }, [navGruplar, page]);

  function handleSayfaSec(yeniSayfa) {
    setPage(yeniSayfa);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') window.scrollTo(0, 0);
  }

  function handleUrunleriAc(hedefYapi) {
    if (hedefYapi && izinliYapilar.includes(hedefYapi)) {
      setYapi(hedefYapi);
    }
    handleSayfaSec('products');
  }

  async function handleKatalogGuncelle(hedefYapi) {
    setSyncCalisiyor(hedefYapi);
    try {
      if (hedefYapi === 'med') {
        const res = await fetch('/fast/api/admin/titck-sync', { method: 'POST' });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'TİTCK senkronizasyonu başarısız oldu.');
        toast.success(
          `TİTCK kataloğu güncellendi (${json.yeniEklenenFirmaSayisi || 0} yeni firma, ${json.yeniEklenenUrunSayisi || 0} yeni ilaç).`
        );
      } else {
        const res = await fetch('/fast/api/admin/teg-sync', { method: 'POST' });
        const json = await res.json();
        if (!json.success) throw new Error(json.error || 'TEG kataloğu doğrulanamadı.');
        toast.success(
          `Merkezi TEG kataloğu doğrulandı (${json.toplam_sku || 0} ürün · ${json.toplam_firma || 0} firma).`
        );
      }
      setSyncOpen(false);
      tetikleYenile();
    } catch (err) {
      toast.error(err.message || 'Katalog güncelleme sırasında hata oluştu.');
    } finally {
      setSyncCalisiyor('');
    }
  }

  const adSoyad = currentUser?.ad_soyad || (isAdmin ? 'Sistem Admini' : 'Firma Yöneticisi');
  const basHarfler = adSoyad
    .split(' ')
    .filter(Boolean)
    .map((k) => k[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'SA';

  return (
    <div className="fadmin-app">
      {mobileMenuOpen && (
        <div
          className="fadmin-mobile-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside className={`fadmin-sidebar${mobileMenuOpen ? ' fadmin-sidebar--open' : ''}`}>
        <div className="fadmin-brand">
          <button
            type="button"
            className="fadmin-brand-logo-btn"
            onClick={ekraniYenile}
            title="Ekranı yenile"
            aria-label="FAST ekranını yenile"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/fast/fast_ai_logo.svg" alt="FAST-AI" className="fadmin-brand-logo" />
          </button>
          <div className="fadmin-brand-meta">
            <div className="fadmin-brand-title">{isAdmin ? 'ADMIN' : 'YÖNETİCİ'}</div>
            <div className="fadmin-brand-sub">
              {isAdmin ? 'Platform Yönetimi' : (currentUser?.firma_adi || 'Firma Yönetimi')}
            </div>
          </div>
        </div>

        <nav className="fadmin-nav" aria-label="Yönetim menüsü">
          {navGruplar.map((grup) => (
            <div key={grup.etiket}>
              <div className="fadmin-nav-label">{grup.etiket}</div>
              {grup.ogeler.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`fadmin-nav-btn${page === id ? ' fadmin-nav-btn--active' : ''}`}
                  onClick={() => handleSayfaSec(id)}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="fadmin-sidebar-foot">
          <div className="fadmin-user-note">
            <div className="fadmin-avatar">{basHarfler}</div>
            <div className="fadmin-user-info">
              <strong>{adSoyad}</strong>
              <small>{isAdmin ? 'Platform genel yetkisi' : (currentUser?.firma_adi || 'Firma yetkisi')}</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="fadmin-main">
        <header className="fadmin-topbar">
          <div className="fadmin-crumb">
            <button
              type="button"
              className="fadmin-btn fadmin-mobile-toggle"
              aria-label="Menüyü aç"
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <Menu size={16} aria-hidden="true" />
            </button>
            <span>{isAdmin ? 'FAST Admin' : 'FAST Yönetici'}</span>
            <span>/</span>
            <strong>{aktifSayfaBasligi}</strong>
          </div>

          <div className="fadmin-top-right">
            <button type="button" className="fadmin-btn" onClick={() => setGuideOpen(true)}>
              <Info size={14} aria-hidden="true" />
              <span>Sistem rehberi</span>
            </button>
            <button type="button" className="fadmin-btn fadmin-btn--danger" onClick={logout}>
              <LogOut size={14} aria-hidden="true" />
              <span>Çıkış</span>
            </button>
          </div>
        </header>

        <div className="fadmin-page">
          {page === 'home' && (
            <OverviewView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              filtre={filtre}
              onFiltreChange={setFiltre}
              overviewData={overviewData}
              loading={overviewLoading}
              isAdmin={isAdmin}
              onNavigate={handleSayfaSec}
              onOpenProducts={handleUrunleriAc}
            />
          )}

          {page === 'companies' && isAdmin && (
            <CompaniesView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              onOpenSyncDrawer={() => setSyncOpen(true)}
              onDataChanged={tetikleYenile}
            />
          )}

          {page === 'products' && (
            <ProductsView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              isAdmin={isAdmin}
              onOpenSyncDrawer={() => setSyncOpen(true)}
              onDataChanged={tetikleYenile}
            />
          )}

          {page === 'users' && (
            <UsersView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              isAdmin={isAdmin}
              currentUser={currentUser}
              onDataChanged={tetikleYenile}
            />
          )}

          {page === 'test' && (
            <LiveTestView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              isAdmin={isAdmin}
              currentUser={currentUser}
            />
          )}

          {page === 'reports' && (
            <ReportsView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              filtre={filtre}
              onFiltreChange={setFiltre}
              overviewData={overviewData}
              loading={overviewLoading}
              isAdmin={isAdmin}
              onNavigate={handleSayfaSec}
            />
          )}

          {page === 'quality' && (
            <QualityView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              filtre={filtre}
              onFiltreChange={setFiltre}
              overviewData={overviewData}
              onNavigate={handleSayfaSec}
              onOpenProducts={handleUrunleriAc}
            />
          )}

          {page === 'audit' && isAdmin && (
            <AuditLogView
              yapi={yapi}
              onYapiChange={setYapi}
              izinliYapilar={izinliYapilar}
              overviewData={overviewData}
            />
          )}
        </div>
      </main>

      {/* Merkezi Katalog Güncelleme Çekmecesi */}
      <AdminDrawer
        open={syncOpen}
        onClose={() => !syncCalisiyor && setSyncOpen(false)}
        eyebrow="KATALOG YÖNETİMİ"
        title="Merkezi katalog güncelleme"
        subtitle="Güncellenecek resmi veri kaynağını seçin."
      >
        <div className="fadmin-choice-grid">
          <button
            type="button"
            className="fadmin-choice"
            disabled={Boolean(syncCalisiyor)}
            onClick={() => handleKatalogGuncelle('med')}
          >
            {syncCalisiyor === 'med' ? <Loader2 size={20} className="ui-spin" /> : <Pill size={20} color="#003cbb" />}
            <strong>Beşeri Tıbbi Ürünler</strong>
            <span>TİTCK resmi ruhsatlı ilaç listesini indirir, yeni firmaları ve ilaçları merkezi kataloğa ekler.</span>
          </button>

          <button
            type="button"
            className="fadmin-choice fadmin-choice--teg"
            disabled={Boolean(syncCalisiyor)}
            onClick={() => handleKatalogGuncelle('teg')}
          >
            {syncCalisiyor === 'teg' ? <Loader2 size={20} className="ui-spin" /> : <Leaf size={20} color="#168b85" />}
            <strong>Takviye Edici Gıdalar</strong>
            <span>Temizlenmiş merkezi TEG ürün kataloğunu ve firma eşleşmelerini doğrular.</span>
          </button>
        </div>
        <p className="fadmin-note">
          Katalog senkronizasyonu mevcut anlaşmalı firmaların sözleşme durumunu veya yüklenmiş KÜB / etiket içerik kartlarını bozmaz; yalnızca yeni kayıtları pasif referans olarak ekler.
        </p>
      </AdminDrawer>

      {/* Sistem Rehberi Çekmecesi */}
      <AdminDrawer
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        eyebrow="FAST REHBERİ"
        title="FAST çalışma mantığı"
        subtitle="Focused and Adaptive Selling Technique · İki bağımsız veri ve mevzuat yapısı"
      >
        <div className="fadmin-detail-group">
          <h3>FAST Admin Yetki ve Görevi</h3>
          <p className="fadmin-note" style={{ marginTop: 0 }}>
            Platformun tamamını tüm müşteri firmalar adına işleten merkez yönetim alanıdır. Beşeri Tıbbi Ürünler ve Takviye Edici Gıdalar yapılarını birbirine karıştırmadan ayrı ayrı yönetir; anlaşmalı firma sözleşmelerini, resmi içerik kartlarını, kullanıcı yetkilerini ve AI üretim kalitesini denetler.
          </p>
        </div>

        <div className="fadmin-detail-group">
          <h3>
            <ScopeTag yapi="med" /> Beşeri Tıbbi Ürünler
          </h3>
          <ul className="fadmin-detail-list">
            <li>TİTCK ruhsatlı ilaç kataloğu, resmi KÜB, onaylı endikasyon ve pozoloji esasına göre çalışır.</li>
            <li>4. seviye ATC tedavi alanı, özel popülasyon kısıtları ve doğrulanmış PubMed klinik çalışma kanıtlarını kullanır.</li>
            <li>Tanı sonrası reçeteleme iletişimi kurar; KÜB sınırları dışına çıkmaz.</li>
          </ul>
        </div>

        <div className="fadmin-detail-group">
          <h3>
            <ScopeTag yapi="teg" /> Takviye Edici Gıdalar
          </h3>
          <ul className="fadmin-detail-list">
            <li>Merkezi TEG kataloğu: barkod, marka, ana firma, alt kategori, form ve yaş/kapsam uyarılarını içerir.</li>
            <li>Etiket bileşenleri, kimyasal/şelat formu, günlük porsiyon, %BRD ve nicel yasal eşikler otomatik denetlenir.</li>
            <li>32169 sayılı Sağlık Beyanı Yönetmeliği kapsamındaki resmi beyanlarla (veya beyansız saf üründe yalnızca formülasyon tanıtımıyla) sınırlıdır.</li>
            <li>Hastalık ve tedavi iddiasına kesinlikle izin verilmez.</li>
          </ul>
        </div>

        <div className="fadmin-detail-group">
          <h3>CPR Üretim Mimarisi</h3>
          <p className="fadmin-note" style={{ marginTop: 0 }}>
            <strong>Claim – Proposition – Recommendation:</strong> Hekimin konfor alanı, öğrenme stili (Activist, Reflector, Theorist, Pragmatist) ve hedef hasta/danışan profiline göre 3 paragraflık kanıta dayalı tanıtım konuşması, Türkçe seslendirme (Elâ / Efe) ve PDF arşivi üretir.
          </p>
        </div>
      </AdminDrawer>
    </div>
  );
}
