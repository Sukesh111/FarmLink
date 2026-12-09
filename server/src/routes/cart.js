import { Router } from 'express'
import { Cart } from '../models/Cart.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

export const cartRouter = Router()

function cleanItems(items) {
  if (!Array.isArray(items)) return []
  return items
    .slice(0, 100)
    .map((item) => ({
      productId: Number(item?.productId ?? item?.id),
      name: String(item?.name || '').slice(0, 120),
      price: Number(item?.price),
      unit: String(item?.unit || 'kg').slice(0, 20),
      quantity: Number(item?.quantity),
      image: String(item?.image || '').slice(0, 300),
    }))
    .filter(
      (item) =>
        Number.isFinite(item.productId) &&
        item.name &&
        Number.isFinite(item.price) &&
        item.price >= 0 &&
        Number.isFinite(item.quantity) &&
        item.quantity > 0
    )
}

cartRouter.get('/cart', requireAuth, requireRole('consumer'), async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ user: req.user.sub }).lean()
    res.json({ items: cart?.items || [] })
  } catch (error) {
    next(error)
  }
})

cartRouter.put('/cart', requireAuth, requireRole('consumer'), async (req, res, next) => {
  try {
    const items = cleanItems(req.body?.items)
    const cart = await Cart.findOneAndUpdate(
      { user: req.user.sub },
      { items },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).lean()
    res.json({ items: cart?.items || [] })
  } catch (error) {
    next(error)
  }
})
