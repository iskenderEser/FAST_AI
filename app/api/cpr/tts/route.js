import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'

const DEFAULT_VOICE_ID = 'DpEiQMnL9WxMsymCsjPY'
const ELEVENLABS_MODEL_ID = 'eleven_multilingual_v2'
const ELEVENLABS_PARCA_LIMITI = 4000
const SURUM = 'fast-cpr-tts-v1'
const TTS_ONBELLEK_DIZINI = join(tmpdir(), 'fast-cpr-tts-cache')
const bellekOnbellegi = new Map()

const VOICE_SETTINGS = {
  stability: 0.72,
  similarity_boost: 0.75,
  style: 0,
  use_speaker_boost: true,
}

// MPEG-1 Layer 3, 44.1 kHz, 128 kbps, Mono (0xFF 0xFB 0x90 0xC0) -> 417 bayt = 26.122 ms
const MP3_SESSIZ_KARE = (() => {
  const kare = Buffer.alloc(417, 0)
  kare[0] = 0xff
  kare[1] = 0xfb
  kare[2] = 0x90
  kare[3] = 0xc0
  return kare
})()
const MP3_KARE_SURE_MS = (1152 / 44100) * 1000

function sessizMp3Uret(sureMs) {
  const kareSayisi = Math.max(1, Math.round(sureMs / MP3_KARE_SURE_MS))
  return Buffer.concat(Array.from({ length: kareSayisi }, () => MP3_SESSIZ_KARE))
}

function id3BasliginiAt(buf) {
  if (buf.length > 10 && buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) {
    const boyut =
      ((buf[6] & 0x7f) << 21) |
      ((buf[7] & 0x7f) << 14) |
      ((buf[8] & 0x7f) << 7) |
      (buf[9] & 0x7f)
    const bitis = 10 + boyut
    if (bitis < buf.length) return buf.subarray(bitis)
  }
  return buf
}

function uzunMetniBol(metin, limit = ELEVENLABS_PARCA_LIMITI) {
  if (metin.length <= limit) return [metin]
  const cumleler = metin.split(/(?<=[.!?])\s+/)
  const parcalar = []
  let guncel = ''
  for (const c of cumleler) {
    if ((guncel + ' ' + c).trim().length <= limit) {
      guncel = guncel ? `${guncel} ${c}` : c
    } else {
      if (guncel) parcalar.push(guncel)
      guncel = c.slice(0, limit)
    }
  }
  if (guncel) parcalar.push(guncel)
  return parcalar
}

