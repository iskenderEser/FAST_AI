const ABBREV_END_REGEX = /\b(?:örn|vb|vs|dr|prof|doç|uzm|av|bkz|yak|maks|min)\.$/i

function hasBalancedAsciiQuotes(text) {
  let count = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') count += 1
  }
  return count % 2 === 0
}

export function splitCprSentences(rawText) {
  let cleaned = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n+/g, ' ')
    .trim()

  if (!cleaned) return []

  // Tüm metin tek bir dış tırnak içine alınmışsa dış tırnağı soy
  if (
    ((cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith('“') && cleaned.endsWith('”'))) &&
    cleaned.slice(1, -1).indexOf('"') === -1 &&
    cleaned.slice(1, -1).indexOf('”') === -1
  ) {
    cleaned = cleaned.slice(1, -1).trim()
  }

  const trackAsciiQuote = hasBalancedAsciiQuotes(cleaned)
  let inAsciiQuote = false
  let curlyDepth = 0
  const sentences = []
  let start = 0

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i]

    if (trackAsciiQuote && ch === '"') {
      inAsciiQuote = !inAsciiQuote
      continue
    }
    if (ch === '“') {
      curlyDepth += 1
      continue
    }
    if (ch === '”' && curlyDepth > 0) {
      curlyDepth -= 1
      continue
    }

    if (inAsciiQuote || curlyDepth > 0) continue

    if (ch === '.' || ch === '!' || ch === '?') {
      // Ondalık sayıları bölme (örn. 1.5)
      if (
        ch === '.' &&
        i > 0 &&
        i + 1 < cleaned.length &&
        /\d/.test(cleaned[i - 1]) &&
        /\d/.test(cleaned[i + 1])
      ) {
        continue
      }

      let end = i
      while (end + 1 < cleaned.length && /[.!?]/.test(cleaned[end + 1])) {
        end += 1
      }

      // Noktalamadan hemen sonra gelen kapanış tırnağını cümleye dahil et
      let afterPunct = end
      if (
        afterPunct + 1 < cleaned.length &&
        (cleaned[afterPunct + 1] === '"' || cleaned[afterPunct + 1] === '”')
      ) {
        if (trackAsciiQuote && cleaned[afterPunct + 1] === '"') {
          inAsciiQuote = !inAsciiQuote
        }
        if (cleaned[afterPunct + 1] === '”' && curlyDepth > 0) {
          curlyDepth -= 1
        }
        afterPunct += 1
      }

      const candidate = cleaned.slice(start, afterPunct + 1).trim()
      if (ABBREV_END_REGEX.test(candidate)) {
        i = afterPunct
        continue
      }

      let nextIdx = afterPunct + 1
      while (nextIdx < cleaned.length && /\s/.test(cleaned[nextIdx])) {
        nextIdx += 1
      }

      if (nextIdx >= cleaned.length) {
        if (candidate) sentences.push(candidate)
        start = cleaned.length
        break
      }

      // Sonraki cümle büyük harf veya açılış tırnağıyla başlamalı ("... var." diyen -> bölünmez)
      const nextChar = cleaned[nextIdx]
      if (/[A-ZÇĞİÖŞÜ"“]/.test(nextChar)) {
        if (candidate) sentences.push(candidate)
        start = nextIdx
        i = nextIdx - 1
      } else {
        i = afterPunct
      }
    }
  }

  if (start < cleaned.length) {
    const tail = cleaned.slice(start).trim()
    if (tail) sentences.push(tail)
  }

  return sentences
}

