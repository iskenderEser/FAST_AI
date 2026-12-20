// lib/etkenMaddeUtils.js
// Türkçe etken madde (INN) yazım normalizasyonu, düz boşluklu kombinasyon algılama
// ve TİTCK KÜB uyumlu tireli sabit kombinasyon biçimlendirme yardımcıları.

export const TR_TO_EN_MOLECULES = {
  // Çok kelimeli tekil moleküller (önce eşleşmesi için uzun anahtarlar)
  'klavulanik asit': 'clavulanate',
  'asetilsalisilik asit': 'aspirin',
  'valproik asit': 'valproate',
  'fusidik asit': 'fusidic acid',
  'traneksamik asit': 'tranexamic acid',
  'folik asit': 'folic acid',
  'mikofenolik asit': 'mycophenolic acid',
  'alendronik asit': 'alendronate',
  'ibandronik asit': 'ibandronate',
  'zoledronik asit': 'zoledronic acid',
  'dimetil fumarat': 'dimethyl fumarate',
  'sefuroksim aksetil': 'cefuroxime',

  // Kardiyovasküler
  'apiksaban': 'apixaban',
  'rivaroksaban': 'rivaroxaban',
  'edoksaban': 'edoxaban',
  'dabigatran': 'dabigatran',
  'tikagrelor': 'ticagrelor',
  'klopidogrel': 'clopidogrel',
  'prasugrel': 'prasugrel',
  'ivabradin': 'ivabradine',
  'ranolazin': 'ranolazine',
  'sakubitril': 'sacubitril',
  'valsartan': 'valsartan',
  'amlodipin': 'amlodipine',
  'nifedipin': 'nifedipine',
  'lerkanidipin': 'lercanidipine',
  'felodipin': 'felodipine',
  'benidipin': 'benidipine',
  'kandesartan': 'candesartan',
  'telmisartan': 'telmisartan',
  'irbesartan': 'irbesartan',
  'olmesartan': 'olmesartan',
  'losartan': 'losartan',
  'ramipril': 'ramipril',
  'perindopril': 'perindopril',
  'enalapril': 'enalapril',
  'lisinopril': 'lisinopril',
  'zofenopril': 'zofenopril',
  'trandolapril': 'trandolapril',
  'hidroklorotiyazid': 'hydrochlorothiazide',
  'indapamid': 'indapamide',
  'klortalidon': 'chlorthalidone',
  'furosemid': 'furosemide',
  'torasemid': 'torsemide',
  'spironolakton': 'spironolactone',
  'eplerenon': 'eplerenone',
  'finerenon': 'finerenone',
  'verisiguat': 'vericiguat',
  'mavakamten': 'mavacamten',
  'tafamidis': 'tafamidis',
  'karvedilol': 'carvedilol',
  'metoprolol': 'metoprolol',
  'bisoprolol': 'bisoprolol',
  'nebivolol': 'nebivolol',
  'propranolol': 'propranolol',
  'atenolol': 'atenolol',
  'atorvastatin': 'atorvastatin',
  'rosuvastatin': 'rosuvastatin',
  'simvastatin': 'simvastatin',
  'pravastatin': 'pravastatin',
  'pitavastatin': 'pitavastatin',
  'ezetimib': 'ezetimibe',
  'fenofibrat': 'fenofibrate',
  'enoksaparin': 'enoxaparin',
  'fondaparinuks': 'fondaparinux',
  'diosmin': 'diosmin',
  'hesperidin': 'hesperidin',

  // Metabolik / Diyabet
  'dapagliflozin': 'dapagliflozin',
  'empagliflozin': 'empagliflozin',
  'kanagliflozin': 'canagliflozin',
  'ertugliflozin': 'ertugliflozin',
  'metformin': 'metformin',
  'sitagliptin': 'sitagliptin',
  'vildagliptin': 'vildagliptin',
  'linagliptin': 'linagliptin',
  'saksagliptin': 'saxagliptin',
  'alogliptin': 'alogliptin',
  'pioglitazon': 'pioglitazone',
  'semaglutid': 'semaglutide',
  'liraglutid': 'liraglutide',
  'dulaglutid': 'dulaglutide',
  'eksenatid': 'exenatide',
  'tirzepatid': 'tirzepatide',
  'gliklazid': 'gliclazide',
  'glimepirid': 'glimepiride',
  'glipizid': 'glipizide',
  'repaglinid': 'repaglinide',
  'akarboz': 'acarbose',

  // Onkoloji
  'alektinib': 'alectinib',
  'osimertinib': 'osimertinib',
  'erlotinib': 'erlotinib',
  'gefitinib': 'gefitinib',
  'afatinib': 'afatinib',
  'krizotinib': 'crizotinib',
  'brigatinib': 'brigatinib',
  'lorlatinib': 'lorlatinib',
  'sotorasib': 'sotorasib',
  'kapmatinib': 'capmatinib',
  'selperkatinib': 'selpercatinib',
  'entrektinib': 'entrectinib',
  'amivantamab': 'amivantamab',
  'pembrolizumab': 'pembrolizumab',
  'nivolumab': 'nivolumab',
  'atezolizumab': 'atezolizumab',
  'durvalumab': 'durvalumab',
  'pemetreksed': 'pemetrexed',
  'karboplatin': 'carboplatin',
  'sisplatin': 'cisplatin',
  'paklitaksel': 'paclitaxel',
  'dosetaksel': 'docetaxel',
  'ribosiklib': 'ribociclib',
  'palbosiklib': 'palbociclib',
  'abemasiklib': 'abemaciclib',
  'alpelisib': 'alpelisib',
  'tukatinib': 'tucatinib',
  'olaparib': 'olaparib',
  'talazoparib': 'talazoparib',
  'elasestrant': 'elacestrant',
  'trastuzumab': 'trastuzumab',
  'pertuzumab': 'pertuzumab',
  'lapatinib': 'lapatinib',
  'neratinib': 'neratinib',
  'tamoksifen': 'tamoxifen',
  'letrozol': 'letrozole',
  'anastrozol': 'anastrozole',
  'eksemestan': 'exemestane',
  'fulvestrant': 'fulvestrant',
  'kapesitabin': 'capecitabine',
  'apalutamid': 'apalutamide',
  'enzalutamid': 'enzalutamide',
  'darolutamid': 'darolutamide',
  'bikalutamid': 'bicalutamide',
  'flutamid': 'flutamide',
  'abirateron': 'abiraterone',
  'relugoliks': 'relugolix',
  'löprolid': 'leuprolide',
  'goserelin': 'goserelin',
  'degareliks': 'degarelix',
  'kabazitaksel': 'cabazitaxel',

  // Niş Pazarlar
  'masitentan': 'macitentan',
  'bosentan': 'bosentan',
  'ambrisentan': 'ambrisentan',
  'seleksipag': 'selexipag',
  'riosiguat': 'riociguat',
  'nintedanib': 'nintedanib',
  'pirfenidon': 'pirfenidone',
  'upadasitinib': 'upadacitinib',
  'tofasitinib': 'tofacitinib',
  'barisitinib': 'baricitinib',
  'apremilast': 'apremilast',
  'sekukinumab': 'secukinumab',
  'iksekizumab': 'ixekizumab',
  'guselkumab': 'guselkumab',
  'risankizumab': 'risankizumab',
  'anifrolumab': 'anifrolumab',
  'belimumab': 'belimumab',
  'kanakinumab': 'canakinumab',
  'adalimumab': 'adalimumab',
  'infliksimab': 'infliximab',
  'etanersept': 'etanercept',
  'golimumab': 'golimumab',
  'sertolizumab': 'certolizumab',
  'tosilizumab': 'tocilizumab',
  'abatasept': 'abatacept',
  'rituksimab': 'rituximab',
  'metotreksat': 'methotrexate',
  'leflunomid': 'leflunomide',
  'sulfasalazin': 'sulfasalazine',
  'hidroksiklorokin': 'hydroxychloroquine',
  'kolşisin': 'colchicine',
  'siklosporin': 'cyclosporine',
  'okrelizumab': 'ocrelizumab',
  'ofatumumab': 'ofatumumab',
  'natalizumab': 'natalizumab',
  'fingolimod': 'fingolimod',
  'siponimod': 'siponimod',
  'kladribin': 'cladribine',
  'nusinersen': 'nusinersen',

  // Enfeksiyon, NSAID, GİS, Solunum, Dermatoloji, Üroloji, CNS
  'amoksisilin': 'amoxicillin',
  'ampisilin': 'ampicillin',
  'piperasilin': 'piperacillin',
  'sefoperazon': 'cefoperazone',
  'sulbaktam': 'sulbactam',
  'tazobaktam': 'tazobactam',
  'klavulanat': 'clavulanate',
  'trimetoprim': 'trimethoprim',
  'sulfametoksazol': 'sulfamethoxazole',
  'sülfametoksazol': 'sulfamethoxazole',
  'seftriakson': 'ceftriaxone',
  'sefuroksim': 'cefuroxime',
  'sefiksim': 'cefixime',
  'sefdinir': 'cefdinir',
  'sefaleksin': 'cephalexin',
  'sefazolin': 'cefazolin',
  'sefotaksim': 'cefotaxime',
  'seftazidim': 'ceftazidime',
  'sefepim': 'cefepime',
  'sefprozil': 'cefprozil',
  'sefaklor': 'cefaclor',
  'klaritromisin': 'clarithromycin',
  'azitromisin': 'azithromycin',
  'eritromisin': 'erythromycin',
  'siprofloksasin': 'ciprofloxacin',
  'levofloksasin': 'levofloxacin',
  'moksifloksasin': 'moxifloxacin',
  'ofloksasin': 'ofloxacin',
  'doksisiklin': 'doxycycline',
  'tetrasiklin': 'tetracycline',
  'klindamisin': 'clindamycin',
  'gentamisin': 'gentamicin',
  'amikasin': 'amikacin',
  'vankomisin': 'vancomycin',
  'metronidazol': 'metronidazole',
  'flukonazol': 'fluconazole',
  'itrakonazol': 'itraconazole',
  'ketokonazol': 'ketoconazole',
  'vorikonazol': 'voriconazole',
  'terbinafin': 'terbinafine',
  'siklopiroks': 'ciclopirox',
  'amorolfin': 'amorolfine',
  'izokonazol': 'isoconazole',
  'diflukortolon': 'diflucortolone',
  'mupirosin': 'mupirocin',
  'asiklovir': 'acyclovir',
  'valasiklovir': 'valacyclovir',
  'oseltamivir': 'oseltamivir',
  'diklofenak': 'diclofenac',
  'aseklofenak': 'aceclofenac',
  'etodolak': 'etodolac',
  'deksketoprofen': 'dexketoprofen',
  'ketoprofen': 'ketoprofen',
  'flurbiprofen': 'flurbiprofen',
  'ibuprofen': 'ibuprofen',
  'naproksen': 'naproxen',
  'meloksikam': 'meloxicam',
  'piroksikam': 'piroxicam',
  'tenoksikam': 'tenoxicam',
  'lornoksikam': 'lornoxicam',
  'selekoksib': 'celecoxib',
  'parasetamol': 'acetaminophen',
  'asetaminofen': 'acetaminophen',
  'kafein': 'caffeine',
  'kodein': 'codeine',
  'tramadol': 'tramadol',
  'tiyokolşikosid': 'thiocolchicoside',
  'pantoprazol': 'pantoprazole',
  'omeprazol': 'omeprazole',
  'lansoprazol': 'lansoprazole',
  'esomeprazol': 'esomeprazole',
  'ezomeprazol': 'esomeprazole',
  'rabeprazol': 'rabeprazole',
  'famotidin': 'famotidine',
  'salbutamol': 'albuterol',
  'ipratropium': 'ipratropium',
  'tiotropium': 'tiotropium',
  'formoterol': 'formoterol',
  'salmeterol': 'salmeterol',
  'setirizin': 'cetirizine',
  'levosetirizin': 'levocetirizine',
  'loratadin': 'loratadine',
  'desloratadin': 'desloratadine',
  'feksofenadin': 'fexofenadine',
  'bilastin': 'bilastine',
  'montelukast': 'montelukast',
  'budesonid': 'budesonide',
  'flutikazon': 'fluticasone',
  'beklometazon': 'beclomethasone',
  'mometazon': 'mometasone',
  'betametazon': 'betamethasone',
  'deksametazon': 'dexamethasone',
  'prednizolon': 'prednisolone',
  'metilprednizolon': 'methylprednisolone',
  'levotiroksin': 'levothyroxine',
  'tamsulosin': 'tamsulosin',
  'dutasterid': 'dutasteride',
  'finasterid': 'finasteride',
  'solifenasin': 'solifenacin',
  'mirabegron': 'mirabegron',
  'sildenafil': 'sildenafil',
  'tadalafil': 'tadalafil',
  'sertralin': 'sertraline',
  'fluoksetin': 'fluoxetine',
  'essitalopram': 'escitalopram',
  'sitalopram': 'citalopram',
  'paroksetin': 'paroxetine',
  'duloksetin': 'duloxetine',
  'venlafaksin': 'venlafaxine',
  'ketiapin': 'quetiapine',
  'olanzapin': 'olanzapine',
  'risperidon': 'risperidone',
  'aripiprazol': 'aripiprazole',
  'lamotrijin': 'lamotrigine',
  'levetirasetam': 'levetiracetam',
  'karbamazepin': 'carbamazepine',
  'pregabalin': 'pregabalin',
  'gabapentin': 'gabapentin',
}

