import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export const SESSION_COOKIE_NAME = 'fast_session'
const SESSION_TTL_MS = 24 * 60 * 60 * 1000 // 24 saat

function getSessionSecret() {
  const base = process.env.SESSION_SECRET || process.env.SUPABASE_SERVICE_KEY
  if (!base) {
    throw new Error('Oturum imzalama anahtarı tanımlı değil')
  }
  return crypto.createHash('sha256').update(`${base}:fast-cpr-session-v1`).digest()
}

export function createSessionToken({ kullanici_id, rol, firma_id }) {
  const payload = {
    uid: kullanici_id,
    rol,
    fid: firma_id || null,
    exp: Date.now() + SESSION_TTL_MS,
  }
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url')
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url')
  return `${payloadB64}.${sig}`
}

export function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [payloadB64, sig] = parts
  if (!payloadB64 || !sig) return null

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url')

  const sigBuf = Buffer.from(sig, 'utf8')
  const expectedBuf = Buffer.from(expectedSig, 'utf8')
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    if (!payload?.uid || !payload?.exp || Date.now() > payload.exp) {
      return null
    }
    return payload
  } catch {
    return null
  }
}

export function attachSessionCookie(response, user) {
  const token = createSessionToken(user)
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  })
  return response
}

export function clearSessionCookie(response) {
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
  return response
}

export function calcDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLon = ((lon2 - lon1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

export function isRecentTrustedSession(session, gps_lat, gps_lon) {
  if (!session || !session.son_giris) return false
  const sonGirisMs = new Date(session.son_giris).getTime()
  if (!Number.isFinite(sonGirisMs)) return false

  const farkSaat = (Date.now() - sonGirisMs) / (1000 * 60 * 60)
  if (farkSaat < 0 || farkSaat >= 24) return false

  const hasClientGps =
    gps_lat !== null &&
    gps_lat !== undefined &&
    gps_lon !== null &&
    gps_lon !== undefined &&
    Number.isFinite(Number(gps_lat)) &&
    Number.isFinite(Number(gps_lon))

  const hasStoredGps =
    session.gps_lat !== null &&
    session.gps_lat !== undefined &&
    session.gps_lon !== null &&
    session.gps_lon !== undefined &&
    Number.isFinite(Number(session.gps_lat)) &&
    Number.isFinite(Number(session.gps_lon))

  if (hasClientGps && hasStoredGps) {
    const mesafe = calcDistanceMeters(
      Number(session.gps_lat),
      Number(session.gps_lon),
      Number(gps_lat),
      Number(gps_lon)
    )
    if (mesafe > 500) return false
  }

  return true
}

function extractCookieValue(request, name) {
  const fromNext = request?.cookies?.get?.(name)?.value
  if (fromNext) return fromNext
  const rawHeader = request?.headers?.get?.('cookie') || ''
  for (const part of rawHeader.split(';')) {
    const idx = part.indexOf('=')
    if (idx === -1) continue
    const k = part.slice(0, idx).trim()
    if (k === name) return decodeURIComponent(part.slice(idx + 1).trim())
  }
  return null
}

export async function requireAuth(request, { roles = null } = {}) {
  const token = extractCookieValue(request, SESSION_COOKIE_NAME)
  const payload = verifySessionToken(token)
  if (!payload) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Oturum açmanız gerekiyor' },
        { status: 401 }
      ),
    }
  }

  const { data: kullanici, error } = await supabase
    .from('kullanicilar')
    .select('id, rol, firma_id, ad_soyad, aktif')
    .eq('id', payload.uid)
    .eq('aktif', true)
    .single()

  if (error || !kullanici) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Geçersiz veya pasif kullanıcı oturumu' },
        { status: 401 }
      ),
    }
  }

  if (kullanici.rol !== 'admin') {
    if (!kullanici.firma_id) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: 'Kullanıcı firma bağlantısı bulunamadı' },
          { status: 403 }
        ),
      }
    }

    const { data: firma } = await supabase
      .from('firmalar')
      .select('id')
      .eq('id', kullanici.firma_id)
      .eq('aktif', true)
      .single()

    if (!firma) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: 'Bağlı firma pasif durumda' },
          { status: 403 }
        ),
      }
    }
  }

  if (Array.isArray(roles) && !roles.includes(kullanici.rol)) {
    return {
      ok: false,
      response: NextResponse.json(
        { success: false, error: 'Bu işlem için yetkiniz yok' },
        { status: 403 }
      ),
    }
  }

  return {
    ok: true,
    user: {
      kullanici_id: kullanici.id,
      rol: kullanici.rol,
      firma_id: kullanici.firma_id,
      ad_soyad: kullanici.ad_soyad,
    },
  }
}
