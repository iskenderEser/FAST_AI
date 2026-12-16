import crypto from 'crypto'
import { supabase } from '@/lib/supabase'

function getPhoneHashSecret() {
  const base = process.env.PHONE_HASH_SECRET || process.env.SUPABASE_SERVICE_KEY
  if (!base) {
    throw new Error('Telefon gizleme anahtarı tanımlı değil')
  }
  return crypto.createHash('sha256').update(`${base}:fast-cpr-phone-v2`).digest()
}

export function normalizePhone(phone) {
  const raw = String(phone || '').trim()
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10) return '0' + digits
  if (digits.length === 11 && digits.startsWith('0')) return digits
  if (digits.length === 12 && digits.startsWith('90')) return '0' + digits.slice(2)
  return raw
}

export function hashPhoneSecure(phone) {
  const normalized = normalizePhone(phone)
  const digest = crypto
    .createHmac('sha256', getPhoneHashSecret())
    .update(normalized)
    .digest('hex')
  return `v2:${digest}`
}

export function legacyHashPhone(phone) {
  const str = String(phone || '')
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16)
}

export function getCandidatePhoneHashes(phone) {
  const raw = String(phone || '').trim()
  const normalized = normalizePhone(raw)
  return Array.from(
    new Set([
      hashPhoneSecure(normalized),
      legacyHashPhone(normalized),
      legacyHashPhone(raw),
    ])
  )
}

export async function upgradePhoneHashIfNeeded(kullaniciId, currentHash, phone) {
  const secure = hashPhoneSecure(phone)
  if (!kullaniciId || currentHash === secure) return secure

  const { error } = await supabase
    .from('kullanicilar')
    .update({ telefon_hash: secure })
    .eq('id', kullaniciId)

  if (error) {
    console.error('Telefon özeti güncellenemedi:', error.message)
  }

  return secure
}
