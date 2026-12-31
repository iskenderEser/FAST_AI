'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Search, ArrowRight, Lock, Loader2 } from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { AdminDrawer, ScopeBar, ScopeTag, YAPI_ETIKETLERI } from '../AdminDrawer';

const ROL_ETIKET = {
  admin: 'Sistem Admini',
  yonetici: 'Firma Yöneticisi',
  kullanici: 'Saha Kullanıcısı',
};

const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

export default function UsersView({
  yapi,
  onYapiChange,
  izinliYapilar,
  isAdmin,
  currentUser,
  onDataChanged,
}) {
  const { toast } = useToast();

  const [kullanicilar, setKullanicilar] = useState([]);
  const [firmalar, setFirmalar] = useState([]);
  const [loading, setLoading] = useState(true);

  const [arama, setArama] = useState('');
  const [rolFiltre, setRolFiltre] = useState('all');
  const [erisimFiltre, setErisimFiltre] = useState('all');

  // Kullanıcı çekmecesi
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState(null);
  const [adSoyad, setAdSoyad] = useState('');
  const [telefon, setTelefon] = useState('');
  const [rol, setRol] = useState('yonetici');
  const [firmaId, setFirmaId] = useState('');
  const [hesapAktif, setHesapAktif] = useState(true);
  const [hataMesaji, setHataMesaji] = useState('');
  const [kaydediliyor, setKaydediliyor] = useState(false);

  const yukleVeriler = useCallback(async () => {
    setLoading(true);
    try {
      const [kulRes, firmaRes] = await Promise.all([
        fetch(`/fast/api/panel/users?yapi=${encodeURIComponent(yapi)}`),
        fetch(`/fast/api/admin/firms?yapi=${encodeURIComponent(yapi)}`),
      ]);
      const [kulJson, firmaJson] = await Promise.all([kulRes.json(), firmaRes.json()]);
      if (kulJson.success) setKullanicilar(kulJson.data || []);
      if (firmaJson.success) setFirmalar(firmaJson.data || []);
    } catch {
      toast.error('Kullanıcı listesi yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, [yapi, toast]);

  useEffect(() => {
    yukleVeriler();
  }, [yukleVeriler]);

  const rolSayaclari = useMemo(() => ({
    admin: kullanicilar.filter((u) => u.rol === 'admin').length,
    yonetici: kullanicilar.filter((u) => u.rol === 'yonetici').length,
    kullanici: kullanicilar.filter((u) => u.rol === 'kullanici').length,
  }), [kullanicilar]);

  const filtrelenmis = useMemo(() => {
    const q = arama.trim().toLocaleLowerCase('tr-TR');
    return kullanicilar.filter((u) => {
      if (rolFiltre !== 'all' && u.rol !== rolFiltre) return false;
      if (erisimFiltre === 'active' && !u.erisim_acik) return false;
      if (erisimFiltre === 'passive' && u.erisim_acik) return false;
      if (!q) return true;
      const saman = `${u.ad_soyad || ''} ${u.telefon_son4 || ''} ${u.firma_adi || ''} ${ROL_ETIKET[u.rol] || ''}`.toLocaleLowerCase('tr-TR');
      return saman.includes(q);
    });
  }, [kullanicilar, arama, rolFiltre, erisimFiltre]);

  const secilebilirFirmalar = useMemo(
    () => firmalar.filter((f) => f.aktif || String(f.id) === String(firmaId)),
    [firmalar, firmaId]
  );

  function acKullaniciDrawer(k = null) {
    setHataMesaji('');
    if (k) {
      setDuzenlenen(k);
      setAdSoyad(k.ad_soyad || '');
      setTelefon('');
      setRol(k.rol || 'kullanici');
      setFirmaId(k.firma_id ? String(k.firma_id) : '');
      setHesapAktif(Boolean(k.aktif));
    } else {
      setDuzenlenen(null);
      setAdSoyad('');
      setTelefon('');
      setRol(isAdmin ? 'yonetici' : 'kullanici');
      const varsayilanFirma = isAdmin
        ? (firmalar.find((f) => f.aktif)?.id || '')
        : (currentUser?.firma_id || '');
      setFirmaId(varsayilanFirma ? String(varsayilanFirma) : '');
      setHesapAktif(true);
    }
    setDrawerOpen(true);
  }

  async function handleKaydet() {
    const temizAd = adSoyad.trim();
    const temizTel = telefon.trim();

    if (!temizAd) {
      setHataMesaji('Ad soyad alanı zorunludur.');
      return;
    }
    if (!duzenlenen && !temizTel) {
      setHataMesaji('Yeni kullanıcı için cep telefonu numarası zorunludur.');
      return;
    }
    if (rol !== 'admin' && !firmaId) {
      setHataMesaji('Yönetici ve saha kullanıcısı için anlaşmalı bir firma seçilmelidir.');
      return;
    }

    setKaydediliyor(true);
    setHataMesaji('');
    try {
      const res = await fetch('/fast/api/panel/users', {
        method: duzenlenen ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(duzenlenen ? { id: duzenlenen.id } : {}),
          ad_soyad: temizAd,
          ...(temizTel ? { telefon: temizTel } : {}),
          rol,
          firma_id: rol === 'admin' ? null : firmaId,
          aktif: hesapAktif,
        }),
      });
      const json = await res.json();
      if (!json.success) {
        setHataMesaji(json.error || 'Kullanıcı kaydedilemedi.');
      } else {
        toast.success(duzenlenen ? 'Kullanıcı yetkisi güncellendi.' : 'Yeni kullanıcı tanımlandı.');
        setDrawerOpen(false);
        await yukleVeriler();
        onDataChanged?.();
      }
    } catch {
      setHataMesaji('Bağlantı hatası oluştu.');
    } finally {
      setKaydediliyor(false);
    }
  }

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Kullanıcılar ve Yetkiler</h1>
          <p className="fadmin-subtitle">
            {isAdmin
              ? `${YAPI_ETIKETLERI[yapi]} alanındaki firma yöneticilerini, saha kullanıcılarını ve sistem adminlerini tanımlayın.`
              : 'Firmanızın saha ekibini ve kullanıcı erişim yetkilerini yönetin.'}
          </p>
        </div>
        <button
          type="button"
          className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
          onClick={() => acKullaniciDrawer(null)}
        >
          <Plus size={15} aria-hidden="true" />
          <span>Kullanıcı ekle</span>
        </button>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div className="fadmin-mini-grid">
        {isAdmin && (
          <div className="fadmin-mini">
            <h3>Sistem Admini</h3>
            <strong>{fmt(rolSayaclari.admin)}</strong>
            <small>Tüm platformun yönetimi</small>
          </div>
        )}
        <div className="fadmin-mini">
          <h3>Firma Yöneticisi</h3>
          <strong>{fmt(rolSayaclari.yonetici)}</strong>
          <small>Kendi firma portföyü ve saha ekibi</small>
        </div>
        <div className="fadmin-mini">
          <h3>Saha Kullanıcısı</h3>
          <strong>{fmt(rolSayaclari.kullanici)}</strong>
          <small>Yetkili portföyde CPR üretimi</small>
        </div>
      </div>

      <div className="fadmin-panel">
        <div className="fadmin-toolbar">
          <div className="fadmin-filters">
            <div className="fadmin-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Ad, firma veya rol ara"
                placeholder="Ad soyad, firma, rol veya son 4 hane ara..."
                value={arama}
                onChange={(e) => setArama(e.target.value)}
              />
            </div>

            <select
              className="fadmin-select"
              aria-label="Rol filtresi"
              value={rolFiltre}
              onChange={(e) => setRolFiltre(e.target.value)}
            >
              <option value="all">Tüm roller</option>
              {isAdmin && <option value="admin">Sistem Admini</option>}
              <option value="yonetici">Firma Yöneticisi</option>
              <option value="kullanici">Saha Kullanıcısı</option>
            </select>

            <select
              className="fadmin-select"
              aria-label="Erişim durumu filtresi"
              value={erisimFiltre}
              onChange={(e) => setErisimFiltre(e.target.value)}
            >
              <option value="all">Tüm erişimler</option>
              <option value="active">Erişim açık</option>
              <option value="passive">Erişim kapalı</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="fadmin-empty">
            <Loader2 size={18} className="ui-spin" aria-hidden="true" style={{ display: 'inline-block', marginRight: 8 }} />
            Kullanıcılar yükleniyor...
          </div>
        ) : (
          <>
            <div className="fadmin-table-wrap">
              <table className="fadmin-table">
                <thead>
                  <tr>
                    <th>Kullanıcı</th>
                    <th>Rol</th>
                    <th>Firma / yetki</th>
                    <th>Erişim</th>
                    <th>Son CPR işlemi</th>
                    <th>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrelenmis.length === 0 ? (
                    <tr>
                      <td colSpan={6}>
                        <div className="fadmin-empty">Kriterlere uygun kullanıcı bulunamadı.</div>
                      </td>
                    </tr>
                  ) : (
                    filtrelenmis.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong>{u.ad_soyad}</strong>
                          <small>{u.telefon_son4 ? `05•• ••• •• ${u.telefon_son4}` : '—'}</small>
                        </td>
                        <td>{ROL_ETIKET[u.rol] || u.rol}</td>
                        <td>
                          <strong>{u.firma_adi}</strong>
                          {u.rol !== 'admin' && u.yapilar?.length > 0 && (
                            <div className="fadmin-tagstack" style={{ marginTop: 4 }}>
                              {u.yapilar.map((yp) => (
                                <ScopeTag key={yp} yapi={yp} />
                              ))}
                            </div>
                          )}
                        </td>
                        <td>
                          <span className={`fadmin-badge ${u.erisim_acik ? 'fadmin-badge--on' : 'fadmin-badge--off'}`}>
                            {u.erisim_acik ? 'Erişim açık' : 'Erişim kapalı'}
                          </span>
                          {!u.erisim_acik && u.aktif && <small>Bağlı firma pasif</small>}
                        </td>
                        <td>{u.son_aktif || '—'}</td>
                        <td>
                          <button type="button" className="fadmin-btn" onClick={() => acKullaniciDrawer(u)}>
                            <span>Yönet</span>
                            <ArrowRight size={13} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="fadmin-table-foot">
              <span>{fmt(filtrelenmis.length)} kullanıcı gösteriliyor</span>
              <span>{YAPI_ETIKETLERI[yapi]}</span>
            </div>
          </>
        )}
      </div>

      <AdminDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        eyebrow={YAPI_ETIKETLERI[yapi]}
        title={duzenlenen ? 'Kullanıcı yönetimi' : 'Yeni kullanıcı tanımla'}
        subtitle="Rol, firma bağlantısı ve sisteme erişim durumu."
        footer={
          <>
            <button type="button" className="fadmin-btn" onClick={() => setDrawerOpen(false)} disabled={kaydediliyor}>
              Vazgeç
            </button>
            <button
              type="button"
              className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
              onClick={handleKaydet}
              disabled={kaydediliyor}
            >
              {kaydediliyor ? 'Kaydediliyor...' : 'Kaydet'}
            </button>
          </>
        }
      >
        <div className="fadmin-field">
          <label htmlFor="fadmin-uname">Ad soyad</label>
          <input
            id="fadmin-uname"
            className="fadmin-input"
            value={adSoyad}
            onChange={(e) => setAdSoyad(e.target.value)}
            placeholder="Ad Soyad"
          />
        </div>

        <div className="fadmin-field">
          <label htmlFor="fadmin-uphone">
            {duzenlenen ? `Cep telefonu (değiştirmek için girin · mevcut son 4: ${duzenlenen.telefon_son4 || '—'})` : 'Cep telefonu'}
          </label>
          <input
            id="fadmin-uphone"
            type="tel"
            className="fadmin-input"
            value={telefon}
            onChange={(e) => setTelefon(e.target.value)}
            placeholder="05xx xxx xx xx"
          />
        </div>

        <div className="fadmin-field">
          <label htmlFor="fadmin-urole">Rol</label>
          <select
            id="fadmin-urole"
            className="fadmin-input"
            value={rol}
            onChange={(e) => setRol(e.target.value)}
          >
            <option value="yonetici">Firma Yöneticisi</option>
            <option value="kullanici">Saha Kullanıcısı (Mümessil)</option>
            {isAdmin && <option value="admin">Sistem Admini</option>}
          </select>
        </div>

        {rol !== 'admin' && isAdmin && (
          <div className="fadmin-field">
            <label htmlFor="fadmin-ucompany">Anlaşmalı firma</label>
            <select
              id="fadmin-ucompany"
              className="fadmin-input"
              value={firmaId}
              onChange={(e) => setFirmaId(e.target.value)}
            >
              <option value="">Firma seçin...</option>
              {secilebilirFirmalar.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.firma_adi} {!f.aktif ? '(Pasif)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="fadmin-field">
          <label htmlFor="fadmin-uactive">Hesap durumu</label>
          <select
            id="fadmin-uactive"
            className="fadmin-input"
            value={hesapAktif ? 'true' : 'false'}
            onChange={(e) => setHesapAktif(e.target.value === 'true')}
          >
            <option value="true">Aktif</option>
            <option value="false">Pasif</option>
          </select>
        </div>

        <div className="fadmin-info-band">
          <Lock size={16} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Yetki sınırı</strong>
            Firma yöneticisi ve saha kullanıcısı yalnızca bağlı olduğu firmanın yetkili yapılarına erişir. Firma pasifse kullanıcı hesabı aktif olsa bile sisteme giriş yapamaz.
          </div>
        </div>

        {hataMesaji && (
          <p style={{ color: '#e30a17', fontSize: 12.5, fontWeight: 600, marginTop: 10 }}>
            {hataMesaji}
          </p>
        )}
      </AdminDrawer>
    </div>
  );
}
