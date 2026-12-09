import { Router } from 'express'
import { getDailySeries, getLatest } from '../services/dashboardService.js'

export const pricesRouter = Router()

pricesRouter.get('/daily', async (req, res, next) => {
  try {
    const { commodity, from, to, source } = req.query
    res.json(await getDailySeries({ commodity, from, to, source }))
  } catch (error) {
    next(error)
  }
})

pricesRouter.get('/latest', async (req, res, next) => {
  try {
    res.json(await getLatest({ date: req.query.date }))
  } catch (error) {
    next(error)
  }
})
