import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import routes from './routes'
import { errorHandler, notFound } from './middleware/errors'

const app = express()
const PORT = process.env.PORT || 3000

// ─── Security ────────────────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin: [
    process.env.FRONTEND_URL || 'http://localhost:5173',
    process.env.APP_URL || 'http://localhost:5173'
  ],
  credentials: true
}))
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 200, standardHeaders: true }))

// ─── Stripe webhook needs raw body ───────────────────────────
app.use('/api/webhooks/stripe', express.raw({ type: 'application/json' }))

// ─── General middleware ───────────────────────────────────────
app.use(express.json({ limit: '10mb' }))
app.use(compression())
if (process.env.NODE_ENV !== 'production') app.use(morgan('dev'))

// ─── Routes ──────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ ok: true, ts: new Date() }))
app.use('/api', routes)

// ─── Error handling ──────────────────────────────────────────
app.use(notFound)
app.use(errorHandler)

app.listen(PORT, () => {
  console.log(`🚀 NailBook API running on port ${PORT}`)
  console.log(`📦 Supabase: ${process.env.SUPABASE_URL}`)
})

export default app
