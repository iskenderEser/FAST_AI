import { formatEtkenMaddeKubTr, splitEtkenMaddeComponentsTr } from './etkenMaddeUtils.js';

export function groupFarmasotikFormlar(formlar = []) {
  const gruplar = [];
  const grupMap = new Map();

  for (const form of formlar) {
    const grupAdi = form.grup || 'Diğer';
    if (!grupMap.has(grupAdi)) {
      const liste = [];
      grupMap.set(grupAdi, liste);
      gruplar.push({ grup: grupAdi, formlar: liste });
    }
    grupMap.get(grupAdi).push(form);
  }

  return gruplar;
}

export function buildRakipBilgisi({ rakip, rakip_etken, rakip_form } = {}) {
  const ad = typeof rakip === 'string' ? rakip.trim() : '';
  const etkenRaw = typeof rakip_etken === 'string' ? rakip_etken.trim() : '';
  const etken = formatEtkenMaddeKubTr(etkenRaw);
  const bilesenSayisi = splitEtkenMaddeComponentsTr(etkenRaw).length;
  const form = typeof rakip_form === 'string' ? rakip_form.trim() : '';

  const detaylar = [etken, form].filter(Boolean);

  let temel = 'belirtilmedi';
  if (ad) {
    temel = detaylar.length > 0 ? `${ad} (${detaylar.join(', ')})` : ad;
  } else if (detaylar.length > 0) {
    temel = detaylar.join(', ');
  }

  if (bilesenSayisi >= 2 && etken) {
    return `${temel}\n- Sabit Kombinasyon Yazım Kuralı: Rakip etken madde sabit kombinasyondur ("${etken}"). Metin içinde iki ayrı ilaç gibi "ve" bağlacıyla ("... ve ...") ASLA ayırma; tire ile tek bir sabit kombinasyon olarak ("${etken}") yaz.`;
  }

  return temel;
}
