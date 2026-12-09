import { DailyPrice } from '../models/DailyPrice.js'
import { Commodity } from '../models/Commodity.js'
import { Source } from '../models/Source.js'
import { DashboardMeta } from '../models/DashboardMeta.js'

export const MARKET_SOURCE_KEYS = ['swiggy', 'jiomart', 'zepto', 'bigbasket', 'local']

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const rupees = (n) => `₹${round2(n).toFixed(2)}`
const rupeesWhole = (n) => `₹${Math.round(Number(n))}`

/** Spreadsheet TEXT(value, "+0.0%;-0.0%") behaviour. */
export function formatSignedPercent(fraction) {
  const value = Number(fraction) * 100
  const rounded = Math.round(Math.abs(value) * 10) / 10
  const sign = value < 0 ? '-' : '+'
  return `${sign}${rounded.toFixed(1)}%`
}

export async function getMeta() {
  return DashboardMeta.findOne({ key: 'main' }).lean()
}

export async function getWindow() {
  const meta = await getMeta()
  if (meta) return { start: meta.windowStart, end: meta.windowEnd, meta }
  const [first] = await DailyPrice.find().sort({ date: 1 }).limit(1).lean()
  const [last] = await DailyPrice.find().sort({ date: -1 }).limit(1).lean()
  if (!first || !last) throw new Error('No price data. Run `npm run seed` first.')
  return { start: first.date, end: last.date, meta: null }
}

async function loadSources() {
  return Source.find().sort({ sortOrder: 1 }).lean()
}

function sourceLabelMap(sources) {
  return new Map(sources.map((s) => [s.key, s.displayName]))
}

/**
 * 25-day average per commodity and source, plus the cheapest market source.
 * Mirrors the AVERAGEIF grid on the Dashboard sheet.
 */
export async function getAverages() {
  const { start, end } = await getWindow()
  const rows = await DailyPrice.aggregate([
    { $match: { date: { $gte: start, $lte: end } } },
    {
      $group: {
        _id: { commodity: '$commodity', source: '$sourceKey' },
        average: { $avg: '$price' },
        days: { $sum: 1 },
      },
    },
  ])
  const sources = await loadSources()
  const labels = sourceLabelMap(sources)
  const commodities = await Commodity.find().sort({ sortOrder: 1 }).lean()

  const grid = new Map()
  for (const row of rows) {
    const key = row._id.commodity
    if (!grid.has(key)) grid.set(key, {})
    grid.get(key)[row._id.source] = round2(row.average)
  }

  const items = commodities
    .filter((c) => grid.has(c.name))
    .map((c) => {
      const averages = grid.get(c.name)
      const marketAvg = MARKET_SOURCE_KEYS.filter((k) => averages[k] != null)
      const cheapestSourceKey = marketAvg.reduce(
        (best, key) => (averages[key] < averages[best] ? key : best),
        marketAvg[0]
      )
      return {
        commodity: c.name,
        unit: c.unit,
        category: c.category,
        averages,
        cheapestSource: cheapestSourceKey,
        cheapestSourceLabel: labels.get(cheapestSourceKey) || cheapestSourceKey,
        cheapestAverage: averages[cheapestSourceKey],
      }
    })

  return { windowStart: start, windowEnd: end, sources, commodities: items }
}

