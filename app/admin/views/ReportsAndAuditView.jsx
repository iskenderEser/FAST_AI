'use client';

import {
  Download,
  FileText,
  Check,
  Activity,
  Users,
  FlaskConical,
  Pill,
  Leaf,
  Loader2,
} from 'lucide-react';
import { useToast } from '../../components/ui/Toast';
import { ScopeBar, ScopeTag, YAPI_ETIKETLERI, DONEM_SECENEKLERI } from '../AdminDrawer';
import { TrendChartPanel, AcceptanceRingPanel, AuditRows } from './OverviewView';

const fmt = (n) => Number(n || 0).toLocaleString('tr-TR');

function RankPanel({ title, items = [], labelKey, valueKey = 'adet', color = '#003cbb', emptyText = 'Bu dönemde kayıt yok.' }) {
  const max = Math.max(1, ...items.map((x) => Number(x[valueKey] || 0)));
  return (
    <div className="fadmin-panel">
      <div className="fadmin-panel-head">
        <h2>{title}</h2>
      </div>
      <div className="fadmin-panel-body">
        {items.length === 0 ? (
          <div className="fadmin-empty">{emptyText}</div>
        ) : (
          items.map((item, idx) => {
            const val = Number(item[valueKey] || 0);
            const pct = Math.round((val / max) * 100);
            return (
              <div key={idx} className="fadmin-rank-row">
                <span title={item[labelKey]}>{item[labelKey]}</span>
                <div className="fadmin-progress">
                  <span style={{ width: `${pct}%`, background: color }} />
                </div>
                <b>{fmt(val)}</b>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export function ReportsView({
  yapi,
  onYapiChange,
  izinliYapilar,
  filtre,
  onFiltreChange,
  overviewData,
  loading,
  isAdmin,
  onNavigate,
}) {
  const { toast } = useToast();
  const performans = overviewData?.performans || {};
  const firmaRows = performans.firma_performansi || [];
  const mumessilRows = performans.mumessil_aktivitesi || [];

  function handleExportCsv() {
    const satirlar = [
      ['Dönem', 'Yapı', 'Firma', 'Saha Ekibi', 'Üretilen CPR', 'Arşivlenen CPR', 'Kabul Oranı'],
      ...(firmaRows.length > 0
        ? firmaRows.map((f) => [
            performans.donem_etiketi || filtre,
            YAPI_ETIKETLERI[yapi],
            f.firma_adi,
            f.saha_ekibi,
            f.uretilen,
            f.arsivlenen,
            `${f.kabul_orani}%`,
          ])
        : [[
            performans.donem_etiketi || filtre,
            YAPI_ETIKETLERI[yapi],
            'Toplam',
            performans.saha_ekibi || 0,
            performans.uretilen || 0,
            performans.arsivlenen || 0,
            `${performans.kabul_orani || 0}%`,
          ]]),
    ];

    const csv = '\ufeff' + satirlar
      .map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(';'))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FAST_${yapi}_kullanim_raporu.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Kullanım raporu CSV olarak indirildi.');
  }

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>Kullanım Raporları</h1>
          <p className="fadmin-subtitle">
            {YAPI_ETIKETLERI[yapi]} alanında dönem, anlaşmalı firma, mümessil, ürün ve öğrenme stili performansı.
          </p>
        </div>
        <button type="button" className="fadmin-btn" onClick={handleExportCsv}>
          <Download size={14} aria-hidden="true" />
          <span>CSV dışa aktar</span>
        </button>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div className="fadmin-section-head">
        <h2>{performans.donem_etiketi || 'Seçili Dönem'}</h2>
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
            Rapor yükleniyor...
          </div>
        </div>
      ) : (
        <>
          <div className="fadmin-metric-grid">
            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Toplam CPR</span>
                <FileText size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">{fmt(performans.uretilen)}</div>
              <div className="fadmin-metric-foot">{YAPI_ETIKETLERI[yapi]}</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Arşivlenen</span>
                <Check size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">{fmt(performans.arsivlenen)}</div>
              <div className="fadmin-metric-foot">PDF kaydedilen üretim</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Kabul oranı</span>
                <Activity size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">%{performans.kabul_orani || 0}</div>
              <div className="fadmin-metric-foot">Arşivleme başarısı</div>
            </div>

            <div className="fadmin-metric">
              <div className="fadmin-metric-top">
                <span>Saha ekibi</span>
                <Users size={16} color="#8797ad" aria-hidden="true" />
              </div>
              <div className="fadmin-metric-value">{fmt(performans.saha_ekibi)}</div>
              <div className="fadmin-metric-foot">Anlaşmalı firmalardaki aktif mümessil</div>
            </div>
          </div>

          <div className="fadmin-grid-2">
            <TrendChartPanel yapi={yapi} performans={performans} />
            <AcceptanceRingPanel
              yapi={yapi}
              performans={performans}
              onOpenQuality={() => onNavigate('quality')}
            />
          </div>

          {isAdmin && (
            <>
              <div className="fadmin-section-head">
                <h2>Anlaşmalı firma performansı</h2>
              </div>
              <div className="fadmin-panel">
                <div className="fadmin-table-wrap">
                  <table className="fadmin-table">
                    <thead>
                      <tr>
                        <th>Firma</th>
                        <th>Yetkili yapılar</th>
                        <th>Saha ekibi</th>
                        <th>Üretilen CPR</th>
                        <th>Arşivlenen</th>
                        <th>Kabul oranı</th>
                      </tr>
                    </thead>
                    <tbody>
                      {firmaRows.length === 0 ? (
                        <tr>
                          <td colSpan={6}>
                            <div className="fadmin-empty">
                              {YAPI_ETIKETLERI[yapi]} alanında henüz anlaşmalı (aktif) firma bulunmuyor.
                            </div>
                          </td>
                        </tr>
                      ) : (
                        firmaRows.map((f) => (
                          <tr key={f.id}>
                            <td>
                              <strong>{f.firma_adi}</strong>
                              <small>Giriş kodu: <code>{f.firma_kodu}</code></small>
                            </td>
                            <td>
                              <div className="fadmin-tagstack">
                                {f.yapilar.map((yp) => (
                                  <ScopeTag key={yp} yapi={yp} />
                                ))}
                              </div>
                            </td>
                            <td>{fmt(f.saha_ekibi)}</td>
                            <td>{fmt(f.uretilen)}</td>
                            <td>{fmt(f.arsivlenen)}</td>
                            <td>
                              <span className={`fadmin-badge ${f.kabul_orani >= 40 ? 'fadmin-badge--on' : f.uretilen > 0 ? 'fadmin-badge--warn' : 'fadmin-badge--off'}`}>
                                %{f.kabul_orani}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          <div className="fadmin-report-grid">
            <RankPanel
              title="Hekim öğrenme stili dağılımı"
              items={performans.stil_dagilimi || []}
              labelKey="label"
              color={yapi === 'teg' ? '#168b85' : '#003cbb'}
            />
            <RankPanel
              title={yapi === 'teg' ? 'En sık günlük ihtiyaç cümleleri' : 'En sık hasta şikâyeti cümleleri'}
              items={performans.yakinma_dagilimi || []}
              labelKey="metin"
              color="#ff751f"
            />
          </div>

          <div className="fadmin-report-grid">
            <RankPanel
              title="En çok CPR üretilen ürünler"
              items={performans.urun_dagilimi || []}
              labelKey="urun_adi"
              color={yapi === 'teg' ? '#168b85' : '#003cbb'}
            />

            <div className="fadmin-panel">
              <div className="fadmin-panel-head">
                <div>
                  <h2>Mümessil aktivitesi</h2>
                  <p>Üretim, arşiv ve son kullanım zamanı</p>
                </div>
              </div>
              <div className="fadmin-panel-body">
                {mumessilRows.length === 0 ? (
                  <div className="fadmin-empty">Bu yapıya tanımlı saha kullanıcısı bulunmuyor.</div>
                ) : (
                  mumessilRows.slice(0, 12).map((m) => (
                    <div key={m.id} className="fadmin-audit-row">
                      <div className="fadmin-audit-icon">
                        <Users size={15} aria-hidden="true" />
                      </div>
                      <div className="fadmin-audit-body">
                        <strong>{m.ad_soyad}</strong>
                        <p>{m.firma_adi} · {m.son_aktivite}</p>
                        <p>{fmt(m.uretilen)} CPR · {fmt(m.arsivlenen)} arşiv · %{m.kabul_orani} kabul</p>
                      </div>
                      <span className={`fadmin-badge ${m.erisim_acik ? 'fadmin-badge--on' : 'fadmin-badge--off'}`}>
                        {m.erisim_acik ? 'Aktif' : 'Kapalı'}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function QualityView({
  yapi,
  onYapiChange,
  izinliYapilar,
  filtre,
  onFiltreChange,
  overviewData,
  onNavigate,
  onOpenProducts,
}) {
  const performans = overviewData?.performans || {};
  const kalite = performans.kalite || {};
  const sysDetay = kalite.sys_detay || [];
  const usrDetay = kalite.usr_detay || [];

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>AI Kalite Denetimi</h1>
          <p className="fadmin-subtitle">
            {YAPI_ETIKETLERI[yapi]} alanında arşivlenmeyen veya yeniden üretilen CPR bildirimlerini ayrıştırın.
          </p>
        </div>
        <button
          type="button"
          className={`fadmin-btn ${yapi === 'teg' ? 'fadmin-btn--teg' : 'fadmin-btn--primary'}`}
          onClick={() => onNavigate('test')}
        >
          <FlaskConical size={15} aria-hidden="true" />
          <span>Canlı test</span>
        </button>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div className="fadmin-section-head">
        <h2>Geri bildirim analizi ({performans.donem_etiketi || 'Seçili dönem'})</h2>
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

      <div className="fadmin-mini-grid">
        <div className="fadmin-mini">
          <h3>Arşivlenmeyen CPR</h3>
          <strong>{fmt(kalite.arsivlenmeyen)}</strong>
          <small>PDF olarak kaydedilmeyen üretim</small>
        </div>
        <div className="fadmin-mini">
          <h3>AI / sistem kaynaklı</h3>
          <strong>%{kalite.sys_oran || 0}</strong>
          <small>Prompt, üslup ve üretim zinciri</small>
        </div>
        <div className="fadmin-mini">
          <h3>Kullanıcı seçim kaynaklı</h3>
          <strong>%{kalite.usr_oran || 0}</strong>
          <small>Ürün, claim, stil veya rakip seçimi</small>
        </div>
      </div>

      <div className="fadmin-report-grid">
        <div className="fadmin-panel">
          <div className="fadmin-panel-head">
            <div>
              <h2>Sistem / yapay zekâ kaynaklı</h2>
              <p>Üretim kalitesi ve öğrenme stili uyumu</p>
            </div>
            <span className="fadmin-badge fadmin-badge--bad">%{kalite.sys_oran || 0}</span>
          </div>
          <div className="fadmin-panel-body">
            {sysDetay.map((item) => (
              <div key={item.key} className="fadmin-rank-row">
                <span>{item.label}</span>
                <div className="fadmin-progress">
                  <span style={{ width: `${item.yuzde}%`, background: '#e30a17' }} />
                </div>
                <b>{fmt(item.adet)}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="fadmin-panel">
          <div className="fadmin-panel-head">
            <div>
              <h2>Kullanıcı seçim kaynaklı</h2>
              <p>Girdi, ürün, yakınma ve rakip seçimi</p>
            </div>
            <span className="fadmin-badge fadmin-badge--warn">%{kalite.usr_oran || 0}</span>
          </div>
          <div className="fadmin-panel-body">
            {usrDetay.map((item) => (
              <div key={item.key} className="fadmin-rank-row">
                <span>{item.label}</span>
                <div className="fadmin-progress">
                  <span style={{ width: `${item.yuzde}%`, background: '#ff751f' }} />
                </div>
                <b>{fmt(item.adet)}</b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="fadmin-section-head">
        <h2>Resmi kaynak ve mevzuat kontrol alanları</h2>
      </div>
      <div className="fadmin-panel">
        <div className="fadmin-panel-body">
          {izinliYapilar.map((s) => {
            const isMed = s === 'med';
            return (
              <div key={s} className="fadmin-audit-row">
                <div className="fadmin-audit-icon" style={{ color: isMed ? '#003cbb' : '#168b85' }}>
                  {isMed ? <Pill size={16} aria-hidden="true" /> : <Leaf size={16} aria-hidden="true" />}
                </div>
                <div className="fadmin-audit-body">
                  <strong>{YAPI_ETIKETLERI[s]}</strong>
                  <p>
                    {isMed
                      ? 'Resmi TİTCK KÜB, onaylı endikasyon, pozoloji, özel popülasyon kısıtları, 4. seviye ATC ve PubMed kanıt denetimi'
                      : 'Etiket bileşeni, %BRD ve nicel yasal eşikler, yaş sınırı, resmi sağlık beyanı ve hastalık iddiası yasağı denetimi'}
                  </p>
                </div>
                <button type="button" className="fadmin-text-link" onClick={() => onOpenProducts(s)}>
                  <span>Kart denetimi</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function AuditLogView({ yapi, onYapiChange, izinliYapilar, overviewData }) {
  const denetim = overviewData?.denetim_izi || [];

  return (
    <div>
      <div className="fadmin-page-heading">
        <div>
          <h1>İşlem Geçmişi</h1>
          <p className="fadmin-subtitle">
            {YAPI_ETIKETLERI[yapi]} alanında firma, katalog, resmi içerik kartı ve kullanıcı yetki hareketlerinin denetim izi.
          </p>
        </div>
      </div>

      <ScopeBar yapi={yapi} onChange={onYapiChange} izinliYapilar={izinliYapilar} />

      <div className="fadmin-panel">
        <div className="fadmin-panel-head">
          <h2>Yönetim ve sistem aktiviteleri</h2>
          <span style={{ fontSize: 12, color: '#64748b' }}>{fmt(denetim.length)} kayıt</span>
        </div>
        <div className="fadmin-panel-body">
          <AuditRows items={denetim} limit={80} />
        </div>
      </div>
    </div>
  );
}
