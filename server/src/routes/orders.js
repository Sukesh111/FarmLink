import { Router } from 'express'
import { Order } from '../models/Order.js'
import { requireAuth, requireRole } from '../middleware/auth.js'

export const ordersRouter = Router()

function serialize(order) {
  return {
    orderId: order.orderNumber,
    items: order.items,
    total: order.total,
    customer: order.delivery,
    orderDate: order.createdAt,
    status: order.status,
  }
}

ordersRouter.get('/orders', requireAuth, requireRole('consumer'), async (req, res, next) => {
  try {
    const orders = await Order.find({ customer: req.user.sub }).sort({ createdAt: 1 }).lean()
    res.json({ orders: orders.map(serialize) })
  } catch (error) {
    next(error)
  }
})

ordersRouter.post('/orders', requireAuth, requireRole('consumer'), async (req, res, next) => {
  try {
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : []
    const items = rawItems
      .map((item) => ({
        productId: Number(item?.id ?? item?.productId),
        name: String(item?.name || '').slice(0, 120),
        price: Number(item?.price),
        unit: String(item?.unit || 'kg').slice(0, 20),
        quantity: Number(item?.quantity),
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

    if (!items.length) return res.status(400).json({ error: 'Your cart is empty.' })

    const delivery = {
      name: String(req.body?.customer?.name || '').trim(),
      phone: String(req.body?.customer?.phone || '').trim(),
      address: String(req.body?.customer?.address || '').trim(),
    }
    if (!delivery.name || !delivery.phone || !delivery.address) {
      return res.status(400).json({ error: 'Please fill the delivery details.' })
    }

    // The total is computed on the server, not trusted from the browser.
    const total = Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100

    const order = await Order.create({
      customer: req.user.sub,
      orderNumber: `FL${Date.now()}`,
      items,
      total,
      delivery,
    })

    return res.status(201).json({ order: serialize(order) })
  } catch (error) {
    return next(error)
  }
})
