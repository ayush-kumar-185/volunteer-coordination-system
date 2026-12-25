const express = require('express')
const router = express.Router()
const pool = require('../db')
const twilio = require('twilio')
const { emitRealtimeEvent } = require('../services/events')

router.post('/', async (req, res) => {
  const replyText = req.body.Body?.trim().toUpperCase()
  const fromNumber = req.body.From || ''

  const twiml = new twilio.twiml.MessagingResponse()

  if (!fromNumber) {
    twiml.message('Invalid sender number.')
    return res.type('text/xml').send(twiml.toString())
  }

  const last10 = fromNumber.replace(/\D/g, '').slice(-10)

  const client = await pool.connect()
  try {
    const volResult = await client.query(
      `SELECT * FROM volunteers WHERE phone LIKE $1`,
      [`%${last10}`]
    )

    if (volResult.rows.length === 0) {
      twiml.message('Sorry, your number is not registered as a volunteer.')
      return res.type('text/xml').send(twiml.toString())
    }

    const volunteer = volResult.rows[0]

    await client.query('BEGIN')

    const needResult = await client.query(
      `SELECT * FROM needs
       WHERE assigned_volunteer_id = $1
         AND status = 'assigned'
       ORDER BY assigned_at DESC
       LIMIT 1
       FOR UPDATE`,
      [volunteer.id]
    )

    if (needResult.rows.length === 0) {
      await client.query('ROLLBACK')
      twiml.message('No active task found for your number.')
      return res.type('text/xml').send(twiml.toString())
    }

    const need = needResult.rows[0]

    if (replyText === 'YES') {
      await client.query(
        `UPDATE needs SET status = 'confirmed' WHERE id = $1`,
        [need.id]
      )
      await client.query('COMMIT')
      emitRealtimeEvent('need.confirmed', { id: need.id })
      twiml.message(
        `Thank you ${volunteer.name}! Your assignment is confirmed.\n\n` +
        `Location: ${need.location_text || 'Check with coordinator'}\n` +
        `Please reach out to the coordinator if you need help.`
      )
    } else if (replyText === 'NO') {
      await client.query(
        `UPDATE needs
         SET status = 'open', assigned_volunteer_id = NULL, assigned_at = NULL
         WHERE id = $1`,
        [need.id]
      )
      await client.query(
        'UPDATE volunteers SET is_available = TRUE WHERE id = $1',
        [volunteer.id]
      )
      await client.query('COMMIT')
      emitRealtimeEvent('need.rejected', { id: need.id })
      twiml.message(`Understood ${volunteer.name}. We will find another volunteer. Thank you.`)
    } else {
      await client.query('ROLLBACK')
      twiml.message('Please reply YES to accept or NO to decline your assigned task.')
    }

    res.type('text/xml').send(twiml.toString())
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Volunteer respond error:', err.message)
    twiml.message('Could not process your reply. Please try again.')
    res.type('text/xml').send(twiml.toString())
  } finally {
    client.release()
  }
})

module.exports = router
