import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { config } from '../config.js'
import { chat } from '../services/chatService.js'

export const chatRouter = Router()

const limiter = rateLimit({
  windowMs: config.chat.rateWindowMs,
  max: config.chat.rateMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many chat messages. Please wait a moment and try again.' },
})

chatRouter.post('/chat', limiter, async (req, res, next) => {
  try {
    const { message, sessionId, language } = req.body || {}
    if (typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'message is required' })
    }
    if (message.length > 1000) {
      return res.status(400).json({ error: 'message is too long (max 1000 characters)' })
    }
    const id =
      typeof sessionId === 'string' && sessionId.trim() ? sessionId.trim() : randomUUID()
    const result = await chat({
      message: message.trim(),
      sessionId: id,
      language: typeof language === 'string' ? language : 'kn',
    })
    res.json(result)
  } catch (error) {
    if (error.status === 503) {
      return res.status(503).json({ error: error.message })
    }
    next(error)
  }
})
