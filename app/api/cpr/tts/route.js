import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth'

const VOICE_MAP = {
  ela: process.env.ELEVENLABS_ELA_VOICE_ID?.trim() || 'D2dHiTSPRx6l2bhKGmyJ',
  efe: process.env.ELEVENLABS_EFE_VOICE_ID?.trim() || 'IuRRIAcbQK5AQk1XevPj',
}

const DEFAULT_MODEL_ID = 'eleven_v4'
const SURUM = 'fast-tts-v5-tr-fonetik'
const TTS_ONBELLEK_DIZINI = join(tmpdir(), 'fast-cpr-tts-cache')
const bellekOnbellegi = new Map()

const KELIME_BASI = '(?:^|(?<=[^A-Za-zÇĞİÖŞÜçğıöşüâîû0-9]))'
const KELIME_SONU = '(?=$|[^A-Za-zÇĞİÖŞÜçğıöşüâîû0-9])'
const TR_HARF = '[A-Za-zÇĞİÖŞÜçğıöşüâîû]'
const TR_UNLU = '[AEIİOÖUÜaeıioöuüâîû]'
const TR_KUCUK = '[a-zçğıöşüâîû]'

const COK_HECELI_K_YUMUSAMA = new RegExp(
  `${KELIME_BASI}(${TR_HARF}*${TR_UNLU}${TR_HARF}*${TR_UNLU})k['’]([aeıioöuü]${TR_KUCUK}*)${KELIME_SONU}`,
  'g'
)
const OZEL_AD_X_EKI = new RegExp(
  `${KELIME_BASI}(${TR_HARF}{2,})[xX]['’](${TR_KUCUK}+)${KELIME_SONU}`,
  'g'
)
const OZEL_AD_KESME_AKISI = new RegExp(
  `(${TR_KUCUK})['’](${TR_KUCUK}+)${KELIME_SONU}`,
  'g'
)

/**
 * Ekrandaki ve PDF'teki TDK yazımına dokunmadan, yalnızca TTS motoruna giden metinde
 * Türkçe özel ad eklerinin doğal konuşma sesletimiyle okunmasını sağlar
 * (ör. "Majezik’i" -> "Majeziği", "Zitromax’ı" -> "Zitromaksı", "Augmentin’i" -> "Augmentini").
 */
function hazirlaTtsMetni(ham = '') {
  return String(ham || '')
    .replace(COK_HECELI_K_YUMUSAMA, '$1ğ$2')
    .replace(OZEL_AD_X_EKI, '$1ks$2')
    .replace(OZEL_AD_KESME_AKISI, '$1$2')
}

const VOICE_SETTINGS = {
  stability: 0.5,
  similarity_boost: 0.75,
  style: 0,
  use_speaker_boost: true,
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

export async function POST(request) {
  try {
    const auth = await requireAuth(request, { roles: ['admin', 'yonetici', 'kullanici'] })
    if (!auth.ok) return auth.response

    const body = await request.json().catch(() => ({}))
    const metin = typeof body?.text === 'string' ? body.text.replace(/\r\n/g, '\n').trim() : ''
    const voiceKey = body?.voice === 'ela' ? 'ela' : 'efe'

    if (!metin) {
      return NextResponse.json({ error: 'Seslendirilecek metin boş.' }, { status: 400 })
    }
    if (metin.length > 5000) {
      return NextResponse.json({ error: 'Metin 5000 karakteri aşamaz.' }, { status: 400 })
    }

    const apiKey = process.env.ELEVENLABS_API_KEY?.trim()
    if (!apiKey) {
      return NextResponse.json(
        { error: 'ELEVENLABS_API_KEY tanımlı değil.' },
        { status: 500 }
      )
    }

    const sesMetni = hazirlaTtsMetni(metin)
    const voiceId = VOICE_MAP[voiceKey]
    const modelId = process.env.ELEVENLABS_MODEL_ID?.trim() || DEFAULT_MODEL_ID
    const anahtar = createHash('sha256')
      .update(`${SURUM}|${voiceKey}|${voiceId}|${modelId}|${sesMetni}`)
      .digest('hex')

    const onbellek = await onbellektenOku(anahtar)
    if (onbellek) {
      return new NextResponse(onbellek, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(onbellek.byteLength),
          'Cache-Control': 'no-store',
        },
      })
    }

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
          text: sesMetni,
          model_id: modelId,
          voice_settings: VOICE_SETTINGS,
        }),
        cache: 'no-store',
      }
    )

    if (!yanit.ok) {
      const detay = await yanit.text().catch(() => '')
      console.error('ElevenLabs TTS hatası:', yanit.status, detay.slice(0, 300))
      return NextResponse.json(
        { error: `ElevenLabs ses üretimi başarısız (HTTP ${yanit.status})` },
        { status: 502 }
      )
    }

    const buf = Buffer.from(await yanit.arrayBuffer())
    await onbellegeYaz(anahtar, buf)

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(buf.byteLength),
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('CPR TTS route hatası:', err)
    return NextResponse.json({ error: 'Seslendirme sırasında sunucu hatası oluştu.' }, { status: 500 })
  }
}