export const SALT_WORDS = new Set([
  'sodyum', 'sodium', 'potasyum', 'potassium', 'kalsiyum', 'calcium',
  'hidroklorur', 'hidroklorür', 'hydrochloride', 'hcl', 'trihidrat', 'trihydrate',
  'dihidrat', 'monohidrat', 'aksetil', 'axetil', 'besilat', 'maleat', 'tartarat',
  'suksinat', 'asetat', 'acetate', 'fosfat', 'phosphate', 'esilat', 'mesilat',
  'fumarat', 'trometamol', 'valerat', 'propionat', 'dipropionat', 'furoat',
])

const SORTED_TR_MOLECULES = Object.keys(TR_TO_EN_MOLECULES).sort((a, b) => b.length - a.length)

/** Yaygın Türkçe yazım varyantlarını ("asid" -> "asit", fazla boşluk, doz mg vb.) temizler. */
export function cleanIngredientTextTr(raw) {
  return String(raw || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/\b\d+([.,]\d+)?\s*(mg|g|mcg|µg|ml|iu|%)\b/gi, ' ')
    .replace(/\basid\b/g, 'asit')
    .replace(/\bklavülanik\b/g, 'klavulanik')
    .replace(/\bklavulanat\b/g, 'klavulanik asit')
    .replace(/\bko-amoksiklav\b/g, 'amoksisilin-klavulanik asit')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Düz boşlukla yazılmış bir parçada ("amoksisilin klavulanik asit", "ampisilin sulbaktam")
 * birden fazla bilinen molekül varsa sırasını koruyarak ayrı Türkçe bileşenlere ayırır.
 */
function splitPlainSpaceChunkIntoTrComponents(chunk) {
  const cleaned = cleanIngredientTextTr(chunk)
  if (!cleaned) return []

  // Tam eşleşme tek molekülse doğrudan döndür
  if (TR_TO_EN_MOLECULES[cleaned]) {
    return [cleaned]
  }

  // Tuz kelimelerini ayıklayıp tekrar kontrol et (örn. "naproksen sodyum" -> tek molekül)
  const withoutSalt = cleaned
    .split(' ')
    .filter((w) => !SALT_WORDS.has(w))
    .join(' ')
    .trim()

  if (withoutSalt && TR_TO_EN_MOLECULES[withoutSalt]) {
    return [cleaned]
  }

  // Metin içinde bilinen molekülleri soldan sağa konumlarıyla tara
  const target = withoutSalt || cleaned
  const matches = []
  let working = target

  for (const mol of SORTED_TR_MOLECULES) {
    const escaped = mol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`(?:^|\\s)(${escaped})(?=\\s|$)`, 'g')
    let m
    while ((m = re.exec(working)) !== null) {
      const idx = m.index + (m[0].startsWith(' ') ? 1 : 0)
      matches.push({ mol, start: idx, end: idx + mol.length })
      // Aynı bölgenin alt-kelimeyle tekrar eşleşmesini önlemek için maskele
      working =
        working.slice(0, idx) +
        '#'.repeat(mol.length) +
        working.slice(idx + mol.length)
    }
  }

  if (matches.length >= 2) {
    matches.sort((a, b) => a.start - b.start)
    return Array.from(new Set(matches.map((x) => x.mol)))
  }

  return [cleaned]
}

