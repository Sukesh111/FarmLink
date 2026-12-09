import { Router } from 'express'
import {
  getSummary,
  getAverages,
  getBasketTotals,
  getOnionMove,
  getOnionGap,
} from '../services/dashboardService.js'

export const dashboardRouter = Router()

dashboardRouter.get('/summary', async (req, res, next) => {
  try {
    res.json(await getSummary())
  } catch (error) {
    next(error)
  }
})

dashboardRouter.get('/averages', async (req, res, next) => {
  try {
    const data = await getAverages()
    res.json({
      windowStart: data.windowStart,
      windowEnd: data.windowEnd,
      sources: data.sources,
      commodities: data.commodities,
      // Kept for callers that use the spreadsheet-style shape.
      rows: data.commodities.map((c) => ({
        commodity: c.commodity,
        unit: c.unit,
        ...Object.fromEntries(Object.entries(c.averages).map(([k, v]) => [k, v])),
        cheapestSource: c.cheapestSourceLabel,
      })),
    })
  } catch (error) {
    next(error)
  }
})

dashboardRouter.get('/basket-totals', async (req, res, next) => {
  try {
    res.json(await getBasketTotals())
  } catch (error) {
    next(error)
  }
})

dashboardRouter.get('/onion-move', async (req, res, next) => {
  try {
    res.json(await getOnionMove())
  } catch (error) {
    next(error)
  }
})

dashboardRouter.get('/onion-gap', async (req, res, next) => {
  try {
    res.json(await getOnionGap(req.query.date))
  } catch (error) {
    next(error)
  }
})
