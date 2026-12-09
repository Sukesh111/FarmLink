import fs from 'node:fs'
import path from 'node:path'
import * as XLSX from 'xlsx'

export const SOURCE_COLUMNS = [
  { key: 'govt', header: 'Govt Avg Retail', name: 'Govt Avg Retail', isGovt: true },
  { key: 'swiggy', header: 'Swiggy Instamart', name: 'Swiggy Instamart' },
  { key: 'jiomart', header: 'JioMart', name: 'JioMart' },
  { key: 'zepto', header: 'Zepto', name: 'Zepto' },
  { key: 'bigbasket', header: 'BigBasket', name: 'BigBasket' },
  { key: 'local', header: 'Local Stores', name: 'Local Stores' },
]

export const INDEX_KEYS = ['swiggy', 'jiomart', 'zepto', 'bigbasket', 'local']

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

export function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toIsoDate(value) {
  if (value == null || value === '') return null
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10)
  }
  if (typeof value === 'number') {
    // Excel serial date
    const ms = Math.round((value - 25569) * 86400 * 1000)
    return new Date(ms).toISOString().slice(0, 10)
  }
  const text = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const parsed = new Date(text)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10)
}

function toNumber(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const text = String(value ?? '').replace(/[₹,\s]/g, '')
  if (text === '' || text === '-') return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

function isVerifiedAnchorText(text) {
  const t = String(text || '').toLowerCase()
  return t.includes('both ends verified') || t.includes('verified doca anchor')
}

/* ------------------------------------------------------------------ */
/* Markdown snapshot parser (fallback when data.xlsx is not present)   */
/* ------------------------------------------------------------------ */

function splitMarkdownSections(md) {
  const sections = {}
  let current = null
  for (const line of md.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+?)\s*$/)
    if (heading) {
      current = heading[1].trim()
      sections[current] = []
      continue
    }
    if (current) sections[current].push(line)
  }
  return sections
}

function parsePipeRow(line) {
  const cells = []
  let cell = ''
  let escaped = false
  const body = line.trim().replace(/^\|/, '').replace(/\|$/, '')
  for (const ch of body) {
    if (escaped) {
      cell += ch
      escaped = false
    } else if (ch === '\\') {
      escaped = true
    } else if (ch === '|') {
      cells.push(cell.trim())
      cell = ''
    } else {
      cell += ch
    }
  }
  cells.push(cell.trim())
  return cells
}

function parseMarkdownTables(lines) {
  const tables = []
  let table = null
  for (const line of lines) {
    if (/^\s*\|/.test(line)) {
      const cells = parsePipeRow(line)
      const isSeparator = cells.every((c) => /^:?-{2,}:?$/.test(c))
      if (!table) {
        table = { rows: [] }
        tables.push(table)
      }
      if (!isSeparator) table.rows.push(cells)
    } else if (table) {
      table = null
    }
  }
  return tables.filter((t) => t.rows.length > 0)
}

export function parseMarkdownWorkbook(md) {
  const sections = splitMarkdownSections(md)

  /* ---- Daily Prices ---- */
  const priceTables = parseMarkdownTables(sections['Daily Prices'] || [])
  if (!priceTables.length) throw new Error('Daily Prices table not found in snapshot')
  const priceTable = priceTables[0]
  const header = priceTable.rows[0]
  const col = (name) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase())
  const idx = {
    date: col('Date'),
    commodity: col('Commodity'),
    unit: col('Unit'),
    ...Object.fromEntries(SOURCE_COLUMNS.map((s) => [s.key, col(s.header)])),
  }
  if (idx.date < 0 || idx.commodity < 0) {
    throw new Error('Daily Prices snapshot has an unexpected header row')
  }

  const rows = []
  for (const cells of priceTable.rows.slice(1)) {
    const date = toIsoDate(cells[idx.date])
    const commodity = cells[idx.commodity]
    if (!date || !commodity) continue
    const prices = {}
    for (const source of SOURCE_COLUMNS) {
      prices[source.key] = toNumber(cells[idx[source.key]])
    }
    rows.push({
      date,
      commodity,
      unit: cells[idx.unit] || 'kg',
      prices,
      cheapestSourceLabel: cells[idx.spread > -1 ? idx.spread - 2 : -1] || '',
    })
  }

  /* ---- Assumptions: index grid + anchors ---- */
  const assumptionTables = parseMarkdownTables(sections['Assumptions'] || [])
  const indexGrid = []
  const anchors = {}
  for (const table of assumptionTables) {
    for (let r = 0; r < table.rows.length; r += 1) {
      const head = table.rows[r].map((h) => h.toLowerCase())
      if (head.includes('grounding (observed vs estimated)')) {
        const map = {
          name: 1,
          swiggy: head.indexOf('swiggy instamart'),
          jiomart: head.indexOf('jiomart'),
          zepto: head.indexOf('zepto'),
          bigbasket: head.indexOf('bigbasket'),
          local: head.indexOf('local stores'),
          grounding: head.indexOf('grounding (observed vs estimated)'),
        }
        for (let k = r + 1; k < table.rows.length; k += 1) {
          const cells = table.rows[k]
          const name = (cells[map.name] || '').trim()
          const swiggy = toNumber(cells[map.swiggy])
          if (!name || swiggy == null) break
          indexGrid.push({
            commodity: name,
            multipliers: {
              swiggy,
              jiomart: toNumber(cells[map.jiomart]),
              zepto: toNumber(cells[map.zepto]),
              bigbasket: toNumber(cells[map.bigbasket]),
              local: toNumber(cells[map.local]),
            },
            grounding: cells[map.grounding] || '',
          })
        }
      }
      if (head.some((h) => h.startsWith('26 aug 2026'))) {
        const map = {
          name: 1,
          unit: head.indexOf('unit'),
          start: head.findIndex((h) => h.startsWith('26 aug 2026')),
          end: head.findIndex((h) => h.includes('19 sep 2026')),
          basis: head.indexOf('basis'),
        }
        for (let k = r + 1; k < table.rows.length; k += 1) {
          const cells = table.rows[k]
          const name = (cells[map.name] || '').trim()
          const start = toNumber(cells[map.start])
          const end = toNumber(cells[map.end])
          if (!name || start == null || end == null) break
          anchors[name] = {
            unit: (cells[map.unit] || 'kg').trim(),
            start,
            end,
            startVerified: isVerifiedAnchorText(cells[map.basis]),
            endVerified: true,
          }
        }
      }
    }
  }

  return { rows, indexGrid, anchors, origin: 'workbook-snapshot' }
}