/**
 * Kullanıcı girdisini ("Amoksisilin klavulanik asid", "amoksisilin + klavulanik asit",
 * "amoksisilin/klavulanik asit", "amoksisilin ve klavulanik asit", "amoksisilin-klavulanik asit")
 * Türkçe bileşen dizisine ayrıştırır.
 */
export function splitEtkenMaddeComponentsTr(rawInput) {
  const raw = String(rawInput || '').trim()
  if (!raw) return []

  // ko-amoksiklav kısayolunu önce genişlet
  const preNormalized = raw.replace(/\bko-amoksiklav\b/gi, 'amoksisilin-klavulanik asit')

  const explicitChunks = preNormalized
    .split(/[+/,\n-]|(?:\s+ve\s+)|(?:\s+ile\s+)/i)
    .map((s) => s.trim())
    .filter(Boolean)

  const components = []
  for (const chunk of explicitChunks) {
    for (const sub of splitPlainSpaceChunkIntoTrComponents(chunk)) {
      if (sub && !components.includes(sub)) {
        components.push(sub)
      }
    }
  }

  return components
}

/**
 * Etken madde metnini TİTCK KÜB ve FAST standardına uygun biçime getirir:
 * - Tek etken madde: "flurbiprofen" (veya "naproksen sodyum")
 * - Sabit kombinasyon: "amoksisilin-klavulanik asit" (arada "ve" veya "+" olmadan tire ile)
 */
