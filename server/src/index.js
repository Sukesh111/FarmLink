import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { connect, isConnected } from './db.js'
import { dashboardRouter } from './routes/dashboard.js'
import { pricesRouter } from './routes/prices.js'
import { metaRouter } from './routes/meta.js'
import { chatRouter } from './routes/chat.js'
import { translateRouter } from './routes/translate.js'
import { authRouter } from './routes/auth.js'
import { cropsRouter } from './routes/crops.js'
import { cartRouter } from './routes/cart.js'
import { ordersRouter } from './routes/orders.js'
import { seed } from './seed.js'
import { seedDemoUsers } from './seedDemoUsers.js'

const app = express()

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true)
      if (config.corsOrigins.includes(origin) || config.corsOrigins.includes('*')) {
        return callback(null, true)
      }
      return callback(null, false)
    },
    credentials: false,
  })
)
app.use(express.json({ limit: '64kb' }))

app.get('/api/health', (req, res) => {
  res.json({
    ok: isConnected(),
    service: 'farmlink-server',
    chatConfigured: Boolean(config.nim.apiKey),
    model: config.nim.model,
    time: new Date().toISOString(),
  })
})

app.use('/api/dashboard', dashboardRouter)
app.use('/api/prices', pricesRouter)
app.use('/api', metaRouter)
app.use('/api', chatRouter)
app.use('/api', translateRouter)
app.use('/api', authRouter)
app.use('/api', cropsRouter)
app.use('/api', cartRouter)
app.use('/api', ordersRouter)

app.use((req, res) => {
  res.status(404).json({ error: `No route for ${req.method} ${req.originalUrl}` })
})

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  console.error('[api:error]', error.message)
  res.status(error.status || 500).json({ error: error.message || 'Internal Server Error' })
})

async function start() {
  const connection = await connect()
  if (connection.memory) {
    console.log('[db] no MONGODB_URI set, using in-memory MongoDB (development only)')
    await seed()
  }
  await seedDemoUsers()
  app.listen(config.port, '127.0.0.1', () => {
    console.log(`[api] FarmLink API on http://127.0.0.1:${config.port}`)
    console.log(`[api] chatbot model: ${config.nim.model} (key ${config.nim.apiKey ? 'set' : 'MISSING'})`)
  })
}

start().catch((error) => {
  console.error('[api] failed to start:', error)
  process.exit(1)
})
