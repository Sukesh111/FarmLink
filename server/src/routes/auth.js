import { Router } from 'express'
import { User } from '../models/User.js'
import { hashPassword, verifyPassword, signToken, publicUser } from '../services/auth.js'
import { requireAuth } from '../middleware/auth.js'
import { config } from '../config.js'

export const authRouter = Router()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ROLES = ['farmer', 'consumer']

function badRequest(res, message) {
  return res.status(400).json({ error: message })
}

authRouter.post('/auth/register', async (req, res, next) => {
  try {
    const { name = '', email = '', password = '', role = '', phone = '', address = '' } = req.body || {}

    if (!String(name).trim()) return badRequest(res, 'Please enter your name.')
    if (!EMAIL_RE.test(String(email))) return badRequest(res, 'Please enter a valid email address.')
    if (String(password).length < 6) return badRequest(res, 'Password must have at least 6 characters.')
    if (!ROLES.includes(role)) return badRequest(res, 'Account type must be farmer or consumer.')

    const existing = await User.findOne({ email: String(email).toLowerCase().trim() })
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' })
    }

    const user = await User.create({
      name: String(name).trim(),
      email: String(email).toLowerCase().trim(),
      passwordHash: hashPassword(password),
      role,
      phone: String(phone).trim(),
      address: String(address).trim(),
    })

    const token = signToken({ sub: String(user._id), role: user.role })
    return res.status(201).json({ token, user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

authRouter.post('/auth/login', async (req, res, next) => {
  try {
    const { email = '', password = '', role = '' } = req.body || {}

    if (!email || !password) return badRequest(res, 'Please enter your email and password.')

    const user = await User.findOne({ email: String(email).toLowerCase().trim() })
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Email or password is not correct.' })
    }

    if (role && user.role !== role) {
      return res.status(403).json({
        error: `This is a ${user.role} account. Use the ${user.role} login page.`,
      })
    }

    const token = signToken({ sub: String(user._id), role: user.role })
    return res.json({ token, user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

/**
 * Google sign-in. The browser sends the Google ID token ("credential").
 * We check it with Google, then find or create the account.
 */
authRouter.post('/auth/google', async (req, res, next) => {
  try {
    if (!config.googleClientId) {
      return res.status(503).json({ error: 'Google sign-in is not set up yet.' })
    }

    const { credential = '', role = 'consumer' } = req.body || {}
    if (!credential) return badRequest(res, 'Google did not send a login token.')
    if (!ROLES.includes(role)) return badRequest(res, 'Account type must be farmer or consumer.')

    const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    const googleResponse = await fetch(verifyUrl)
    if (!googleResponse.ok) {
      return res.status(401).json({ error: 'Google could not verify this login. Try again.' })
    }

    const profile = await googleResponse.json()
    if (profile.aud !== config.googleClientId) {
      return res.status(401).json({ error: 'This Google login is for another app.' })
    }
    if (String(profile.email_verified) !== 'true') {
      return res.status(401).json({ error: 'Your Google email is not verified.' })
    }
    if (!EMAIL_RE.test(String(profile.email || ''))) {
      return res.status(401).json({ error: 'Google did not send a valid email address.' })
    }

    const email = String(profile.email).toLowerCase().trim()
    let user = await User.findOne({ email })

    if (!user) {
      user = await User.create({
        name: String(profile.name || email.split('@')[0]).trim(),
        email,
        // Google accounts have no local password.
        passwordHash: hashPassword(`google-${profile.sub || email}`),
        role,
      })
    }

    const token = signToken({ sub: String(user._id), role: user.role })
    return res.json({ token, user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})

authRouter.get('/auth/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub)
    if (!user) return res.status(401).json({ error: 'Your account no longer exists.' })
    return res.json({ user: publicUser(user) })
  } catch (error) {
    return next(error)
  }
})