export function formatEtkenMaddeKubTr(rawInput) {
  const components = splitEtkenMaddeComponentsTr(rawInput)
  if (components.length === 0) return ''
  if (components.length === 1) return components[0]
  return components.join('-')
}

/** İki etken madde girdisinin (tuz formları hariç) aynı molekül/kombinasyon olup olmadığını kontrol eder. */
export function isSameActiveIngredient(etkenA, etkenB) {
  const norm = (val) =>
    splitEtkenMaddeComponentsTr(val)
      .map((c) =>
        c
          .split(' ')
          .filter((w) => !SALT_WORDS.has(w))
          .join(' ')
          .trim()
      )
      .filter(Boolean)
      .sort()
      .join('+')

  const a = norm(etkenA)
  const b = norm(etkenB)
  return Boolean(a && b && a === b)
}

/**
 * AI çıktısında sabit kombine rakip etken maddenin arasına yanlışlıkla "ve" konmuşsa
 * ("amoksisilin ve klavulanik aside" -> "amoksisilin-klavulanik aside") deterministik düzeltir.
 */
export function enforceCombinationHyphenInCpr(cprText, rakipEtkenRaw) {
  if (!cprText || !rakipEtkenRaw) return cprText
  const comps = splitEtkenMaddeComponentsTr(rakipEtkenRaw).map((c) =>
    c
      .split(' ')
      .filter((w) => !SALT_WORDS.has(w))
      .join(' ')
      .trim()
  )
  if (comps.length < 2) return cprText

  let out = cprText
  for (let i = 0; i < comps.length - 1; i += 1) {
    const first = comps[i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    // İkinci bileşenin son kelimesi Türkçe çekim eki alabilir ("klavulanik asit" -> "klavulanik aside / asidin")
    const secondStem = comps[i + 1]
      .replace(/t$/, '[td]')
      .replace(/k$/, '[kğ]')
    const secondPattern = `${secondStem}[a-zçğıöşü]*`
    const re = new RegExp(`\\b(${first})\\s+(?:ve|ile|\\+|\\/)\\s+(${secondPattern})\\b`, 'gi')
    out = out.replace(re, '$1-$2')
  }
  return out
}
