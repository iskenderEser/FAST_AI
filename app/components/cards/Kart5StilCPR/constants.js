// app/components/cards/Kart5StilCPR/constants.js

export const STYLES = [
  { id: 'activist',   title: 'Activist',   badgeText: 'Yeni, deneyimsel, hızlı' },
  { id: 'reflector',  title: 'Reflector',  badgeText: 'Önce gözlem, sonra karar' },
  { id: 'theorist',   title: 'Theorist',   badgeText: 'Kılavuz, mekanizma, sebep-sonuç' },
  { id: 'pragmatist', title: 'Pragmatist', badgeText: 'Pratik, uygulanabilir, "işe yarar mı?"' }
];

export const NEDENLER = [
  { key: 'cpr_stile_uygun_degil', label: 'CPR stile uygun değildi',        group: 'sistem' },
  { key: 'cpr_cok_uzun',          label: 'CPR çok uzundu',                 group: 'sistem' },
  { key: 'cpr_cok_kisa',          label: 'CPR çok kısaydı',                group: 'sistem' },
  { key: 'cpr_klise',             label: 'CPR klişe geldi, özgün değildi', group: 'sistem' },
  { key: 'hasta_sesi_yansimaadi', label: "Hasta sesi CPR'a yansımadı",     group: 'sistem' },
  { key: 'yanlis_urun',           label: 'Yanlış ürün seçtim',             group: 'kullanici' },
  { key: 'yanlis_claim',          label: 'Yanlış claim seçtim',            group: 'kullanici' },
  { key: 'yanlis_stil',           label: 'Yanlış stil seçtim',             group: 'kullanici' },
  { key: 'rakip_hatali',          label: 'Rakip bilgisini hatalı girdim',  group: 'kullanici' },
];

export const STYLE_LABELS = {
  activist:   'Activist',
  reflector:  'Reflector',
  theorist:   'Theorist',
  pragmatist: 'Pragmatist',
};