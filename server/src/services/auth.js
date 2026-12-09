import crypto from 'node:crypto'
import { config } from '../config.js'

const KEY_LENGTH = 64
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000

/** scrypt hash, stored as "salt:hash". */
export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(String(password), salt, KEY_LENGTH).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password, stored = '') {
  const [salt, hash] = String(stored).split(':')
  if (!salt || !hash) return false
  const derived = crypto.scryptSync(String(password), salt, KEY_LENGTH)
  const expected = Buffer.from(hash, 'hex')
  if (expected.length !== derived.length) return false
  return crypto.timingSafeEqual(expected, derived)
}

/** Compact signed token: base64url(payload).base64url(hmac). */
export function signToken(payload, ttlMs = TOKEN_TTL_MS) {
  const body = { ...payload, exp: Date.now() + ttlMs }
  const data = Buffer.from(JSON.stringify(body)).toString('base64url')
  const signature = crypto
    .createHmac('sha256', config.authSecret)
    .update(data)
    .digest('base64url')
  return `${data}.${signature}`
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string') return null
  const [data, signature] = token.split('.')
  if (!data || !signature) return null

  const expected = crypto
    .createHmac('sha256', config.authSecret)
    .update(data)
    .digest('base64url')

  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString())
    if (!payload.exp || payload.exp < Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function publicUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
  }
}
