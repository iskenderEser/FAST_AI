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

export function formatCprAsThreeParagraphs(rawCpr, { urun = '' } = {}) {
  const text = String(rawCpr || '').replace(/\r\n/g, '\n').trim()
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

export function extractCprParts(cprText) {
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
