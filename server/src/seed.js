import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect, disconnect } from './db.js'
import { config } from './config.js'
import { Commodity } from './models/Commodity.js'
import { Source } from './models/Source.js'
import { DailyPrice } from './models/DailyPrice.js'
import { DashboardMeta } from './models/DashboardMeta.js'
import { IndexGrid } from './models/IndexGrid.js'
import {
  SOURCE_COLUMNS,
  loadWorkbook,
  normaliseWorkbook,
  isVerifiedPoint,
  slugify,
} from './lib/parseWorkbook.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(__dirname, '..', 'data')

const CATEGORY_BY_COMMODITY = {
  Onion: 'vegetables',
  Tomato: 'vegetables',
  Potato: 'vegetables',
  Rice: 'cereals',
  Wheat: 'cereals',
  'Atta (Wheat)': 'cereals',
  'Tur / Arhar Dal': 'pulses',
  'Chana Dal': 'pulses',
  'Moong Dal': 'pulses',
  'Urad Dal': 'pulses',
  'Masoor Dal': 'pulses',
  Sugar: 'sweeteners',
  'Gur (Jaggery)': 'sweeteners',
  Milk: 'dairy',
  'Sunflower Oil': 'oils',
  'Mustard Oil': 'oils',
  'Groundnut Oil': 'oils',
  Tea: 'beverages',
  'Salt (Iodised)': 'other',
}

const META = {
  title: 'Commodity Price Trend – 25 Days',
  subtitle:
    '26 Aug 2026 – 19 Sep 2026 | ₹ per kg (milk and edible oil per litre) | Govt benchmark verified on both anchor dates',
  generatedAt: '20 Sep 2026',
  disclaimer:
    'Modelled series. Verified data points: the 26 Aug and 19 Sep 2026 Government of India retail anchors (see Source Snapshots). App and local-store prices on other days are estimated from the source index grid - see Read Me.',
  generatedNote: 'Generated 20 Sep 2026. Confidence and methodology: see the Read Me sheet.',
  methodologyNotes: [
    'BACKBONE (verified). The Dept. of Consumer Affairs Price Monitoring System publishes all-India average retail prices daily. Its 19 Sep 2026 retail prices for all 19 commodities and its 26 Aug 2026 onion / tomato / potato figures anchor the level of every series.',
    'SOURCE SPREAD (part observed, part estimated). Each source is modelled as a price index applied to the government benchmark - see the index grid. Observed points: Zepto onion listing (Rs 41/kg), BigBasket Amul Gold (Rs 70/L), JioMart onion pack page. Everything else is positioning-based judgement.',
    'DAILY PATH (interpolated). Between verified anchors the benchmark is shaped with a smooth curve (onion follows its reported rise-and-ease path), plus sub-1% deterministic variation. Local Stores tracks a kirana / mandi band around the benchmark.',
  ],
  confidence: {
    'Govt Avg Retail':
      'HIGH on 26 Aug and 19 Sep (verified anchors), MEDIUM on other days (interpolated).',
    'Swiggy Instamart / JioMart / Zepto / BigBasket':
      'MEDIUM where an observed listing exists, LOW-MEDIUM elsewhere (modelled).',
    'Local Stores':
      'LOW. Community reports are single-user, single-city and scattered across dates. Treat as an indicative band, not a measured series.',
  },
  knownDistortions: [
    'Quick-commerce apps run heavy flash promos (Instamart sold onions at Rs 1/kg in an Aug 2026 flash sale; JioMart has run Rs 21/kg onion promos). The index grid uses regular pricing, not promos.',
    'Local-store prices vary enormously by city: press reports put onions at Rs 65-70/kg with Delhi-NCR vendors in Sep 2026 while online sat at Rs 41-75/kg the same week. The Local Stores index is a mid-point of such reports.',
    'Sugar saw purchase caps at retailers in late Aug 2026; milk MRPs rose Rs 2/litre on 14 May 2026 and tabela (loose) rates rose again on 1 Sep 2026.',
  ],
  anchorDates: ['2026-08-26', '2026-09-19'],
}

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

function resolveSeedFile() {
  if (config.seedFile) return path.resolve(config.seedFile)
  const xlsx = path.join(DATA_DIR, 'data.xlsx')
  if (fs.existsSync(xlsx)) return xlsx
  return path.join(DATA_DIR, 'workbook-snapshot.md')
}