/** 19-item basket total per source. Mirrors the "Basket total" row. */
export async function getBasketTotals() {
  const { start, end } = await getWindow()
  const rows = await DailyPrice.aggregate([
    { $match: { date: { $gte: start, $lte: end } } },
    {
      $group: {
        _id: { commodity: '$commodity', source: '$sourceKey' },
        average: { $avg: '$price' },
      },
    },
    // The spreadsheet sums the ROUND(...,2) average cells, so round first.
    { $project: { average: { $round: ['$average', 2] } } },
    {
      $group: {
        _id: '$_id.source',
        total: { $sum: '$average' },
        itemCount: { $sum: 1 },
      },
    },
    { $sort: { total: 1 } },
  ])
  const sources = await loadSources()
  const labels = sourceLabelMap(sources)
  const totals = new Map(rows.map((r) => [r._id, round2(r.total)]))
  const basket = sources.map((s) => ({
    sourceKey: s.key,
    displayName: s.displayName,
    isGovt: s.isGovt,
    itemCount: rows.find((r) => r._id === s.key)?.itemCount || 0,
    total: totals.get(s.key) ?? null,
    totalDisplay: totals.has(s.key) ? rupeesWhole(totals.get(s.key)) : null,
  }))
  const cheapest = MARKET_SOURCE_KEYS.map((k) => basket.find((b) => b.sourceKey === k))
    .filter((b) => b && b.total != null)
    .sort((a, b) => a.total - b.total)[0]

  return {
    windowStart: start,
    windowEnd: end,
    itemCount: cheapest?.itemCount || 0,
    basket,
    cheapestBasket: cheapest
      ? {
          sourceKey: cheapest.sourceKey,
          displayName: cheapest.displayName,
          total: cheapest.total,
          totalDisplay: cheapest.totalDisplay,
        }
      : null,
  }
}

/** Onion 25-day move (Government series), first to last day of the window. */
export async function getOnionMove() {
  const { start, end } = await getWindow()
  const rows = await DailyPrice.aggregate([
    { $match: { commodity: 'Onion', sourceKey: 'govt', date: { $gte: start, $lte: end } } },
    { $sort: { date: 1 } },
    {
      $group: {
        _id: '$commodity',
        first: { $first: { date: '$date', price: '$price' } },
        last: { $last: { date: '$date', price: '$price' } },
      },
    },
  ])
  const onion = rows[0]
  if (!onion) return null
  const change = onion.last.price / onion.first.price - 1
  const rounded = round2(change * 1000) / 1000
  return {
    commodity: 'Onion',
    unit: 'kg',
    startDate: onion.first.date,
    endDate: onion.last.date,
    startPrice: round2(onion.first.price),
    endPrice: round2(onion.last.price),
    change: rounded, // fraction, e.g. 0.422
    changePct: round2(rounded * 100),
    changeDisplay: formatSignedPercent(rounded),
    display: `${formatSignedPercent(rounded)} (${rupees(onion.last.price)}/kg)`,
  }
}

/** Onion price gap on the last day of the window (MAX - MIN across market sources). */
export async function getOnionGap(date) {
  const { end } = await getWindow()
  const target = date || end
  const rows = await DailyPrice.aggregate([
    { $match: { commodity: 'Onion', date: target, sourceKey: { $in: MARKET_SOURCE_KEYS } } },
    {
      $group: {
        _id: '$commodity',
        min: { $min: '$price' },
        max: { $max: '$price' },
        minSource: { $min: '$sourceKey' },
      },
    },
  ])
  if (!rows.length) return null
  const row = rows[0]
  const bySource = await DailyPrice.find({
    commodity: 'Onion',
    date: target,
    sourceKey: { $in: MARKET_SOURCE_KEYS },
  })
    .sort({ price: 1 })
    .lean()
  const gap = round2(row.max - row.min)
  return {
    date: target,
    commodity: 'Onion',
    gap,
    gapDisplay: rupees(gap),
    cheapestSource: bySource[0]?.sourceKey || null,
    cheapestPrice: bySource[0] ? round2(bySource[0].price) : null,
    costliestSource: bySource[bySource.length - 1]?.sourceKey || null,
    costliestPrice: bySource.at(-1) ? round2(bySource.at(-1).price) : null,
  }
}

/** Everything on the four Dashboard cards. */
export async function getSummary() {
  const [move, gap, basket, meta] = await Promise.all([
    getOnionMove(),
    getOnionGap(),
    getBasketTotals(),
    getMeta(),
  ])
  return {
    windowStart: basket.windowStart,
    windowEnd: basket.windowEnd,
    onionMove: move,
    cheapestSource: basket.cheapestBasket
      ? {
          sourceKey: basket.cheapestBasket.sourceKey,
          displayName: basket.cheapestBasket.displayName,
          basketTotal: basket.cheapestBasket.total,
          basketTotalDisplay: basket.cheapestBasket.totalDisplay,
        }
      : null,
    onionGap: gap,
    cheapestBasket: basket.cheapestBasket,
    disclaimer: meta?.disclaimer || '',
    generatedAt: meta?.generatedAt || '',
    anchorsVerified: meta?.anchorsVerified ?? true,
    anchorDates: meta?.anchorDates || [],
  }
}

