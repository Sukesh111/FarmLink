import { Router } from 'express'
import { Commodity } from '../models/Commodity.js'
import { Source } from '../models/Source.js'
import { DailyPrice } from '../models/DailyPrice.js'
import { IndexGrid } from '../models/IndexGrid.js'
import { getMeta, getWindow } from '../services/dashboardService.js'

export const metaRouter = Router()

metaRouter.get('/meta', async (req, res, next) => {
  try {
    const meta = await getMeta()
    const [commodities, sources, dailyPriceCount, dates] = await Promise.all([
      Commodity.countDocuments(),
      Source.countDocuments(),
      DailyPrice.countDocuments(),
      DailyPrice.distinct('date'),
    ])
    res.json({
      ...(meta || {}),
      counts: {
        commodities,
        sources,
        dailyPrices: dailyPriceCount,
        dates: dates.length,
      },
      sourceCount: sources,
      commodityCount: commodities,
      dailyPriceCount,
    })
  } catch (error) {
    next(error)
  }
})

metaRouter.get('/commodities', async (req, res, next) => {
  try {
    const commodities = await Commodity.find().sort({ sortOrder: 1 }).lean()
    const grid = await IndexGrid.find().lean()
    const gridMap = new Map(grid.map((g) => [g.commodity, g]))
    res.json({
      commodities: commodities.map((c) => ({
        id: c._id,
        name: c.name,
        slug: c.slug,
        unit: c.unit,
        category: c.category,
        anchors: c.anchors,
        indexMultipliers: gridMap.get(c.name)?.multipliers || null,
      })),
    })
  } catch (error) {
    next(error)
  }
})

metaRouter.get('/sources', async (req, res, next) => {
  try {
    const sources = await Source.find().sort({ sortOrder: 1 }).lean()
    res.json({
      sources: sources.map((s) => ({
        id: s._id,
        key: s.key,
        name: s.name,
        displayName: s.displayName,
        isGovt: s.isGovt,
      })),
    })
  } catch (error) {
    next(error)
  }
})

metaRouter.get('/meta/window', async (req, res, next) => {
  try {
    const { start, end } = await getWindow()
    res.json({ windowStart: start, windowEnd: end })
  } catch (error) {
    next(error)
  }
})
