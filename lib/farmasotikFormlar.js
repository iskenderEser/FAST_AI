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
  const etken = typeof rakip_etken === 'string' ? rakip_etken.trim() : '';
  const form = typeof rakip_form === 'string' ? rakip_form.trim() : '';

  const detaylar = [etken, form].filter(Boolean);

  if (ad) {
    return detaylar.length > 0 ? `${ad} (${detaylar.join(', ')})` : ad;
  }

  if (detaylar.length > 0) {
    return detaylar.join(', ');
  }

  return 'belirtilmedi';
}
