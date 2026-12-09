import { Router } from 'express'
import { Crop } from '../models/Crop.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

export const cropsRouter = Router()

const UNITS = ['kg', 'quintal', 'tonne']

function serialize(crop) {
  return {
    id: String(crop._id),
    name: crop.name,
    quantity: crop.quantity,
    unit: crop.unit,
    price: crop.price,
    location: crop.location,
    status: crop.status,
    createdAt: crop.createdAt,
  }
}

function readBody(body = {}) {
  const name = String(body.name || '').trim()
  const location = String(body.location || '').trim()
  const quantity = Number(body.quantity)
  const price = Number(body.price)
  const unit = UNITS.includes(body.unit) ? body.unit : 'kg'

  if (!name) return { error: 'Please enter the crop name.' }
  if (!location) return { error: 'Please enter the location.' }
  if (!Number.isFinite(quantity) || quantity <= 0) return { error: 'Quantity must be more than zero.' }
  if (!Number.isFinite(price) || price <= 0) return { error: 'Price must be more than zero.' }

  return { name, location, quantity, price, unit }
}

// A farmer sees only their own crops.
cropsRouter.get('/crops', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const crops = await Crop.find({ owner: req.user.sub }).sort({ createdAt: 1 }).lean()
    res.json({ crops: crops.map(serialize) })
  } catch (error) {
    next(error)
  }
})

cropsRouter.post('/crops', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const data = readBody(req.body)
    if (data.error) return res.status(400).json({ error: data.error })

    const crop = await Crop.create({ ...data, owner: req.user.sub, status: 'Available' })
    return res.status(201).json({ crop: serialize(crop) })
  } catch (error) {
    return next(error)
  }
})

cropsRouter.put('/crops/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const data = readBody(req.body)
    if (data.error) return res.status(400).json({ error: data.error })

    const status = ['Available', 'Pending', 'Sold'].includes(req.body?.status)
      ? req.body.status
      : undefined

    const crop = await Crop.findOneAndUpdate(
      { _id: req.params.id, owner: req.user.sub },
      { ...data, ...(status ? { status } : {}) },
      { new: true }
    )
    if (!crop) return res.status(404).json({ error: 'Crop not found.' })

    return res.json({ crop: serialize(crop) })
  } catch (error) {
    return next(error)
  }
})

cropsRouter.delete('/crops/:id', requireAuth, requireRole('farmer'), async (req, res, next) => {
  try {
    const crop = await Crop.findOneAndDelete({ _id: req.params.id, owner: req.user.sub })
    if (!crop) return res.status(404).json({ error: 'Crop not found.' })
    return res.json({ ok: true })
  } catch (error) {
    return next(error)
  }
})
