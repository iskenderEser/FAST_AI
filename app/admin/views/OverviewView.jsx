'use client';

import {
  Pill,
  Leaf,
  ArrowRight,
  FlaskConical,
  FileText,
  Check,
  Activity,
  Building2,
  Users,
  ShieldCheck,
  RefreshCw,
  Box,
  Loader2,
} from 'lucide-react';
import { ScopeBar, YAPI_ETIKETLERI, DONEM_SECENEKLERI } from '../AdminDrawer';

const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

const AUDIT_IKONLARI = {
  file: FileText,
  shield: ShieldCheck,
  building: Building2,
  users: Users,
  refresh: RefreshCw,
  box: Box,
  activity: Activity,
};

export function AuditRows({ items = [], limit = 10 }) {
  const dilim = (items || []).slice(0, limit);
  if (dilim.length === 0) {
    return <div className="fadmin-empty">Bu yapı için henüz işlem kaydı bulunmuyor.</div>;
  }

  return dilim.map((x, idx) => {
    const Ikon = AUDIT_IKONLARI[x.ikon] || Activity;
    return (
      <div key={x.id || idx} className="fadmin-audit-row">
        <div className="fadmin-audit-icon">
          <Ikon size={15} aria-hidden="true" />
        </div>
        <div className="fadmin-audit-body">
          <strong>{x.baslik}</strong>
          <p>{x.detay}</p>
        </div>
        <div className="fadmin-audit-time">{x.zaman_etiketi || '—'}</div>
      </div>
    );
  });
}

