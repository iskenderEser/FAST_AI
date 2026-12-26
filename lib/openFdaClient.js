import { buildRakipBilgisi } from './farmasotikFormlar.js'

const OPENFDA_LABEL_ENDPOINT = 'https://api.fda.gov/drug/label.json'
const OPENFDA_TIMEOUT_MS = 4500
const CACHE_TTL_MS = 60 * 60 * 1000
const CACHE_MAX_ENTRIES = 200

const lookupCache = new Map()
const inflightLookups = new Map()

const CONCRETE_DOSE_REGEX =
  /\b\d+([.,]\d+)?\s*(mg|mcg|µg|g|ml|iu|units?|%|tablets?|capsules?|drops?|sprays?|puffs?|patches?)\b/i

export const TR_TO_EN_DICT = {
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

  // Niş Pazarlar (PAH, İPF, Romatoloji/Otoimmün, Nöroloji/MS)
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
  'dimetil fumarat': 'dimethyl fumarate',
  'nusinersen': 'nusinersen',

  // Enfeksiyon, NSAID, GİS, Solunum, Dermatoloji, Üroloji, CNS
  'amoksisilin': 'amoxicillin',
  'ampisilin': 'ampicillin',
  'piperasilin': 'piperacillin',
  'sulbaktam': 'sulbactam',
  'tazobaktam': 'tazobactam',
  'klavulanik asit': 'clavulanate',
  'klavulanat': 'clavulanate',
  'trimetoprim': 'trimethoprim',
  'sulfametoksazol': 'sulfamethoxazole',
  'fusidik asit': 'fusidic acid',
  'asetilsistein': 'acetylcysteine',
  'seftriakson': 'ceftriaxone',
  'sefuroksim': 'cefuroxime',
  'sefuroksim aksetil': 'cefuroxime',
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
  'asetilsalisilik asit': 'aspirin',
  'tiyokolşikosid': 'thiocolchicoside',
  'pantoprazol': 'pantoprazole',
  'omeprazol': 'omeprazole',
  'lansoprazol': 'lansoprazole',
  'esomeprazol': 'esomeprazole',
  'ezomeprazol': 'esomeprazole',
  'rabeprazol': 'rabeprazole',
  'famotidin': 'famotidine',
  'salbutamol': 'albuterol',
  'setirizin': 'cetirizine',
  'levosetirizin': 'levocetirizine',
  'loratadin': 'loratadine',
  'desloratadin': 'desloratadine',
  'feksofenadin': 'fexofenadine',
  'bilastin': 'bilastine',
  'montelukast': 'montelukast',
  'budesonid': 'budesonide',
  'flutikazon': 'fluticasone',
  'mometazon': 'mometasone',
  'betametazon': 'betamethasone',
  'deksametazon': 'dexamethasone',
  'prednizolon': 'prednisolone',
  'metilprednizolon': 'methylprednisolone',
  'levotiroksin': 'levothyroxine',
  'tamsulosin': 'tamsulosin',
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
  'valproik asit': 'valproate',
}

const SALT_WORDS = new Set([
  'sodyum', 'sodium', 'potasyum', 'potassium', 'kalsiyum', 'calcium',
  'hidroklorur', 'hidroklorür', 'hydrochloride', 'hcl', 'trihidrat', 'trihydrate',
  'dihidrat', 'monohidrat', 'aksetil', 'axetil', 'besilat', 'maleat', 'tartarat',
  'suksinat', 'asetat', 'acetate', 'fosfat', 'phosphate', 'esilat', 'mesilat', 'fumarat',
])

