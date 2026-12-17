export function normalizeSearchText(text) {
  if (text === null || text === undefined) return '';
  return String(text)
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function normalizeOptions(options = [], value = '', preserveLegacyValue = true) {
  const normalized = options.map((opt) => {
    if (typeof opt === 'string') {
      return { value: opt, label: opt, group: '', searchText: opt, disabled: false };
    }
    return {
      value: opt.value !== undefined && opt.value !== null ? String(opt.value) : '',
      label: opt.label !== undefined && opt.label !== null ? String(opt.label) : '',
      group: opt.group || '',
      searchText: opt.searchText || opt.label || '',
      disabled: !!opt.disabled,
    };
  });

  const currentVal = value !== undefined && value !== null ? String(value) : '';
  if (preserveLegacyValue && currentVal && !normalized.some((o) => o.value === currentVal)) {
    normalized.unshift({
      value: currentVal,
      label: `${currentVal} (Mevcut kayıt)`,
      displayLabel: currentVal,
      group: '',
      searchText: currentVal,
      disabled: false,
      isLegacy: true,
    });
  }

  return normalized;
}

export function filterAndGroupOptions(normalizedOptions = [], query = '') {
  const q = normalizeSearchText(query);
  const filtered = !q
    ? normalizedOptions
    : normalizedOptions.filter((opt) => {
        const haystack = normalizeSearchText(`${opt.label} ${opt.searchText} ${opt.group}`);
        return haystack.includes(q);
      });

  const groups = [];
  const groupMap = new Map();

  for (const opt of filtered) {
    const key = opt.group || '__ungrouped__';
    if (!groupMap.has(key)) {
      const bucket = { group: opt.group || '', options: [] };
      groupMap.set(key, bucket);
      groups.push(bucket);
    }
    groupMap.get(key).options.push(opt);
  }

  return { filtered, groups };
}