export function TrendChartPanel({ yapi, performans, onOpenReports }) {
  const labels = performans?.trend?.labels || [];
  const uretilenArr = performans?.trend?.uretilen || [];
  const arsivlenenArr = performans?.trend?.arsivlenen || [];
  const tepeHam = Math.max(4, ...uretilenArr, ...arsivlenenArr);
  const max = Math.ceil(tepeHam / 4) * 4;
  const yAdimlar = [max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0];

  const barAnaRenk = yapi === 'teg' ? '#168b85' : '#003cbb';
  const barArsivRenk = '#ff751f';

  return (
    <div className="fadmin-panel">
      <div className="fadmin-panel-head">
        <div>
          <h2>CPR üretim ve arşivleme</h2>
          <p>{performans?.donem_etiketi || 'Dönem'} · {YAPI_ETIKETLERI[yapi]}</p>
        </div>
        {onOpenReports && (
          <button type="button" className="fadmin-text-link" onClick={onOpenReports}>
            <span>Raporu aç</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="fadmin-panel-body">
        <div className="fadmin-chart-legend">
          <span>
            <i className="fadmin-dot" style={{ background: barAnaRenk }} />
            Üretilen CPR
          </span>
          <span>
            <i className="fadmin-dot" style={{ background: barArsivRenk }} />
            Arşivlenen CPR
          </span>
        </div>
        <div className="fadmin-chart">
          <div className="fadmin-chart-y">
            {yAdimlar.map((v, idx) => (
              <span key={idx}>{v}</span>
            ))}
          </div>
          <div className="fadmin-plot">
            <div className="fadmin-gridlines">
              {[0, 1, 2, 3, 4].map((g) => (
                <div key={g} className="fadmin-gridline" />
              ))}
            </div>
            {labels.map((lbl, idx) => {
              const u = uretilenArr[idx] || 0;
              const a = arsivlenenArr[idx] || 0;
              const uPct = u > 0 ? Math.max(4, Math.round((u / max) * 100)) : 0;
              const aPct = a > 0 ? Math.max(4, Math.round((a / max) * 100)) : 0;
              return (
                <div key={lbl} className="fadmin-plotgroup">
                  <div className="fadmin-bars">
                    <div
                      className="fadmin-bar"
                      style={{ height: `${uPct}%`, background: barAnaRenk }}
                      title={`${lbl} · Üretilen: ${u}`}
                    />
                    <div
                      className="fadmin-bar"
                      style={{ height: `${aPct}%`, background: barArsivRenk }}
                      title={`${lbl} · Arşivlenen: ${a}`}
                    />
                  </div>
                  <div className="fadmin-plotlabel">{lbl}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export function AcceptanceRingPanel({ yapi, performans, onOpenQuality }) {
  const uretilen = performans?.uretilen || 0;
  const arsivlenen = performans?.arsivlenen || 0;
  const oran = performans?.kabul_orani || 0;
  const arsivlenmeyen = Math.max(0, uretilen - arsivlenen);
  const sysOran = performans?.kalite?.sys_oran || 0;
  const usrOran = performans?.kalite?.usr_oran || 0;
  const halkaRenk = yapi === 'teg' ? '#168b85' : '#003cbb';

  return (
    <div className="fadmin-panel">
      <div className="fadmin-panel-head">
        <div>
          <h2>CPR kabul ve kullanım</h2>
          <p>PDF arşivlenen / toplam üretilen</p>
        </div>
        <Activity size={17} color="#64748b" aria-hidden="true" />
      </div>
      <div className="fadmin-panel-body">
        <div className="fadmin-ring-row">
          <div
            className="fadmin-ring"
            style={{ background: `conic-gradient(${halkaRenk} 0 ${oran}%, #e9edf4 ${oran}% 100%)` }}
          >
            <div className="fadmin-ring-inner">
              <strong>%{oran}</strong>
              <span>Kabul oranı</span>
            </div>
          </div>
          <div className="fadmin-ring-labels">
            <div className="fadmin-ring-label">
              <i className="fadmin-dot" style={{ background: halkaRenk }} />
              <span>Arşivlenen</span>
              <b>{fmt(arsivlenen)}</b>
            </div>
            <div className="fadmin-ring-label">
              <i className="fadmin-dot" style={{ background: '#dce3ed' }} />
              <span>Arşivlenmeyen</span>
              <b>{fmt(arsivlenmeyen)}</b>
            </div>
          </div>
        </div>

        <div className="fadmin-quality-list">
          <div className="fadmin-quality-row">
            <span>AI / sistem kaynaklı nedenler</span>
            <b>%{sysOran}</b>
            <div className="fadmin-progress">
              <span style={{ width: `${sysOran}%`, background: '#e30a17' }} />
            </div>
          </div>
          <div className="fadmin-quality-row">
            <span>Kullanıcı seçim kaynaklı nedenler</span>
            <b>%{usrOran}</b>
            <div className="fadmin-progress">
              <span style={{ width: `${usrOran}%`, background: '#ff751f' }} />
            </div>
          </div>
        </div>

        {onOpenQuality && (
          <button
            type="button"
            className="fadmin-text-link"
            style={{ marginTop: '14px' }}
            onClick={onOpenQuality}
          >
            <span>Kalite nedenlerini incele</span>
            <ArrowRight size={13} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function StructureCard({ tip, secili, ozet, onSelect, onOpenProducts }) {
  const isMed = tip === 'med';
  const kaynakEtiketler = isMed
    ? ['Resmi KÜB', '4. seviye ATC', 'Onaylı endikasyon', 'PubMed']
    : ['Etiket bileşeni', '%BRD / eşikler', 'Resmi sağlık beyanları', 'PubMed'];

  return (
    <article
      className={`fadmin-structure fadmin-structure--${tip}${secili ? ' fadmin-structure--selected' : ''}`}
      onClick={() => onSelect(tip)}
    >
      <div className="fadmin-structure-top">
        <div className="fadmin-structure-icon">
          {isMed ? <Pill size={22} aria-hidden="true" /> : <Leaf size={22} aria-hidden="true" />}
        </div>
        <div>
          <h2>{YAPI_ETIKETLERI[tip]}</h2>
          <div className="fadmin-structure-sub">
            {isMed
              ? 'TİTCK ruhsatlı ilaçlar · Tanı sonrası reçeteleme iletişimi'
              : 'Kayıtlı takviyeler · Hastalık ve tedavi iddiası içermez'}
          </div>
        </div>
        <button
          type="button"
          className="fadmin-arrow-btn"
          aria-label={`${YAPI_ETIKETLERI[tip]} kataloğunu aç`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenProducts(tip);
          }}
        >
          <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="fadmin-source-line">
        {kaynakEtiketler.map((etiket) => (
          <span key={etiket} className="fadmin-source-tag">
            {etiket}
          </span>
        ))}
      </div>

      <div className="fadmin-structure-stat">
        <div>
          <strong>{fmt(ozet?.anlasmali_firma)}</strong>
          <span>Anlaşmalı firma</span>
        </div>
        <div>
          <strong>{fmt(ozet?.katalog_urunu)}</strong>
          <span>Katalog ürünü</span>
        </div>
        <div>
          <strong>
            {fmt(ozet?.hazir_kart)} / {fmt(ozet?.katalog_urunu)}
          </strong>
          <span>Hazır içerik kartı</span>
        </div>
      </div>
    </article>
  );
}

export default function OverviewView({
  yapi,
  onYapiChange,
  izinliYapilar,
  filtre,
  onFiltreChange,
  overviewData,
  loading,
  isAdmin,
  onNavigate,
  onOpenProducts,
}) {
  const performans = overviewData?.performans || {};
  const yapilar = overviewData?.yapilar || {};
  const denetim = overviewData?.denetim_izi || [];

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Genel Bakış</h1>
          <p className="fadmin-subtitle">
            {isAdmin
              ? 'Beşeri Tıbbi Ürünler ve Takviye Edici Gıdalar yapılarında firma, katalog, kullanım ve AI kalite yönetimi.'
              : 'Firmanızın ürün portföyü, saha kullanımı ve AI üretim kalitesi özeti.'}
          </p>
        </div>
        <button
          type="button"
          className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
          onClick={() => onNavigate('test')}
        >
          <FlaskConical size={15} aria-hidden="true" />
          <span>Canlı test başlat</span>
        </button>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div
        className="fadmin-structures"
        style={izinliYapilar.length === 1 ? { gridTemplateColumns: '1fr' } : undefined}
      >
        {izinliYapilar.includes('med') && (
          <StructureCard
            tip="med"
            secili={yapi === 'med'}
            ozet={yapilar.med}
            onSelect={onYapiChange}
            onOpenProducts={onOpenProducts}
          />
        )}
        {izinliYapilar.includes('teg') && (
          <StructureCard
            tip="teg"
            secili={yapi === 'teg'}
            ozet={yapilar.teg}
            onSelect={onYapiChange}
            onOpenProducts={onOpenProducts}
          />
        )}
      </div>

      <div className="fadmin-section-head">
        <h2>{YAPI_ETIKETLERI[yapi]} · Performans</h2>
        <select
          className="fadmin-select"
          aria-label="Rapor dönemi"
          value={filtre}
          onChange={(e) => onFiltreChange(e.target.value)}
        >
          {DONEM_SECENEKLERI.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      {loading && !overviewData ? (
        <div className="fadmin-panel">
          <div className="fadmin-empty">
            <Loader2 size={18} className="ui-spin" aria-hidden="true" style={{ display: 'inline-block', marginRight: 8 }} />
            Canlı veriler yükleniyor...
          </div>
        </div>
      ) : (
        <>
          <div className="fadmin-metric-grid">
            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Üretilen CPR</span>
                <FileText size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">{fmt(performans.uretilen)}</div>
              <div className="fadmin-metric-foot">{performans.donem_etiketi || 'Seçili dönem'}</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>PDF arşivlenen</span>
                <Check size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">{fmt(performans.arsivlenen)}</div>
              <div className="fadmin-metric-foot">Onaylanıp kaydedilen CPR</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Kabul oranı</span>
                <Activity size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">%{performans.kabul_orani || 0}</div>
              <div className="fadmin-metric-foot">Arşivleme / toplam üretim</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>{isAdmin ? 'Anlaşmalı firma' : 'Aktif saha ekibi'}</span>
                <Building2 size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">
                {fmt(isAdmin ? performans.anlasmali_firma : performans.saha_ekibi)}
              </div>
              <div className="fadmin-metric-foot">
                {isAdmin ? `${fmt(performans.saha_ekibi)} aktif saha kullanıcısı` : YAPI_ETIKETLERI[yapi]}
              </div>
            </div>
          </div>

          <div className="fadmin-grid-2">
            <TrendChartPanel
              yapi={yapi}
              performans={performans}
              onOpenReports={() => onNavigate('reports')}
            />
            <AcceptanceRingPanel
              yapi={yapi}
              performans={performans}
              onOpenQuality={() => onNavigate('quality')}
            />
          </div>

          <div className="fadmin-grid-2">
            <div className="fadmin-panel">
              <div className="fadmin-panel-head">
                <div>
                  <h2>Son yönetim ve sistem işlemleri</h2>
                  <p>{YAPI_ETIKETLERI[yapi]} denetim izi</p>
                </div>
                {isAdmin && (
                  <button type="button" className="fadmin-text-link" onClick={() => onNavigate('audit')}>
                    <span>Tümü</span>
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="fadmin-panel-body">
                <AuditRows items={denetim} limit={5} />
              </div>
            </div>

            <div className="fadmin-panel">
              <div className="fadmin-panel-head">
                <div>
                  <h2>Resmi içerik kontrolü</h2>
                  <p>Kart hazırlığı ve katalog durumu</p>
                </div>
              </div>
              <div className="fadmin-panel-body">
                {izinliYapilar.map((s) => {
                  const st = yapilar[s] || {};
                  const isMed = s === 'med';
                  return (
                    <div key={s} className="fadmin-audit-row">
                      <div
                        className="fadmin-audit-icon"
                        style={{ color: isMed ? '#003cbb' : '#168b85', background: isMed ? '#eff4ff' : '#e9f7f5' }}
                      >
                        {isMed ? <Pill size={16} aria-hidden="true" /> : <Leaf size={16} aria-hidden="true" />}
                      </div>
                      <div className="fadmin-audit-body">
                        <strong>{YAPI_ETIKETLERI[s]}</strong>
                        <p>
                          {fmt(st.hazir_kart)} hazır kart · {fmt(st.inceleme_kart)} inceleme/uyarılı · {fmt(st.tanitimda_urun)} tanıtımda ürün
                        </p>
                      </div>
                      <button type="button" className="fadmin-text-link" onClick={() => onOpenProducts(s)}>
                        <span>İncele</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
