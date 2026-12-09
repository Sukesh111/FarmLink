import { verifyToken } from '../services/auth.js'

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  const payload = verifyToken(token)

  if (!payload) {
    return res.status(401).json({ error: 'Please sign in to continue.' })
  }

  req.user = payload
  return next()
}

export function requireRole(role) {
  return function roleCheck(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Please sign in to continue.' })
    }
    if (req.user.role !== role) {
      return res.status(403).json({ error: `This page needs a ${role} account.` })
    }
    return next()
  }
}
