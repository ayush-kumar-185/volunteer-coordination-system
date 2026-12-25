const express = require('express')
const router = express.Router()
const pool = require('../db')
const { geocodeLocation } = require('../services/geocoding')
const bcrypt = require('bcryptjs')
const { authenticateToken, checkRole } = require('../middleware/auth')
const { validateBody } = require('../middleware/validate')
const { volunteerRegisterSchema, availabilitySchema } = require('../schemas')

// POST /api/volunteers — public volunteer signup
router.post('/', validateBody(volunteerRegisterSchema), async (req, res) => {
  const { name, email, password, phone, skills, available_hours, latitude, longitude, location_text } = req.body

  const client = await pool.connect()
  try {
    const existing = await client.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: 'Email already registered' })
    }

    let finalLat = latitude ?? null
    let finalLng = longitude ?? null

    if (finalLat === null && finalLng === null && location_text) {
      const geo = await geocodeLocation(location_text)
      finalLat = geo.lat
      finalLng = geo.lng
    }

    const password_hash = await bcrypt.hash(password, 12)

    await client.query('BEGIN')

    const userResult = await client.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [email, password_hash, name, 'volunteer', phone]
    )

    const userId = userResult.rows[0].id
    const hasCoords = finalLat !== null && finalLng !== null

    const result = await client.query(
      `INSERT INTO volunteers
        (user_id, name, phone, skills, available_hours, latitude, longitude, geom)
       VALUES ($1,$2,$3,$4,$5,$6,$7,${hasCoords ? 'ST_MakePoint($7, $6)::geography' : 'NULL'})
       RETURNING id, user_id, name, phone, skills, available_hours, latitude, longitude, is_available`,
      [userId, name, phone, skills, available_hours || 8, finalLat, finalLng]
    )

    await client.query('COMMIT')

    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Volunteer register error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to register volunteer' })
  } finally {
    client.release()
  }
})

// GET /api/volunteers — list all volunteers (ngo_admin only)
router.get('/', authenticateToken, checkRole(['ngo_admin']), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, user_id, name, phone, skills, available_hours,
              is_available, latitude, longitude, created_at
       FROM volunteers
       ORDER BY is_available DESC, created_at DESC`
    )
    res.json({ success: true, count: result.rows.length, data: result.rows })
  } catch (err) {
    console.error('Volunteers list error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to fetch volunteers' })
  }
})

// GET /api/volunteers/:id/tasks — task history (owner or ngo_admin)
router.get('/:id/tasks', authenticateToken, checkRole(['ngo_admin', 'volunteer']), async (req, res) => {
  if (req.user.role !== 'ngo_admin' && String(req.user.id) !== String(req.params.id)) {
    return res.status(403).json({ success: false, error: 'Insufficient permissions' })
  }

  try {
    const result = await pool.query(
      `SELECT n.id, n.category, n.urgency_score, n.location_text, n.description,
              n.status, n.assigned_at, n.resolved_at, n.people_affected,
              n.latitude, n.longitude, n.created_at
       FROM needs n
       JOIN volunteers v ON n.assigned_volunteer_id = v.id
       WHERE v.user_id = $1
       ORDER BY n.assigned_at DESC`,
      [req.params.id]
    )
    res.json({ success: true, count: result.rows.length, data: result.rows })
  } catch (err) {
    console.error('Volunteer tasks error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to fetch tasks' })
  }
})

// PATCH /api/volunteers/:id/availability — toggle availability (owner or ngo_admin)
router.patch(
  '/:id/availability',
  authenticateToken,
  checkRole(['ngo_admin', 'volunteer']),
  validateBody(availabilitySchema),
  async (req, res) => {
    const { is_available } = req.body

    try {
      const volRes = await pool.query('SELECT id, user_id FROM volunteers WHERE id = $1', [req.params.id])
      if (volRes.rows.length === 0) {
        return res.status(404).json({ success: false, error: 'Volunteer not found' })
      }

      if (req.user.role !== 'ngo_admin' && String(volRes.rows[0].user_id) !== String(req.user.id)) {
        return res.status(403).json({ success: false, error: 'Insufficient permissions' })
      }

      const result = await pool.query(
        `UPDATE volunteers
         SET is_available = $1
         WHERE id = $2
         RETURNING id, name, is_available`,
        [is_available, req.params.id]
      )

      res.json({ success: true, data: result.rows[0] })
    } catch (err) {
      console.error('Availability update error:', err.message)
      res.status(500).json({ success: false, error: 'Failed to update availability' })
    }
  }
)

module.exports = router