function normalizeAsciiTr(str) {
  return String(str || '')
    .toLocaleLowerCase('tr-TR')
    .replace(/klavülan/g, 'klavulan')
    .replace(/sülbaktam/g, 'sulbaktam')
    .replace(/sülfametoksazol/g, 'sulfametoksazol')
    .replace(/hidroklorotiazid/g, 'hidroklorotiyazid')
    .replace(/\basid\b/g, 'asit')
    .replace(/\basidi\b/g, 'asit')
    .replace(/\baside\b/g, 'asit')
    .replace(/\b\d+([.,/]\d+)?\s*(mg|g|mcg|µg|ml|iu|%)\b/gi, ' ')
    .replace(/\b\d+([.,]\d+)?\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function heuristicTrToEnToken(token) {
  let w = token
    .replace(/ı/g, 'i')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')

  if (w.startsWith('sef')) w = 'cef' + w.slice(3)
  if (w.startsWith('kriz')) w = 'criz' + w.slice(4)
  if (w.startsWith('kape')) w = 'cape' + w.slice(4)
  if (w.startsWith('karbo')) w = 'carbo' + w.slice(5)
  if (w.startsWith('okr')) w = 'ocr' + w.slice(3)

  w = w
    .replace(/siklib$/, 'ciclib')
    .replace(/sitinib$/, 'citinib')
    .replace(/lutamid$/, 'lutamide')
    .replace(/glutid$/, 'glutide')
    .replace(/epatid$/, 'epatide')
    .replace(/uksimab$/, 'uximab')
    .replace(/lizumab$/, 'lizumab')
    .replace(/ersept$/, 'ercept')
    .replace(/asept$/, 'acept')
    .replace(/taksel$/, 'taxel')
    .replace(/rozol$/, 'rozole')
    .replace(/teron$/, 'terone')
    .replace(/floksasin$/, 'floxacin')
    .replace(/oksikam$/, 'oxicam')
    .replace(/oksetin$/, 'oxetine')
    .replace(/koksib$/, 'coxib')
    .replace(/ksaban$/, 'xaban')
    .replace(/silin$/, 'cillin')
    .replace(/siklin$/, 'cycline')
    .replace(/tromisin$/, 'thromycin')
    .replace(/misin$/, 'mycin')
    .replace(/prazol$/, 'prazole')
    .replace(/konazol$/, 'conazole')
    .replace(/nidazol$/, 'nidazole')
    .replace(/dipin$/, 'dipine')
    .replace(/tidin$/, 'tidine')
    .replace(/baktam$/, 'bactam')
    .replace(/fenak$/, 'fenac')
    .replace(/lak$/, 'lac')
  return w
}

function splitCombinationSegments(rawInput) {
  const preCleaned = String(rawInput || '')
    .replace(/\b\d+(?:\s*[/.,]\s*\d+)*\s*(mg|g|mcg|µg|ml|iu|%)\b/gi, ' ')
  return preCleaned
    .replace(/([a-zçğıöşü]{3,})\s*[-–—]\s*(?=[a-zçğıöşü]{3,})/gi, '$1 + ')
    .split(/[+/,;\n]|(?:\s+ve\s+)|(?:\s+ile\s+)/i)
    .map(normalizeAsciiTr)
    .filter(Boolean)
}

function scanSegmentIntoTrMolecules(segment) {
  if (TR_TO_EN_DICT[segment]) return [segment]

  const words = segment.split(' ').filter((w) => w && !SALT_WORDS.has(w))
  if (words.length === 0) return [segment]

  const cleaned = words.join(' ')
  if (TR_TO_EN_DICT[cleaned]) return [cleaned]

  const found = []
  let i = 0
  while (i < words.length) {
    let matchedPhrase = null
    for (let len = Math.min(3, words.length - i); len >= 1; len--) {
      const candidate = words.slice(i, i + len).join(' ')
      if (TR_TO_EN_DICT[candidate]) {
        matchedPhrase = candidate
        i += len
        break
      }
    }
    if (matchedPhrase) {
      found.push(matchedPhrase)
    } else {
      found.push(words[i])
      i += 1
    }
  }
  return found
}

export function extractCanonicalTrIngredients(rawInput) {
  const segments = splitCombinationSegments(rawInput)
  const molecules = []
  for (const seg of segments) {
    for (const mol of scanSegmentIntoTrMolecules(seg)) {
      if (mol && !molecules.includes(mol)) {
        molecules.push(mol)
      }
    }
  }
  return molecules
}

export function formatCanonicalCombinationTr(rawInput) {
  const molecules = extractCanonicalTrIngredients(rawInput)
  if (molecules.length === 0) return ''
  return molecules.join('-')
}

export function parseAndTranslateIngredients(rawInput) {
  const trMolecules = extractCanonicalTrIngredients(rawInput)
  const translated = trMolecules.map((mol) => {
    if (TR_TO_EN_DICT[mol]) return TR_TO_EN_DICT[mol]
    return mol.split(' ').map(heuristicTrToEnToken).join(' ')
  })

  return Array.from(new Set(translated.filter(Boolean)))
}

export function deriveFormFilter(rakipFormTr = '') {
  const f = String(rakipFormTr || '').toLocaleLowerCase('tr-TR').trim()
  const isExtendedRelease =
    f.includes('uzatılmış salımlı') ||
    f.includes('sürekli salımlı') ||
    f.includes('geciktirilmiş salımlı')

  if (!f) {
    return { routes: null, formKeywords: null, excludeKeywords: [], isExtendedRelease: false }
  }

  let routes = null
  if (f.includes('göz') || f.includes('oftalmik')) routes = ['OPHTHALMIC']
  else if (f.includes('kulak') || f.includes('otik')) routes = ['AURICULAR (OTIC)', 'OTIC']
  else if (f.includes('burun') || f.includes('nazal')) routes = ['NASAL']
  else if (f.includes('intravenöz') || f.includes('(iv)')) routes = ['INTRAVENOUS']
  else if (f.includes('intraperitoneal')) routes = ['INTRAPERITONEAL']
  else if (f.includes('intratekal')) routes = ['INTRATHECAL']
  else if (f.includes('transdermal')) routes = ['TRANSDERMAL']
  else if (
    f.includes('rektal') || f.includes('lavman') || f.includes('enema') ||
    (f.includes('supozituvar') && !f.includes('vajinal') && !f.includes('üretral'))
  ) {
    routes = ['RECTAL']
  } else if (f.includes('vajinal') || f.includes('ovül')) routes = ['VAGINAL']
  else if (f.includes('üretral')) routes = ['URETHRAL']
  else if (f.includes('inhal') || f.includes('nebül') || f.includes('aerosol') || f.includes('puf')) {
    routes = ['RESPIRATORY (INHALATION)', 'ORAL', 'NASAL']
  } else if (f.includes('dilaltı') || f.includes('sublingual')) {
    routes = ['SUBLINGUAL', 'ORAL']
  } else if (f.includes('bukkal')) {
    routes = ['BUCCAL', 'ORAL']
  } else if (
    f.includes('topikal') || f.includes('dermal') || f.includes('krem') ||
    f.includes('merhem') || f.includes('pomad') || f.includes('losyon') ||
    f.includes('şampuan') || f.includes('liniment') || f.includes('jel') ||
    f.includes('sabun') || f.includes('flaster') || f.includes('bant')
  ) {
    routes = ['TOPICAL', 'CUTANEOUS', 'TRANSDERMAL']
  } else if (
    f.includes('tablet') || f.includes('kaplet') || f.includes('kapsül') ||
    f.includes('şurup') || f.includes('eliksir') || f.includes('pastil') ||
    f.includes('oral') || f.includes('ağız') || f.includes('hap') ||
    f.includes('granül') || f.includes('sakız') || f.includes('gargara')
  ) {
    routes = ['ORAL']
  } else if (f.includes('çözelti') || f.includes('solüsyon') || f.includes('liyofilize')) {
    routes = ['SUBCUTANEOUS', 'INTRAMUSCULAR', 'INTRAVENOUS', 'ORAL', 'TOPICAL', 'INTRATHECAL']
  }

  let formKeywords = null
  let excludeKeywords = []

  if (f.includes('tablet') || f.includes('kaplet') || f.includes('hap')) {
    formKeywords = ['tablet', 'tablets', 'caplet']
    excludeKeywords = [
      'for oral suspension', 'oral suspension', 'oral solution', 'syrup',
      'for injection', 'injection', 'subcutaneous', 'intravenous', 'ophthalmic',
      'topical gel', 'cream', 'ointment',
    ]
  } else if (f.includes('kapsül')) {
    formKeywords = ['capsule', 'capsules']
    excludeKeywords = [
      'for oral suspension', 'oral suspension', 'oral solution', 'syrup',
      'for injection', 'injection', 'intravenous', 'subcutaneous',
    ]
  } else if (f.includes('pastil') || f.includes('troşe')) {
    formKeywords = ['lozenge', 'troche']
    excludeKeywords = ['for injection', 'ophthalmic']
  } else if (f.includes('şurup') || f.includes('eliksir')) {
    formKeywords = ['syrup', 'elixir', 'oral solution']
    excludeKeywords = ['tablet', 'capsule', 'for injection']
  } else if (f.includes('süspansiyon')) {
    formKeywords = ['suspension']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('damla')) {
    formKeywords = ['drops', 'ophthalmic solution', 'otic solution', 'nasal solution', 'oral drops', 'solution']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('jel')) {
    formKeywords = ['gel']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules', 'for oral suspension']
  } else if (f.includes('krem')) {
    formKeywords = ['cream']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('merhem') || f.includes('pomad')) {
    formKeywords = ['ointment']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('losyon')) {
    formKeywords = ['lotion']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('bant') || f.includes('flaster')) {
    formKeywords = ['patch', 'transdermal system', 'film']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('supozituvar') || f.includes('fitil') || f.includes('ovül')) {
    formKeywords = ['suppository', 'insert']
    excludeKeywords = ['oral tablet', 'tablets']
  } else if (f.includes('inhal') || f.includes('nebül') || f.includes('puf') || f.includes('aerosol')) {
    formKeywords = ['inhalation', 'inhaler', 'aerosol', 'nebul', 'powder']
    excludeKeywords = ['oral tablet']
  } else if (f.includes('sprey')) {
    formKeywords = ['spray', 'aerosol']
    excludeKeywords = ['oral tablet']
  } else if (f.includes('köpük')) {
    formKeywords = ['foam']
    excludeKeywords = ['oral tablet']
  } else if (f.includes('intravenöz') || f.includes('(iv)')) {
    formKeywords = ['injection', 'intravenous', 'infusion', 'solution']
    excludeKeywords = ['oral tablet', 'tablets', 'capsule', 'capsules']
  } else if (f.includes('çözelti') || f.includes('solüsyon') || f.includes('liyofilize')) {
    formKeywords = ['injection', 'solution', 'powder']
    excludeKeywords = ['tablet', 'tablets', 'capsule', 'capsules']
  }

  return { routes, formKeywords, excludeKeywords, isExtendedRelease }
}

export function hasConcreteDosage(text) {
  return CONCRETE_DOSE_REGEX.test(String(text || ''))
}

export function extractDosageText(arr, maxChars = 1800) {
  if (!Array.isArray(arr) || arr.length === 0) return ''
  const full = arr.join(' ').replace(/\s+/g, ' ').trim()
  if (!full) return ''

  if (full.length <= maxChars) return full

  const headSlice = full.slice(0, maxChars)
  if (hasConcreteDosage(headSlice)) {
    return headSlice
  }

  const match = CONCRETE_DOSE_REGEX.exec(full)
  if (!match) {
    return headSlice
  }

  const startIdx = Math.max(0, match.index - 220)
  const intro = full.slice(0, 260)
  const doseWindow = full.slice(startIdx, startIdx + (maxChars - 280))
  return `${intro} ... ${doseWindow}`.trim()
}

function cleanFdaSection(arr, maxChars = 420) {
  if (!Array.isArray(arr) || arr.length === 0) return ''
  return arr.join(' ').replace(/\s+/g, ' ').trim().slice(0, maxChars)
}

function extractPrimaryFormSignature(record) {
  const strictHeader = [
    (record.dosage_forms_and_strengths?.[0] || '').slice(0, 380),
    (record.description?.[0] || '').slice(0, 300),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  const fallbackHeader = [
    strictHeader,
    (record.indications_and_usage?.[0] || '').slice(0, 240),
    (record.dosage_and_administration?.[0] || '').slice(0, 240),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return { strictHeader, fallbackHeader }
}

function isExtendedReleaseHeader(headerText) {
  return /\b(extended-release|extended release|sustained-release|sustained release|delayed-release|delayed release)\b/i.test(
    headerText
  )
}

function filterAndRankResults(
  results,
  { ingredientsEn, routes, formKeywords, excludeKeywords, isExtendedRelease, allowMissingRouteMeta }
) {
  const candidates = (results || []).filter((r) => {
    const substText = [
      ...(r.openfda?.generic_name || []),
      ...(r.openfda?.substance_name || []),
      (r.description?.[0] || '').slice(0, 300),
      (r.dosage_forms_and_strengths?.[0] || '').slice(0, 300),
    ]
      .join(' ')
      .toLowerCase()

    if (!ingredientsEn.every((ing) => substText.includes(ing.toLowerCase()))) {
      return false
    }

    const recRoutes = (r.openfda?.route || []).map((x) => x.toUpperCase())
    if (routes && routes.length > 0) {
      if (recRoutes.length > 0) {
        if (!recRoutes.some((rr) => routes.includes(rr))) return false
      } else if (!allowMissingRouteMeta) {
        return false
      }
    }

    const { strictHeader, fallbackHeader } = extractPrimaryFormSignature(r)
    const targetHeader = strictHeader || fallbackHeader

    if (formKeywords && formKeywords.length > 0) {
      if (excludeKeywords.some((bad) => targetHeader.includes(bad))) return false
      if (!formKeywords.some((kw) => targetHeader.includes(kw))) return false
    }

    if (isExtendedRelease && !isExtendedReleaseHeader(targetHeader)) {
      return false
    }

    return Boolean(r.dosage_and_administration?.[0])
  })

  candidates.sort((a, b) => {
    if (!isExtendedRelease) {
      const aEr = isExtendedReleaseHeader(extractPrimaryFormSignature(a).strictHeader) ? 1 : 0
      const bEr = isExtendedReleaseHeader(extractPrimaryFormSignature(b).strictHeader) ? 1 : 0
      if (aEr !== bEr) return aEr - bEr
    }

    const aCount = (a.openfda?.substance_name || []).length || 99
    const bCount = (b.openfda?.substance_name || []).length || 99
    if (aCount !== bCount) return aCount - bCount

    const aIsNda = (a.openfda?.application_number || []).some((n) => /^(NDA|BLA)/i.test(n)) ? 0 : 1
    const bIsNda = (b.openfda?.application_number || []).some((n) => /^(NDA|BLA)/i.test(n)) ? 0 : 1
    if (aIsNda !== bIsNda) return aIsNda - bIsNda

    return (a.dosage_forms_and_strengths ? 0 : 1) - (b.dosage_forms_and_strengths ? 0 : 1)
  })

  return candidates
}

function buildFdaUrl(searchExpr) {
  const apiKey = process.env.OPENFDA_API_KEY?.trim()
  const keyParam = apiKey ? `api_key=${encodeURIComponent(apiKey)}&` : ''
  return `${OPENFDA_LABEL_ENDPOINT}?${keyParam}search=${searchExpr}&limit=25`
}

async function fetchFdaJson(url, fetchImpl = fetch) {
  const res = await fetchImpl(url, {
    signal: AbortSignal.timeout(OPENFDA_TIMEOUT_MS),
  })
  if (!res.ok) return { ok: false, status: res.status, results: [] }
  const data = await res.json()
  return { ok: true, status: 200, results: data.results || [] }
}

function getCachedLookup(cacheKey) {
  const entry = lookupCache.get(cacheKey)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    lookupCache.delete(cacheKey)
    return null
  }
  return entry.value
}

function setCachedLookup(cacheKey, value) {
  if (lookupCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = lookupCache.keys().next().value
    if (oldestKey !== undefined) lookupCache.delete(oldestKey)
  }
  lookupCache.set(cacheKey, {
    value,
    expiresAt: Date.now() + CACHE_TTL_MS,
  })
}

async function performOpenFdaLookup({ rakip_etken, rakip_form }, fetchImpl = fetch) {
  const ingredientsEn = parseAndTranslateIngredients(rakip_etken)
  if (ingredientsEn.length === 0) {
    return {
      matched: false,
      fallbackMode: 'AI_SERBEST_MOD',
      reason: 'Etken madde girilmedi',
      ingredientsEn,
    }
  }

  const { routes, formKeywords, excludeKeywords, isExtendedRelease } = deriveFormFilter(rakip_form)

  const ingClauses = ingredientsEn.map(
    (ing) => `(openfda.generic_name:"${ing}"+OR+openfda.substance_name:"${ing.toUpperCase()}")`
  )

  const primaryClauses = [...ingClauses]
  if (routes && routes.length === 1) {
    primaryClauses.push(`openfda.route:"${routes[0]}"`)
  }

  let resp = await fetchFdaJson(buildFdaUrl(primaryClauses.join('+AND+')), fetchImpl)
  let candidates = filterAndRankResults(resp.results, {
    ingredientsEn,
    routes,
    formKeywords,
    excludeKeywords,
    isExtendedRelease,
    allowMissingRouteMeta: false,
  })

  if (candidates.length === 0) {
    const fallbackClauses = ingredientsEn.map(
      (ing) =>
        `(openfda.generic_name:"${ing}"+OR+openfda.substance_name:"${ing.toUpperCase()}"+OR+description:"${ing}")`
    )
    resp = await fetchFdaJson(buildFdaUrl(fallbackClauses.join('+AND+')), fetchImpl)
    candidates = filterAndRankResults(resp.results, {
      ingredientsEn,
      routes,
      formKeywords,
      excludeKeywords,
      isExtendedRelease,
      allowMissingRouteMeta: true,
    })
  }

  if (candidates.length === 0) {
    return {
      matched: false,
      fallbackMode: 'AI_SERBEST_MOD',
      reason: `openFDA eşleşmesi bulunamadı (${rakip_form || 'form belirtilmedi'})`,
      ingredientsEn,
    }
  }

  // Pick the highest-ranked candidate whose dosage section contains concrete numeric dosage information
  for (const candidate of candidates) {
    const dosageSummary = extractDosageText(candidate.dosage_and_administration, 1800)
    if (!hasConcreteDosage(dosageSummary)) {
      continue
    }

    return {
      matched: true,
      ingredientsEn,
      fdaGeneric: (candidate.openfda?.generic_name || []).slice(0, 2).join(', '),
      fdaRoute: (candidate.openfda?.route || []).join(', '),
      formsAndStrengths: cleanFdaSection(candidate.dosage_forms_and_strengths, 360),
      dosageSummary,
      pharmacologySummary: cleanFdaSection(
        candidate.mechanism_of_action || candidate.clinical_pharmacology,
        420
      ),
    }
  }

  return {
    matched: false,
    fallbackMode: 'AI_SERBEST_MOD',
    reason: 'openFDA pozoloji metninde somut doz bilgisi bulunamadı',
    ingredientsEn,
  }
}

export async function lookupOpenFda({ rakip_etken, rakip_form } = {}, options = {}) {
  const etkenRaw = typeof rakip_etken === 'string' ? rakip_etken.trim() : ''
  const formRaw = typeof rakip_form === 'string' ? rakip_form.trim() : ''

  if (!etkenRaw) {
    return {
      matched: false,
      fallbackMode: 'AI_SERBEST_MOD',
      reason: 'Etken madde girilmedi',
      ingredientsEn: [],
    }
  }

  const useCache = options.useCache !== false && !options.fetchImpl
  const cacheKey = `${etkenRaw.toLocaleLowerCase('tr-TR')}|${formRaw.toLocaleLowerCase('tr-TR')}`

  if (useCache) {
    const cached = getCachedLookup(cacheKey)
    if (cached) return cached
    if (inflightLookups.has(cacheKey)) return inflightLookups.get(cacheKey)
  }

  const promise = (async () => {
    try {
      const result = await performOpenFdaLookup(
        { rakip_etken: etkenRaw, rakip_form: formRaw },
        options.fetchImpl || fetch
      )
      if (useCache) setCachedLookup(cacheKey, result)
      return result
    } catch (err) {
      return {
        matched: false,
        fallbackMode: 'AI_SERBEST_MOD',
        reason: `openFDA erişim hatası (${err?.message || 'timeout'})`,
        ingredientsEn: parseAndTranslateIngredients(etkenRaw),
      }
    } finally {
      if (useCache) inflightLookups.delete(cacheKey)
    }
  })()

  if (useCache) {
    inflightLookups.set(cacheKey, promise)
  }

  return promise
}

export async function resolveRakipBilgisiWithOpenFda(
  { rakip, rakip_etken, rakip_form } = {},
  options = {}
) {
  const etkenRaw = typeof rakip_etken === 'string' ? rakip_etken.trim() : ''
  const trMolecules = etkenRaw ? extractCanonicalTrIngredients(etkenRaw) : []
  const canonicalEtkenTr = trMolecules.length > 0 ? trMolecules.join('-') : etkenRaw
  const isCombination = trMolecules.length > 1

  const temelRakipBilgisi = buildRakipBilgisi({
    rakip,
    rakip_etken: canonicalEtkenTr,
    rakip_form,
  })
  const kombinasyonKurali = isCombination
    ? `\n- Sabit Kombinasyon Yazım Kuralı: Rakip tek bir sabit kombinasyon ilacıdır ("${canonicalEtkenTr}"). Metin içinde etken maddelerin arasına ASLA "ve" bağlacı koyarak iki ayrı ilaçmış gibi ayırma; tireli tekil kombinasyon olarak ("${canonicalEtkenTr}") yaz.`
    : ''

  if (!etkenRaw) {
    return {
      rakipBilgisi: temelRakipBilgisi,
      canonicalEtkenTr: '',
      trMolecules: [],
      openFdaMatched: false,
      fallbackMode: 'AI_SERBEST_MOD',
    }
  }

  const fda = await lookupOpenFda({ rakip_etken: etkenRaw, rakip_form }, options)
  if (!fda.matched) {
    // Seçenek 1: openFDA kaydı veya somut pozoloji bulunamadığında yapay zekâ serbest davranır
    return {
      rakipBilgisi: `${temelRakipBilgisi}${kombinasyonKurali}`,
      canonicalEtkenTr,
      trMolecules,
      openFdaMatched: false,
      fallbackMode: 'AI_SERBEST_MOD',
    }
  }

  const fdaEtiketBasligi = fda.ingredientsEn.join('-') || fda.fdaGeneric
  const referansSatirlari = [
    temelRakipBilgisi,
    `[Resmî Farmakoloji ve Pozoloji Referansı (openFDA — ${fdaEtiketBasligi})]:`,
  ]

  if (fda.fdaRoute) {
    referansSatirlari.push(`- Uygulama Yolu: ${fda.fdaRoute}`)
  }
  if (fda.formsAndStrengths) {
    referansSatirlari.push(`- Form ve Güç: ${fda.formsAndStrengths}`)
  }
  referansSatirlari.push(`- Resmî Pozoloji: ${fda.dosageSummary}`)
  if (fda.pharmacologySummary) {
    referansSatirlari.push(`- Etki Mekanizması: ${fda.pharmacologySummary}`)
  }
  referansSatirlari.push(
    '- Kural: Rakip ürün için doz, mg ve uygulama sıklığı karşılaştırmasında yalnızca yukarıdaki resmî openFDA pozoloji verisine bağlı kal; bu veride yer almayan bir rakip dozu üretme.'
  )
  if (isCombination) {
    referansSatirlari.push(
      `- Sabit Kombinasyon Yazım Kuralı: Rakip tek bir sabit kombinasyon ilacıdır ("${canonicalEtkenTr}"). Metin içinde etken maddelerin arasına ASLA "ve" bağlacı koyarak iki ayrı ilaçmış gibi ayırma; tireli tekil kombinasyon olarak ("${canonicalEtkenTr}") yaz.`
    )
  }

  return {
    rakipBilgisi: referansSatirlari.join('\n'),
    canonicalEtkenTr,
    trMolecules,
    openFdaMatched: true,
    fallbackMode: null,
  }
}