/** Daily series for one commodity (or all commodities if omitted). */
export async function getDailySeries({ commodity, from, to, source } = {}) {
  const { start, end } = await getWindow()
  const match = {
    date: { $gte: from || start, $lte: to || end },
  }
  if (commodity) match.commodity = commodity
  if (source) match.sourceKey = source
  const rows = await DailyPrice.find(match)
    .sort({ date: 1, commodity: 1 })
    .select('-_id -__v -createdAt -updatedAt')
    .lean()

  const byDate = new Map()
  for (const row of rows) {
    if (!byDate.has(row.date)) byDate.set(row.date, { date: row.date, commodities: [] })
    byDate.get(row.date).commodities.push({
      commodity: row.commodity,
      sourceKey: row.sourceKey,
      price: round2(row.price),
      isModelled: row.isModelled,
    })
  }
  return { windowStart: from || start, windowEnd: to || end, days: [...byDate.values()] }
}

/** Snapshot for one date, shaped for the price table, with % move over the window. */
export async function getLatest({ date } = {}) {
  const { start, end } = await getWindow()
  const target = date || end
  const rows = await DailyPrice.find({ date: target }).lean()
  if (!rows.length) return { date: target, rows: [] }

  const sources = await loadSources()
  const labels = sourceLabelMap(sources)

  const moves = await DailyPrice.aggregate([
    { $match: { sourceKey: 'govt', date: { $gte: start, $lte: end } } },
    { $sort: { date: 1 } },
    {
      $group: {
        _id: '$commodity',
        first: { $first: '$price' },
        last: { $last: '$price' },
      },
    },
  ])
  const moveMap = new Map(moves.map((m) => [m._id, m.first ? m.last / m.first - 1 : 0]))

  const commodities = await Commodity.find().sort({ sortOrder: 1 }).lean()
  const unitMap = new Map(commodities.map((c) => [c.name, c.unit]))
  const grouped = new Map()
  for (const row of rows) {
    if (!grouped.has(row.commodity)) grouped.set(row.commodity, {})
    grouped.get(row.commodity)[row.sourceKey] = round2(row.price)
  }

  const items = commodities
    .filter((c) => grouped.has(c.name))
    .map((c) => {
      const prices = grouped.get(c.name)
      const marketKeys = MARKET_SOURCE_KEYS.filter((k) => prices[k] != null)
      const cheapestKey = marketKeys.reduce(
        (best, key) => (prices[key] < prices[best] ? key : best),
        marketKeys[0]
      )
      const spread = round2(
        Math.max(...marketKeys.map((k) => prices[k])) - Math.min(...marketKeys.map((k) => prices[k]))
      )
      const move = moveMap.get(c.name) ?? null
      return {
        commodity: c.name,
        unit: unitMap.get(c.name) || c.unit,
        category: c.category,
        prices,
        cheapestSource: cheapestKey,
        cheapestSourceLabel: labels.get(cheapestKey) || cheapestKey,
        cheapestPrice: prices[cheapestKey],
        spread,
        spreadDisplay: rupees(spread),
        change: move == null ? null : round2(move * 1000) / 1000,
        changePct: move == null ? null : round2(move * 100),
        changeDisplay: move == null ? '' : formatSignedPercent(move),
      }
    })
    .sort((a, b) => b.cheapestPrice - a.cheapestPrice)

  return {
    date: target,
    windowStart: start,
    windowEnd: end,
    sources: sources.map((s) => ({
      key: s.key,
      name: s.name,
      displayName: s.displayName,
      isGovt: s.isGovt,
    })),
    rows: items,
  }
}

/** Compact text digest used to ground the chatbot. */
export async function getChatContext() {
  const [summary, averages, latest] = await Promise.all([
    getSummary(),
    getAverages(),
    getLatest(),
  ])
  return { summary, averages, latest }
}
