const express = require('express')
const router = express.Router()
const jwt = require('jsonwebtoken')
const { subscribeRealtimeEvents } = require('../services/events')

/**
 * GET /api/events — Server-Sent Events stream for real-time dashboard/task updates.
 * Accepts JWT via Authorization Bearer header OR ?token= query param (for EventSource).
 */
router.get('/', (req, res) => {
  const authHeader = req.headers['authorization']
  const headerToken = authHeader && authHeader.split(' ')[1]
  const token = headerToken || req.query.token

  if (!token) {
    return res.status(401).json({ success: false, error: 'Access token required' })
  }

  try {
    jwt.verify(token, process.env.JWT_SECRET)
  } catch {
    return res.status(403).json({ success: false, error: 'Invalid or expired token' })
  }

  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  res.flushHeaders?.()

  // Initial connected event
  res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: new Date().toISOString() })}\n\n`)

  const unsubscribe = subscribeRealtimeEvents((event) => {
    res.write(`data: ${JSON.stringify(event)}\n\n`)
  })

  // Keep-alive ping every 25s
  const pingInterval = setInterval(() => {
    res.write(': ping\n\n')
  }, 25000)

  req.on('close', () => {
    clearInterval(pingInterval)
    unsubscribe()
  })
})

module.exports = router