function isBareQuotedClaim(sentence) {
  const s = String(sentence || '').trim()
  return /^(?:"[^"]+"|“[^”]+”)\.?$/.test(s)
}

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function buildInflectedMoleculePattern(molecule) {
  const clean = String(molecule || '').trim().toLocaleLowerCase('tr-TR')
  if (!clean) return ''

  const words = clean.split(/\s+/)
  const lastIdx = words.length - 1
  const lastWord = words[lastIdx]

  let lastStemPattern = escapeRegex(lastWord)
  // Türkçe ünsüz yumuşaması (asit -> aside/asidin, oksit -> okside vb.)
  if (lastWord.endsWith('t')) {
    lastStemPattern = `${escapeRegex(lastWord.slice(0, -1))}[td]`
  } else if (lastWord.endsWith('k')) {
    lastStemPattern = `${escapeRegex(lastWord.slice(0, -1))}[kğg]`
  } else if (lastWord.endsWith('p')) {
    lastStemPattern = `${escapeRegex(lastWord.slice(0, -1))}[pb]`
  } else if (lastWord.endsWith('ç')) {
    lastStemPattern = `${escapeRegex(lastWord.slice(0, -1))}[çc]`
  }

  // Ünlü varyantları (klavulanik / klavülanik, sulbaktam / sülbaktam, sulfametoksazol / sülfametoksazol)
  const flexVowels = (p) =>
    p
      .replace(/klavulan/g, 'klav[uü]lan')
      .replace(/sulbaktam/g, 's[uü]lbaktam')
      .replace(/sulfametoksazol/g, 's[uü]lfametoksazol')

  const prefixWords = words.slice(0, lastIdx).map((w) => flexVowels(escapeRegex(w)))
  const fullStem = [...prefixWords, flexVowels(lastStemPattern)].join('\\s+')
  return `${fullStem}[a-zçğıöşü]{0,6}`
}

export function fixCombinationConjunctions(text, rakipMolecules = []) {
  let out = String(text || '')
  if (!out || !Array.isArray(rakipMolecules) || rakipMolecules.length < 2) {
    return out
  }

  const mols = rakipMolecules
    .map((m) => String(m || '').trim().toLocaleLowerCase('tr-TR'))
    .filter(Boolean)

  if (mols.length < 2) return out

  // 3 bileşenli sabit kombinasyon desteği (örn. perindopril, indapamid ve amlodipine)
  if (mols.length === 3) {
    const p1 = buildInflectedMoleculePattern(mols[0])
    const p2 = buildInflectedMoleculePattern(mols[1])
    const p3 = buildInflectedMoleculePattern(mols[2])
    const re3 = new RegExp(
      `\\b(${p1})(?:\\s*,\\s*|\\s+(?:ve|ile|\\+|\\/)\\s+)(${p2})\\s+(?:ve|ile|\\+|\\/)\\s+(${p3})\\b`,
      'gi'
    )
    out = out.replace(re3, (_, m1, _m2, m3) => {
      const capFirst = m1[0] === m1[0].toLocaleUpperCase('tr-TR') && m1[0] !== m1[0].toLocaleLowerCase('tr-TR')
      const stem1 = capFirst
        ? mols[0][0].toLocaleUpperCase('tr-TR') + mols[0].slice(1)
        : mols[0]
      return `${stem1}-${mols[1]}-${m3.toLocaleLowerCase('tr-TR')}`
    })
  }

  // 2 bileşenli ardışık çiftler (örn. amoksisilin ve klavulanik aside -> amoksisilin-klavulanik aside)
  for (let idx = 0; idx < mols.length - 1; idx++) {
    const base1 = mols[idx]
    const base2 = mols[idx + 1]
    const p1 = buildInflectedMoleculePattern(base1)
    const p2 = buildInflectedMoleculePattern(base2)
    const re2 = new RegExp(`\\b(${p1})\\s*(?:\\+|\\/|\\bve\\b|\\bile\\b)\\s*(${p2})\\b`, 'gi')

    out = out.replace(re2, (_, m1, m2) => {
      const capFirst = m1[0] === m1[0].toLocaleUpperCase('tr-TR') && m1[0] !== m1[0].toLocaleLowerCase('tr-TR')
      const stem1 = capFirst
        ? base1[0].toLocaleUpperCase('tr-TR') + base1.slice(1)
        : base1
      return `${stem1}-${m2.toLocaleLowerCase('tr-TR')}`
    })
  }

  return out
}

