const express = require('express')
const router = express.Router({ mergeParams: true })
const pool = require('../db')
const { sendDispatchSMS } = require('../services/notify')
const { emitRealtimeEvent } = require('../services/events')
const { checkRole } = require('../middleware/auth')
const { validateBody } = require('../middleware/validate')
const { dispatchSchema } = require('../schemas')

const verifyVolunteerOwnershipOrAdmin = async (client, needId, user) => {
  if (user.role === 'ngo_admin') return true
  const check = await client.query(
    `SELECT n.id
     FROM needs n
     JOIN volunteers v ON n.assigned_volunteer_id = v.id
     WHERE n.id = $1 AND v.user_id = $2`,
    [needId, user.id]
  )
  return check.rows.length > 0
}

// POST /api/needs/:id/dispatch — assign a volunteer to a need (ngo_admin only)
router.post('/dispatch', checkRole(['ngo_admin']), validateBody(dispatchSchema), async (req, res) => {
  const { id } = req.params
  const { volunteer_id } = req.body

  const client = await pool.connect()
  try {
    await client.query('BEGIN')

    // Row-level locks prevent concurrent double-dispatch
    const needCheck = await client.query(
      'SELECT * FROM needs WHERE id = $1 AND status = $2 FOR UPDATE',
      [id, 'open']
    )

    if (needCheck.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ success: false, error: 'Need not found or already assigned' })
    }

    const volCheck = await client.query(
      'SELECT * FROM volunteers WHERE id = $1 AND is_available = TRUE FOR UPDATE',
      [volunteer_id]
    )

    if (volCheck.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ success: false, error: 'Volunteer not found or unavailable' })
    }

    await client.query(
      `UPDATE needs
       SET status = 'assigned', assigned_volunteer_id = $1, assigned_at = NOW()
       WHERE id = $2`,
      [volunteer_id, id]
    )

    await client.query(
      'UPDATE volunteers SET is_available = FALSE WHERE id = $1',
      [volunteer_id]
    )

    await client.query('COMMIT')

    const volunteer = volCheck.rows[0]
    const need = needCheck.rows[0]

    await sendDispatchSMS(
      { name: volunteer.name, phone: volunteer.phone },
      {
        category: need.category,
        location_text: need.location_text,
        urgency_score: need.urgency_score,
        people_affected: need.people_affected,
        description: need.description
      }
    )

    emitRealtimeEvent('need.dispatched', { id, volunteer_id })

    res.json({
      success: true,
      message: `${volunteer.name} has been assigned and notified via WhatsApp`,
      data: {
        need_id: id,
        volunteer_id,
        volunteer_name: volunteer.name,
        volunteer_phone: volunteer.phone,
        need_category: need.category,
        need_location: need.location_text
      }
    })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Dispatch error:', err.message)
    res.status(500).json({ success: false, error: 'Dispatch failed' })
  } finally {
    client.release()
  }
})

// POST /api/needs/:id/complete — mark need as resolved (ngo_admin or assigned volunteer)
router.post('/complete', checkRole(['ngo_admin', 'volunteer']), async (req, res) => {
  const { id } = req.params
  const client = await pool.connect()

  try {
    const allowed = await verifyVolunteerOwnershipOrAdmin(client, id, req.user)
    if (!allowed) {
      return res.status(403).json({ success: false, error: 'You are not assigned to this task' })
    }

    await client.query('BEGIN')

    const result = await client.query(
      `UPDATE needs
       SET status = 'closed', resolved_at = NOW()
       WHERE id = $1 AND status IN ('assigned', 'confirmed')
       RETURNING *, assigned_volunteer_id`,
      [id]
    )

    if (result.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ success: false, error: 'Need not found or not yet assigned' })
    }

    if (result.rows[0].assigned_volunteer_id) {
      await client.query(
        'UPDATE volunteers SET is_available = TRUE WHERE id = $1',
        [result.rows[0].assigned_volunteer_id]
      )
    }

    await client.query('COMMIT')

    emitRealtimeEvent('need.completed', { id })

    res.json({
      success: true,
      message: 'Need marked as resolved',
      data: result.rows[0]
    })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Complete error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to mark complete' })
  } finally {
    client.release()
  }
})

// POST /api/needs/:id/confirm — volunteer or admin confirms task
router.post('/confirm', checkRole(['ngo_admin', 'volunteer']), async (req, res) => {
  const { id } = req.params

  try {
    const allowed = await verifyVolunteerOwnershipOrAdmin(pool, id, req.user)
    if (!allowed) {
      return res.status(403).json({ success: false, error: 'You are not assigned to this task' })
    }

    const result = await pool.query(
      `UPDATE needs SET status = 'confirmed' WHERE id = $1 AND status = 'assigned' RETURNING *`,
      [id]
    )
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Need not found or not assigned' })
    }
    emitRealtimeEvent('need.confirmed', { id })
    res.json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('Confirm error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to confirm' })
  }
})

// POST /api/needs/:id/reject — volunteer or admin declines task
router.post('/reject', checkRole(['ngo_admin', 'volunteer']), async (req, res) => {
  const { id } = req.params
  const client = await pool.connect()

  try {
    const allowed = await verifyVolunteerOwnershipOrAdmin(client, id, req.user)
    if (!allowed) {
      return res.status(403).json({ success: false, error: 'You are not assigned to this task' })
    }

    await client.query('BEGIN')

    const needRes = await client.query(
      `SELECT assigned_volunteer_id FROM needs WHERE id = $1 AND status = 'assigned' FOR UPDATE`,
      [id]
    )
    if (needRes.rows.length === 0) {
      await client.query('ROLLBACK')
      return res.status(404).json({ success: false, error: 'Need not found or not assigned' })
    }

    const volId = needRes.rows[0].assigned_volunteer_id
    await client.query(
      `UPDATE needs SET status = 'open', assigned_volunteer_id = NULL, assigned_at = NULL WHERE id = $1`,
      [id]
    )
    if (volId) {
      await client.query(`UPDATE volunteers SET is_available = TRUE WHERE id = $1`, [volId])
    }

    await client.query('COMMIT')
    emitRealtimeEvent('need.rejected', { id })
    res.json({ success: true, message: 'Rejected successfully' })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Reject error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to reject' })
  } finally {
    client.release()
  }
})

module.exports = router
