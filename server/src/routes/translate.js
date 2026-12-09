import { Router } from 'express'

export const translateRouter = Router()

/**
 * Text translation for the site language picker.
 *
 * The Google Translate gadget translated the page in place and kept old nodes,
 * so a page could end up with two languages at the same time (for example
 * Kannada with some Hindi words left over). The frontend now sends every text
 * string of the page here and swaps in the answer, so a page has one language
 * only.
 *
 * Endpoint: POST /api/translate  { target: "kn", texts: ["Dashboard", ...] }
 * Answer:   { target, translations: ["ಡ್ಯಾಶ್‌ಬೋರ್ಡ್", ...] }
 */

const ALLOWED = new Set(['kn', 'hi', 'ta', 'te', 'ml', 'bn', 'mr', 'gu', 'en'])
const MAX_TEXTS = 120
const MAX_TEXT_LENGTH = 600
const MAX_CACHE = 8000

const cache = new Map()

async function translateText(text, target) {
  const key = `${target}:${text}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit

  const url =
    'https://translate.googleapis.com/translate_a/single' +
    `?client=gtx&sl=en&tl=${target}&dt=t&q=${encodeURIComponent(text)}`

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (FarmLink translator)' },
      })
      if (!response.ok) throw new Error(`translate status ${response.status}`)
      const data = await response.json()
      const joined = Array.isArray(data?.[0])
        ? data[0].map((part) => (Array.isArray(part) ? part[0] || '' : '')).join('')
        : ''
      if (!joined.trim()) throw new Error('empty translation')
      if (cache.size > MAX_CACHE) cache.clear()
      cache.set(key, joined)
      return joined
    } catch (error) {
      if (attempt === 1) return text
    }
  }
  return text
}

async function mapLimit(items, limit, worker) {
  const results = new Array(items.length)
  let index = 0

  async function run() {
    while (index < items.length) {
      const current = index
      index += 1
      results[current] = await worker(items[current])
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run))
  return results
}

translateRouter.post('/translate', async (req, res, next) => {
  try {
    const { target, texts } = req.body || {}

    if (!ALLOWED.has(target)) {
      return res.status(400).json({ error: 'Unsupported target language' })
    }
    if (!Array.isArray(texts)) {
      return res.status(400).json({ error: 'texts must be an array' })
    }

    const list = texts
      .slice(0, MAX_TEXTS)
      .map((text) => String(text ?? '').slice(0, MAX_TEXT_LENGTH))

    if (target === 'en') {
      return res.json({ target, translations: list })
    }

    const translations = await mapLimit(list, 8, (text) =>
      text.trim() ? translateText(text, target) : text
    )

    res.json({ target, translations })
  } catch (error) {
    next(error)
  }
})