/* ------------------------------------------------------------------ */
/* .xlsx parser                                                        */
/* ------------------------------------------------------------------ */

function sheetToMatrix(workbook, sheetName) {
  const sheet = workbook.Sheets[sheetName]
  if (!sheet) return null
  return XLSX.utils.sheet_to_json(sheet, { header: 1, raw: true, blankrows: false, defval: '' })
}

function findHeaderRow(matrix, mustHave) {
  for (let i = 0; i < Math.min(matrix.length, 40); i += 1) {
    const row = matrix[i].map((c) => String(c).trim().toLowerCase())
    if (mustHave.every((h) => row.includes(h.toLowerCase()))) return i
  }
  return -1
}

export function parseXlsxWorkbook(filePath) {
  const workbook = XLSX.readFile(filePath, { cellDates: true, cellFormula: false })
  const sheetNames = workbook.SheetNames
  const dailyName = sheetNames.find((n) => /daily prices/i.test(n))
  if (!dailyName) throw new Error(`No "Daily Prices" sheet in ${filePath}`)

  const matrix = sheetToMatrix(workbook, dailyName)
  const headerRow = findHeaderRow(matrix, ['Commodity'])
  if (headerRow < 0) throw new Error('Daily Prices header row not found')

  const header = matrix[headerRow].map((c) => String(c).trim())
  const col = (name) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase())
  const idx = {
    date: col('Date'),
    commodity: col('Commodity'),
    unit: col('Unit'),
    ...Object.fromEntries(SOURCE_COLUMNS.map((s) => [s.key, col(s.header)])),
  }

  const rows = []
  for (const cells of matrix.slice(headerRow + 1)) {
    const date = toIsoDate(cells[idx.date])
    const commodity = String(cells[idx.commodity] || '').trim()
    if (!date || !commodity) continue
    const prices = {}
    for (const source of SOURCE_COLUMNS) prices[source.key] = toNumber(cells[idx[source.key]])
    rows.push({ date, commodity, unit: String(cells[idx.unit] || 'kg').trim(), prices })
  }

  /* ---- Assumptions sheet: index grid + anchors ---- */
  const assumptionsName = sheetNames.find((n) => /assumption|index/i.test(n)) || sheetNames[1]
  const gridMatrix = assumptionsName ? sheetToMatrix(workbook, assumptionsName) || [] : []
  const indexGrid = []
  const anchors = {}
  for (let i = 0; i < gridMatrix.length; i += 1) {
    const row = gridMatrix[i].map((c) => String(c).trim())
    const lower = row.map((c) => c.toLowerCase())
    const isGridHeader = lower.includes('swiggy instamart') && lower.includes('jiomart')
    const isAnchorHeader = lower.some((c) => c.startsWith('26 aug 2026'))
    if (isGridHeader) {
      const jiomart = lower.indexOf('jiomart')
      const zepto = lower.indexOf('zepto')
      const bb = lower.indexOf('bigbasket')
      const local = lower.indexOf('local stores')
      let j = i + 1
      while (j < gridMatrix.length) {
        const cells = gridMatrix[j]
        const name = String(cells[1] ?? cells[0] ?? '').trim()
        if (!name || String(cells[0]).trim() === '') break
        indexGrid.push({
          commodity: name,
          multipliers: {
            swiggy: toNumber(cells[jiomart - 1]),
            jiomart: toNumber(cells[jiomart]),
            zepto: toNumber(cells[zepto]),
            bigbasket: toNumber(cells[bb]),
            local: toNumber(cells[local]),
          },
          grounding: String(cells[local + 1] ?? '').trim(),
        })
        j += 1
      }
      i = j
    }
    if (isAnchorHeader) {
      const startCol = lower.findIndex((c) => c.startsWith('26 aug 2026'))
      const endCol = lower.findIndex((c) => c.includes('19 sep 2026'))
      let j = i + 1
      while (j < gridMatrix.length) {
        const cells = gridMatrix[j]
        const name = String(cells[1] ?? '').trim()
        const start = toNumber(cells[startCol])
        const end = toNumber(cells[endCol])
        if (!name || start == null || end == null) break
        anchors[name] = {
          unit: String(cells[startCol - 1] || 'kg').trim(),
          start,
          end,
          startVerified: isVerifiedAnchorText(cells[endCol + 2]),
          endVerified: true,
        }
        j += 1
      }
    }
  }

  return { rows, indexGrid, anchors, origin: path.basename(filePath) }
}