export async function seed({ log = console.log } = {}) {
  const file = resolveSeedFile()
  log(`[seed] reading ${file}`)
  const parsed = loadWorkbook(file)
  const data = normaliseWorkbook(parsed)
  if (!data.rows.length) throw new Error('No usable price rows in the workbook')
  log(`[seed] parsed ${data.rows.length} price rows, ${data.dates.length} dates, ${data.indexGrid.length} index rows`)

  /* ---- sources ---- */
  const order = { swiggy: 1, jiomart: 2, zepto: 3, bigbasket: 4, local: 5, govt: 6 }
  const sourceIds = new Map()
  for (const source of SOURCE_COLUMNS) {
    const doc = await Source.findOneAndUpdate(
      { key: source.key },
      {
        key: source.key,
        name: source.name,
        displayName: source.name,
        isGovt: Boolean(source.isGovt),
        sortOrder: order[source.key],
      },
      { upsert: true, new: true }
    )
    sourceIds.set(source.key, doc._id)
  }

  /* ---- commodities + index grid ---- */
  const commodityIds = new Map()
  const names = data.indexGrid.length
    ? data.indexGrid.map((g) => g.commodity)
    : [...new Set(data.rows.map((r) => r.commodity))]
  let position = 0
  for (const name of names) {
    const grid = data.indexGrid.find((g) => g.commodity === name)
    const anchor = data.anchors[name]
    const unit = anchor?.unit || data.rows.find((r) => r.commodity === name)?.unit || 'kg'
    const doc = await Commodity.findOneAndUpdate(
      { name },
      {
        name,
        slug: slugify(name),
        unit,
        category: CATEGORY_BY_COMMODITY[name] || 'other',
        sortOrder: position += 1,
        anchors: {
          start: anchor?.start ?? null,
          end: anchor?.end ?? null,
          startVerified: Boolean(anchor?.startVerified),
          endVerified: Boolean(anchor?.endVerified),
        },
      },
      { upsert: true, new: true }
    )
    commodityIds.set(name, doc._id)
    if (grid) {
      await IndexGrid.findOneAndUpdate(
        { commodity: name },
        {
          commodity: name,
          unit,
          multipliers: grid.multipliers,
          grounding: grid.grounding,
          govtAnchors: {
            start: anchor?.start ?? null,
            end: anchor?.end ?? null,
            startVerified: Boolean(anchor?.startVerified),
            endVerified: Boolean(anchor?.endVerified),
          },
        },
        { upsert: true, new: true }
      )
    }
  }

  /* ---- daily prices (idempotent upsert) ---- */
  const ops = []
  for (const row of data.rows) {
    const commodityId = commodityIds.get(row.commodity)
    if (!commodityId) continue
    for (const source of SOURCE_COLUMNS) {
      const price = row.prices[source.key]
      if (!Number.isFinite(price)) continue
      const isModelled = isVerifiedPoint({
        commodity: row.commodity,
        sourceKey: source.key,
        date: row.date,
        anchors: data.anchors,
      })
      ops.push({
        updateOne: {
          filter: { commodity: row.commodity, sourceKey: source.key, date: row.date },
          update: {
            $set: {
              date: row.date,
              commodity: row.commodity,
              commodityId,
              unit: row.unit,
              sourceId: sourceIds.get(source.key),
              sourceKey: source.key,
              price: round2(price),
              isModelled,
            },
          },
          upsert: true,
        },
      })
    }
  }
  for (let i = 0; i < ops.length; i += 2000) {
    await DailyPrice.bulkWrite(ops.slice(i, i + 2000), { ordered: false })
  }
  // Remove rows for dates or commodities that left the workbook.
  await DailyPrice.deleteMany({
    $or: [{ date: { $nin: data.dates } }, { commodity: { $nin: names } }],
  })

  const dailyCount = await DailyPrice.countDocuments()
  const windowStart = data.dates[0]
  const windowEnd = data.dates[data.dates.length - 1]
  const windowDays = data.dates.length

  await DashboardMeta.findOneAndUpdate(
    { key: 'main' },
    {
      key: 'main',
      windowStart,
      windowEnd,
      windowDays,
      generatedAt: META.generatedAt,
      generatedAtIso: new Date('2026-09-20T00:00:00Z'),
      anchorsVerified: true,
      anchorDates: META.anchorDates,
      commodityCount: names.length,
      sourceCount: SOURCE_COLUMNS.length,
      dailyPriceCount: dailyCount,
      title: META.title,
      subtitle: META.subtitle,
      disclaimer: META.disclaimer,
      generatedNote: META.generatedNote,
      methodologyNotes: META.methodologyNotes,
      confidence: META.confidence,
      knownDistortions: META.knownDistortions,
      sourceSnapshots: [],
      seededAt: new Date(),
    },
    { upsert: true, new: true }
  )

  log(
    `[seed] done: ${names.length} commodities, ${SOURCE_COLUMNS.length} sources, ${dailyCount} daily prices, window ${windowStart} to ${windowEnd}`
  )
  return { dailyCount, windowStart, windowEnd, commodities: names.length }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirectRun) {
  const connection = await connect()
  if (connection.memory) console.log('[seed] using in-memory MongoDB (no MONGODB_URI set)')
  try {
    await seed()
  } finally {
    await disconnect()
  }
}
