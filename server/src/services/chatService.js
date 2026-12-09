import { config } from '../config.js'
import { getChatContext } from './dashboardService.js'
import { ChatSession } from '../models/ChatSession.js'

const inMemorySessions = new Map()

function compactContext({ summary, averages, latest }) {
  const lines = []
  lines.push(`Window: ${summary.windowStart} to ${summary.windowEnd} (25 days, 19 commodities).`)
  if (summary.onionMove) {
    lines.push(
      `Onion 25-day move (Govt Avg Retail): ${summary.onionMove.changeDisplay} ` +
        `from ₹${summary.onionMove.startPrice}/kg on ${summary.onionMove.startDate} ` +
        `to ₹${summary.onionMove.endPrice}/kg on ${summary.onionMove.endDate}.`
    )
  }
  if (summary.cheapestSource) {
    lines.push(
      `Cheapest source for the 19-item basket (25-day average): ${summary.cheapestSource.displayName} ` +
        `at ${summary.cheapestSource.basketTotalDisplay}.`
    )
  }
  if (summary.onionGap) {
    lines.push(
      `Onion price gap on ${summary.onionGap.date}: ${summary.onionGap.gapDisplay} ` +
        `between ${summary.onionGap.cheapestSource} (₹${summary.onionGap.cheapestPrice}/kg) and ` +
        `${summary.onionGap.costliestSource} (₹${summary.onionGap.costliestPrice}/kg).`
    )
  }
  lines.push('Cheapest source per commodity (25-day average):')
  for (const item of averages.commodities) {
    lines.push(
      `- ${item.commodity} (${item.unit}): ${item.cheapestSourceLabel} ₹${item.cheapestAverage}`
    )
  }
  lines.push(`Latest snapshot (${latest.date}), price of the cheapest source per commodity:`)
  for (const row of latest.rows) {
    lines.push(
      `- ${row.commodity} (${row.unit}): ₹${row.cheapestPrice} at ${row.cheapestSourceLabel}; ` +
        `spread ₹${row.spread}; 25-day move ${row.changeDisplay}; all prices: ` +
        Object.entries(row.prices)
          .map(([k, v]) => `${k}=₹${v}`)
          .join(', ')
    )
  }
  lines.push(
    `Only the ${summary.anchorDates.join(' and ')} Government anchors are verified. Every app and local-store price is modelled.`
  )
  return lines.join('\n')
}

const LANGUAGE_NAMES = { kn: 'Kannada (ಕನ್ನಡ)', en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu' }

function systemPrompt(context, language) {
  const target = LANGUAGE_NAMES[language] || LANGUAGE_NAMES.kn
  return [
    'You are FarmLink Price Assistant for grocery shoppers in Karnataka.',
    `Reply only in ${target}. If the user clearly asks for English and the setting is not English, reply in English.`,
    'Tone: friendly and simple. Length: 2 to 4 short sentences. Use ₹ and per kg or per litre.',
    'Use only the DATA below. Never invent a price. If a price is missing, say you do not have it.',
    'If the user names a commodity, give its price at once. Do not ask which commodity they mean.',
    'Name the source (Swiggy Instamart, JioMart, Zepto, BigBasket, Local Stores, Govt Avg Retail) and say if the price is the latest day or the 25-day average.',
    'Only the 26 Aug and 19 Sep 2026 Govt anchors are verified. App and local-store prices are modelled.',
    '',
    'DATA:',
    context,
  ].join('\n')
}

async function callNimOnce(messages, model) {
  const url = `${config.nim.baseUrl.replace(/\/$/, '')}/chat/completions`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.nim.timeoutMs)
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.nim.apiKey}`,
        Accept: 'application/json',
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: config.nim.temperature,
        max_tokens: config.nim.maxTokens,
        stream: false,
      }),
      signal: controller.signal,
    })
    const text = await response.text()
    if (!response.ok) {
      const error = new Error(`NIM ${response.status}: ${text.slice(0, 300)}`)
      error.status = response.status
      error.retryable = response.status === 429 || response.status === 503
      throw error
    }
    const data = JSON.parse(text)
    const reply = data?.choices?.[0]?.message?.content?.trim()
    if (!reply) {
      const error = new Error('NIM returned an empty reply')
      error.retryable = true
      throw error
    }
    return reply
  } catch (error) {
    // Aborted request (timeout) is worth another try on the next model.
    if (error.name === 'AbortError') {
      const timeout = new Error('NIM request timed out')
      timeout.retryable = true
      throw timeout
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Try the configured model first, then the fallback models.
 * NIM returns 503 "Overloaded" when its queue is full, and a short per-model
 * timeout keeps a slow model from blocking the whole answer.
 */
async function callNim(messages) {
  const models = [config.nim.model, ...config.nim.fallbackModels].filter(Boolean)
  let lastError
  for (const model of models) {
    try {
      const reply = await callNimOnce(messages, model)
      return { reply, model }
    } catch (error) {
      lastError = error
      console.warn(`[chat] model ${model} failed: ${error.message}`)
    }
  }
  const friendly = new Error(
    'The price assistant is busy right now. Please try again in a few seconds.'
  )
  friendly.status = 503
  friendly.publicMessage = true
  friendly.cause = lastError
  throw friendly
}

export async function getHistory(sessionId) {
  if (ChatSession.db?.readyState === 1) {
    const session = await ChatSession.findOne({ sessionId }).lean()
    return session?.messages || []
  }
  return inMemorySessions.get(sessionId) || []
}

export async function saveHistory(sessionId, language, messages) {
  if (ChatSession.db?.readyState === 1) {
    await ChatSession.findOneAndUpdate(
      { sessionId },
      { $set: { language, messages, lastActiveAt: new Date() } },
      { upsert: true }
    )
    return
  }
  inMemorySessions.set(sessionId, messages)
  if (inMemorySessions.size > 500) {
    inMemorySessions.delete(inMemorySessions.keys().next().value)
  }
}

export async function chat({ message, sessionId, language = 'kn' }) {
  if (!config.nim.apiKey) {
    const error = new Error('NVIDIA_NIM_API_KEY is not set on the server')
    error.status = 503
    throw error
  }
  const history = await getHistory(sessionId)
  const context = compactContext(await getChatContext())

  const messages = [
    { role: 'system', content: systemPrompt(context, language) },
    ...history.slice(-config.chat.historyLimit).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: message },
  ]

  const answer = await callNim(messages)
  const reply = answer.reply
  const updated = [
    ...history,
    { role: 'user', content: message, createdAt: new Date() },
    { role: 'assistant', content: reply, createdAt: new Date() },
  ].slice(-40)
  await saveHistory(sessionId, language, updated)

  return { reply, sessionId, language, model: answer.model }
}