/* ------------------------------------------------------------------ */
/* normalisation: fill gaps from IndexGrid (formulas without values)   */
/* ------------------------------------------------------------------ */

function interpolateGovt(rows, anchors) {
  const byCommodity = new Map()
  for (const row of rows) {
    if (row.prices.govt == null) continue
    if (!byCommodity.has(row.commodity)) byCommodity.set(row.commodity, [])
    byCommodity.get(row.commodity).push(row)
  }
  for (const [commodity, list] of byCommodity) {
    list.sort((a, b) => a.date.localeCompare(b.date))
    const anchor = anchors[commodity]
    for (const row of list) {
      if (row.prices.govt != null) continue
      if (!anchor) continue
      const dateNum = new Date(`${row.date}T00:00:00Z`).getTime()
      const first = new Date(`${list[0].date}T00:00:00Z`).getTime()
      const last = new Date(`${list[list.length - 1].date}T00:00:00Z`).getTime()
      const t = last === first ? 1 : (dateNum - first) / (last - first)
      row.prices.govt = round2(anchor.start + (anchor.end - anchor.start) * t)
    }
  }
}

export function normaliseWorkbook(parsed) {
  const { rows, indexGrid, anchors } = parsed
  const gridByCommodity = new Map(indexGrid.map((g) => [g.commodity, g]))
  const marketRows = rows.map((row) => ({ ...row, prices: { ...row.prices } }))

  // Derive Govt prices that were formulas without cached values.
  interpolateGovt(marketRows, anchors)

  const dates = [...new Set(marketRows.map((r) => r.date))].sort()
  const firstDate = dates[0]
  const lastDate = dates[dates.length - 1]

  for (const row of marketRows) {
    const grid = gridByCommodity.get(row.commodity)
    if (!grid) continue
    for (const key of INDEX_KEYS) {
      if (row.prices[key] == null && row.prices.govt != null) {
        row.prices[key] = round2(row.prices.govt * grid.multipliers[key])
      }
    }
    // Keep 2 decimals for every money value, like the spreadsheet.
    for (const source of SOURCE_COLUMNS) {
      if (row.prices[source.key] != null) row.prices[source.key] = round2(row.prices[source.key])
    }
  }

  const filtered = marketRows.filter((row) =>
    SOURCE_COLUMNS.every((s) => Number.isFinite(row.prices[s.key]))
  )

  return {
    rows: filtered,
    indexGrid,
    anchors,
    dates: [...new Set(filtered.map((r) => r.date))].sort(),
    origin: parsed.origin,
  }
}

/**
 * isModelled is false only for verified Government benchmark points:
 *  - 19 Sep 2026 for all commodities (DoCA, verified)
 *  - 26 Aug 2026 for onion / tomato / potato (DoCA, verified)
 * Every app and local-store price is modelled, and every other day of the
 * Government series is interpolated. This keeps the workbook distinction.
 */
export function isVerifiedPoint({ commodity, sourceKey, date, anchors }) {
  if (sourceKey !== 'govt') return true // app/local prices are always modelled
  const anchor = anchors[commodity]
  if (!anchor) return true
  if (date === '2026-09-19') return false
  if (date === '2026-08-26' && ['Onion', 'Tomato', 'Potato'].includes(commodity)) {
    return anchor.startVerified === false
  }
  return true
}

export function loadWorkbook(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  if (ext === '.xlsx' || ext === '.xls') return parseXlsxWorkbook(filePath)
  const md = fs.readFileSync(filePath, 'utf8')
  return parseMarkdownWorkbook(md)
}