export function formatCprAsThreeParagraphs(rawCpr, { urun = '', rakipMolecules = [] } = {}) {
  const preFixed = fixCombinationConjunctions(rawCpr, rakipMolecules)
  const text = String(preFixed || '').replace(/\r\n/g, '\n').trim()
  if (!text) return ''

  // Eğer metin halihazırda tam 3 boş olmayan paragrafa ayrılmışsa yalnızca boşluklarını standartlaştır
  const existingBlocks = text
    .split(/\n\s*\n/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  if (existingBlocks.length === 3) {
    return existingBlocks.join('\n\n')
  }

  const sentences = splitCprSentences(text)
  if (sentences.length < 3) {
    return existingBlocks.join('\n\n')
  }

  // C (Claim + Etki), P (Özellik + Avantaj + Fayda), R (Recommendation)
  let pStartIndex = 1
  if (sentences.length >= 4 && isBareQuotedClaim(sentences[0])) {
    const urunNorm = String(urun || '').trim().toLocaleLowerCase('tr-TR')
    const secondStartsWithUrun =
      urunNorm && sentences[1].toLocaleLowerCase('tr-TR').startsWith(urunNorm)
    if (!secondStartsWithUrun) {
      pStartIndex = 2
    }
  }

  const claimParagraph = sentences.slice(0, pStartIndex).join(' ')
  const propositionParagraph = sentences.slice(pStartIndex, -1).join(' ')
  const recommendationParagraph = sentences[sentences.length - 1]

  return [claimParagraph, propositionParagraph, recommendationParagraph]
    .filter(Boolean)
    .join('\n\n')
}

// Claim, Proposition ve (varsa) Recommendation ayrı paragraflardır.
// Proposition: Özellik, (karşılaştırma varsa) Avantaj, "Böylece" (v4'te "Bu sayede") ile başlayan Yarar.
function ayirV4Bolumleri(cprText) {
  const paragraflar = String(cprText || '')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
  if (paragraflar.length !== 2 && paragraflar.length !== 3) return null

  const cumleler = splitCprSentences(paragraflar[1])
  // v3 metinleri de üç paragraftır; onlarda avantaj "Bu sayede", yarar "Böylece" ile başlar ve eski ayrıştırma kullanılır
  const ileBaslayanVar = (kalip) => cumleler.some((c) => kalip.test(c.trim()))
  if (paragraflar.length === 3 && ileBaslayanVar(/^bu sayede\b/i) && ileBaslayanVar(/^böylece\b/i)) return null

  return {
    onayli_claim: paragraflar[0],
    avantaj: cumleler.length > 2
      ? cumleler.slice(1, -1).join(' ')
      : (cumleler.length === 2 ? cumleler[0] : ''),
    fayda: cumleler.length > 1 ? cumleler[cumleler.length - 1] : '',
    recommendation: paragraflar[2] || '',
  }
}

export function extractCprParts(cprText) {
  const v4Bolumleri = ayirV4Bolumleri(cprText)
  if (v4Bolumleri) return v4Bolumleri

  const sentences = splitCprSentences(cprText)
  if (sentences.length === 0) {
    return {
      onayli_claim: '',
      avantaj: '',
      fayda: '',
      recommendation: '',
    }
  }

  const onayliClaim = sentences[0] || ''
  const recommendation = sentences.length > 1 ? sentences[sentences.length - 1] : ''
  const middle = sentences.slice(1, -1)

  const avantajIdx = middle.findIndex((s) => /^bu sayede\b/i.test(s.trim()))
  const faydaIdx = middle.findIndex((s) => /^böylece\b/i.test(s.trim()))

  const avantaj =
    avantajIdx !== -1
      ? middle[avantajIdx]
      : (middle[1] || middle[0] || '')

  const fayda =
    faydaIdx !== -1
      ? middle[faydaIdx]
      : (middle[2] || (middle.length > 1 ? middle[middle.length - 1] : ''))

  return {
    onayli_claim: onayliClaim,
    avantaj,
    fayda,
    recommendation,
  }
}
