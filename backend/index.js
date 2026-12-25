if (process.env.NODE_ENV !== 'production') {
  require('dotenv').config()
}
const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const { rateLimit } = require('express-rate-limit')

const { authenticateToken, checkRole } = require('./middleware/auth')
const { validateTwilioSignature } = require('./middleware/twilioAuth')
const logger = require('./services/logger')

const ingestRoutes = require('./routes/ingest')
const ingestPhotoRoutes = require('./routes/ingestPhoto')
const needsRoutes = require('./routes/needs')
const authRoutes = require('./routes/auth')
const matchesRouter = require('./routes/matches')
const ingestWhatsappRoutes = require('./routes/ingestWhatsapp')
const dispatchRouter = require('./routes/dispatch')
const volunteerRouter = require('./routes/volunteers')
const volunteerRespondRoute = require('./routes/volunteerRespond')
const eventsRouter = require('./routes/events')

const app = express()

// Security headers
app.use(helmet())

// CORS restricted via ALLOWED_ORIGINS (comma-separated) in production
const allowedOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
  : []

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true)
      if (allowedOrigins.length === 0 && process.env.NODE_ENV !== 'production') {
        return callback(null, true)
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true)
      }
      return callback(new Error('Not allowed by CORS'))
    }
  })
)

app.use(express.json({ limit: '1mb' }))

// Rate limiters
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many authentication attempts. Please try again later.' }
})

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: 'Too many requests. Please slow down.' }
})

app.use('/api/auth', authLimiter, authRoutes)
app.use('/api/events', eventsRouter)
app.use('/api/ingest/whatsapp', express.urlencoded({ extended: false }), validateTwilioSignature, ingestWhatsappRoutes)
app.use('/api/volunteer/respond', express.urlencoded({ extended: false }), validateTwilioSignature, volunteerRespondRoute)
app.use('/api/ingest/photo', apiLimiter, authenticateToken, checkRole(['field_worker', 'ngo_admin']), ingestPhotoRoutes)
app.use('/api/ingest', apiLimiter, authenticateToken, checkRole(['field_worker', 'ngo_admin']), ingestRoutes)
app.use('/api/needs/:id/matches', apiLimiter, authenticateToken, checkRole(['ngo_admin']), matchesRouter)
app.use('/api/needs/:id', apiLimiter, authenticateToken, dispatchRouter)
app.use('/api/needs', apiLimiter, authenticateToken, checkRole(['ngo_admin', 'field_worker']), needsRoutes)
app.use('/api/volunteers', apiLimiter, volunteerRouter)

app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date() })
})

// Global Error Handler
app.use((err, req, res, next) => {
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ success: false, error: 'CORS policy violation' })
  }
  logger.error({ err: err.message }, 'Unhandled Error')
  res.status(500).json({ success: false, error: 'Internal Server Error' })
})

const PORT = process.env.PORT || 8080
if (require.main === module) {
  app.listen(PORT, () => {
    logger.info({ port: PORT }, `Server running on port ${PORT}`)
  })
}

module.exports = app
