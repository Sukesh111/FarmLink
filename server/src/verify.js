/**
 * Reproduces the Excel Dashboard values from MongoDB and prints a PASS/FAIL table.
 * Run: npm run verify  (server must be able to connect to the same MongoDB)
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { connect, disconnect } from './db.js'
import {
  getSummary,
  getAverages,
  getBasketTotals,
} from './services/dashboardService.js'
import { seed } from './seed.js'
import { DailyPrice } from './models/DailyPrice.js'
import { loadWorkbook, normaliseWorkbook, SOURCE_COLUMNS } from './lib/parseWorkbook.js'

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')

const EXPECTED = {
  onionChange: '+42.2%',
  onionFinal: 53.86,
  cheapestSource: 'JioMart',
  onionGap: 28.0,
  cheapestBasket: 1796.54,
  averages: {
    Onion: { swiggy: 49.59, jiomart: 36.46, zepto: 37.92, bigbasket: 54.45, local: 61.74, govt: 48.62, cheapest: 'JioMart' },
    Tomato: { swiggy: 41.03, jiomart: 43.35, zepto: 38.32, bigbasket: 44.9, local: 48.77, govt: 38.71, cheapest: 'Zepto' },
    Milk: { swiggy: 65.8, jiomart: 60.92, zepto: 65.19, bigbasket: 68.85, local: 71.89, govt: 60.92, cheapest: 'JioMart' },
    'Salt (Iodised)': { swiggy: 28, jiomart: 24.63, zepto: 28.67, bigbasket: 27.32, local: 29.11, govt: 22.39, cheapest: 'JioMart' },
  },
  basket: { swiggy: 1969.7, jiomart: 1796.54, zepto: 1992.11, bigbasket: 1911.98, local: 1886.2, govt: 1843.65 },
}

const results = []
const near = (a, b, tolerance = 0.011) => Math.abs(Number(a) - Number(b)) <= tolerance
function check(name, expected, actual, pass) {
  results.push({ name, expected, actual, result: pass ? 'PASS' : 'FAIL' })
}

const connection = await connect()
if (connection.memory) await seed({ log: () => {} })

const summary = await getSummary()
const averages = await getAverages()
const basket = await getBasketTotals()

check('Onion 25-day move', EXPECTED.onionChange, summary.onionMove.changeDisplay, summary.onionMove.changeDisplay === EXPECTED.onionChange)
check('Onion final price', EXPECTED.onionFinal, summary.onionMove.endPrice, near(summary.onionMove.endPrice, EXPECTED.onionFinal))
check('Cheapest source overall', EXPECTED.cheapestSource, summary.cheapestSource.displayName, summary.cheapestSource.displayName === EXPECTED.cheapestSource)
check('Onion gap 19 Sep', EXPECTED.onionGap, summary.onionGap.gap, near(summary.onionGap.gap, EXPECTED.onionGap))
check('Cheapest basket (25-day avg)', EXPECTED.cheapestBasket, summary.cheapestBasket.total, near(summary.cheapestBasket.total, EXPECTED.cheapestBasket))

for (const [commodity, expected] of Object.entries(EXPECTED.averages)) {
  const row = averages.commodities.find((c) => c.commodity === commodity)
  for (const key of ['swiggy', 'jiomart', 'zepto', 'bigbasket', 'local', 'govt']) {
    check(`${commodity} avg ${key}`, expected[key], row?.averages?.[key] ?? null, row && near(row.averages[key], expected[key]))
  }
  check(`${commodity} cheapest`, expected.cheapest, row?.cheapestSourceLabel, row?.cheapestSourceLabel === expected.cheapest)
}

for (const [key, expected] of Object.entries(EXPECTED.basket)) {
  const row = basket.basket.find((b) => b.sourceKey === key)
  check(`Basket total ${key}`, expected, row?.total ?? null, row && near(row.total, expected))
}

/* ---- anchor rows must match the workbook exactly ---- */
const seedFile = fs.existsSync(path.join(DATA_DIR, 'data.xlsx'))
  ? path.join(DATA_DIR, 'data.xlsx')
  : path.join(DATA_DIR, 'workbook-snapshot.md')
const workbook = normaliseWorkbook(loadWorkbook(seedFile))
let compared = 0
let mismatched = 0
for (const date of ['2026-08-26', '2026-09-19']) {
  for (const row of workbook.rows.filter((r) => r.date === date)) {
    for (const source of SOURCE_COLUMNS) {
      const stored = await DailyPrice.findOne({
        date,
        commodity: row.commodity,
        sourceKey: source.key,
      }).lean()
      compared += 1
      if (!stored || Math.abs(stored.price - row.prices[source.key]) > 0.0001) mismatched += 1
    }
  }
}
check('Anchor rows match workbook exactly', `${compared} values`, `${compared - mismatched} match`, compared > 0 && mismatched === 0)

console.table(results)
const failed = results.filter((r) => r.result === 'FAIL')
console.log(failed.length ? `\n${failed.length} check(s) FAILED` : `\nAll ${results.length} checks PASSED`)

await disconnect()
process.exit(failed.length ? 1 : 0)