function normalizeCprForSpeech(input) {
  if (!input) return ''
  let t = input.replace(/\r\n/g, '\n').trim()

  // Pozoloji okunuş normalizasyonu
  t = t.replace(
    /\b(?:günde\s+)?iki\s+çarpı\s+bir(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    '12 saat arayla günde iki kere'
  )
  t = t.replace(
    /\b(?:günde\s+)?2\s*[x×*]\s*1(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    '12 saat arayla günde iki kere'
  )
  t = t.replace(
    /\b(?:günde\s+)?1\s*[x×*]\s*1(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    'günde bir kere'
  )
  t = t.replace(
    /\b(?:günde\s+)?3\s*[x×*]\s*1(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    '8 saat arayla günde üç kere'
  )
  t = t.replace(
    /\b(?:günde\s+)?4\s*[x×*]\s*1(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    '6 saat arayla günde dört kere'
  )
  t = t.replace(
    /\b(?:günde\s+)?2\s*[x×*]\s*2(?:\s+(?:dozla|dozunda|dozlamayla|pozolojisiyle|rejimiyle))?\b/gi,
    '12 saat arayla günde iki kere ikişer doz'
  )

  // Claim cümlesini bölmeden tırnak içi hasta yakınması (!) ve "— diyen hastalarınız —" ton ayrımı
  t = t.replace(
    /^["“]([^"”]+)["”]\s*(diyen\s+hastalarınız(?:da|ın)?)\s*,?\s*/i,
    (_m, quote, diyen) => {
      const cleanQuote = quote.trim().replace(/[.!?…]+$/, '')
      return `"${cleanQuote}!" — ${diyen} — `
    }
  )

  return t
}

function sesMetniniAdimlaraBol(hamMetin) {
  const islenmis = normalizeCprForSpeech(hamMetin)
  const paragraflar = islenmis
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)

  const adimlar = []
  for (let i = 0; i < paragraflar.length; i += 1) {
    for (const parca of uzunMetniBol(paragraflar[i])) {
      adimlar.push({ tip: 'metin', metin: parca })
    }
    if (i < paragraflar.length - 1) {
      adimlar.push({ tip: 'es', sureMs: 350 })
    }
  }
  return adimlar
}

async function onbellektenOku(anahtar) {
  const bellekte = bellekOnbellegi.get(anahtar)
  if (bellekte) return bellekte
  try {
    const dosya = await readFile(join(TTS_ONBELLEK_DIZINI, `${anahtar}.mp3`))
    bellekOnbellegi.set(anahtar, dosya)
    return dosya
  } catch {
    return null
  }
}

async function onbellegeYaz(anahtar, veri) {
  bellekOnbellegi.set(anahtar, veri)
  try {
    await mkdir(TTS_ONBELLEK_DIZINI, { recursive: true })
    await writeFile(join(TTS_ONBELLEK_DIZINI, `${anahtar}.mp3`), veri)
  } catch {
    // Salt okunur ortamda bellek önbelleği yeterlidir.
  }
}

async function elevenLabsParcaUret({ apiKey, voiceId, parca, oncekiMetin, sonrakiMetin }, attempt = 1) {
  const yanit = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: {
        'xi-api-key': apiKey,
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: parca,
        model_id: ELEVENLABS_MODEL_ID,
        language_code: 'tr',
        voice_settings: VOICE_SETTINGS,
        ...(oncekiMetin ? { previous_text: oncekiMetin } : {}),
        ...(sonrakiMetin ? { next_text: sonrakiMetin } : {}),
      }),
      cache: 'no-store',
    }
  )

  if ((yanit.status === 409 || yanit.status === 429) && attempt < 3) {
    await new Promise((r) => setTimeout(r, 800 * attempt))
    return elevenLabsParcaUret({ apiKey, voiceId, parca, oncekiMetin, sonrakiMetin }, attempt + 1)
  }

  return yanit
}

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const body = await request.json().catch(() => ({}))
    const rawText = typeof body?.text === 'string' ? body.text.trim() : ''

    if (!rawText) {
      return NextResponse.json({ error: 'Seslendirilecek CPR metni boş.' }, { status: 400 })
    }
    if (rawText.length > 6000) {
      return NextResponse.json({ error: 'CPR metni 6000 karakteri aşamaz.' }, { status: 400 })
    }

    const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
    if (!apiKey) {
      return NextResponse.json(
        { error: 'ELEVENLABS_API_KEY ortam değişkeni tanımlı değil.' },
        { status: 500 }
      )
    }

    const voiceId = process.env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_VOICE_ID
    const adimlar = sesMetniniAdimlaraBol(rawText)
    const metinAdimlari = adimlar.filter((a) => a.tip === 'metin')

    if (metinAdimlari.length === 0) {
      return NextResponse.json({ error: 'Seslendirilecek CPR metni boş.' }, { status: 400 })
    }

    const sesTamponlari = []

    for (let i = 0; i < adimlar.length; i += 1) {
      const adim = adimlar[i]
      if (adim.tip === 'es') {
        sesTamponlari.push(sessizMp3Uret(adim.sureMs))
        continue
      }

      const parca = adim.metin
      let oncekiMetin
      for (let j = i - 1; j >= 0; j -= 1) {
        if (adimlar[j].tip === 'metin') {
          oncekiMetin = adimlar[j].metin.slice(-220)
          break
        }
      }
      let sonrakiMetin
      for (let j = i + 1; j < adimlar.length; j += 1) {
        if (adimlar[j].tip === 'metin') {
          sonrakiMetin = adimlar[j].metin.slice(0, 220)
          break
        }
      }

      const anahtar = createHash('sha256')
        .update(`${SURUM}|${voiceId}|${ELEVENLABS_MODEL_ID}|tr|${parca}`)
        .digest('hex')

      const onbellek = await onbellektenOku(anahtar)
      if (onbellek) {
        sesTamponlari.push(sesTamponlari.length > 0 ? id3BasliginiAt(onbellek) : onbellek)
        continue
      }

      const yanit = await elevenLabsParcaUret({
        apiKey,
        voiceId,
        parca,
        oncekiMetin,
        sonrakiMetin,
      })

      if (!yanit.ok) {
        const detay = await yanit.text().catch(() => '')
        console.error('ElevenLabs TTS hatası:', yanit.status, detay.slice(0, 300))
        return NextResponse.json(
          { error: 'Ses üretimi başarısız oldu.' },
          { status: 502 }
        )
      }

      const buf = Buffer.from(await yanit.arrayBuffer())
      await onbellegeYaz(anahtar, buf)
      sesTamponlari.push(sesTamponlari.length > 0 ? id3BasliginiAt(buf) : buf)
    }

    const birlesik = Buffer.concat(sesTamponlari)
    return new NextResponse(birlesik, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(birlesik.byteLength),
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('CPR TTS route hatası:', err)
    return NextResponse.json({ error: 'Seslendirme sırasında sunucu hatası oluştu.' }, { status: 500 })
  }
}
