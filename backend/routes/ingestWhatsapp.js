const express = require('express')
const router = express.Router()
const pool = require('../db')
const { extractFieldsFromText } = require('../services/llm')
const { calculateUrgencyScore } = require('../services/scoring')
const { geocodeLocation } = require('../services/geocoding')
const { transcribeAudio } = require('../services/transcribe')
const { checkDuplicate } = require('../services/dedup')
const { emitRealtimeEvent } = require('../services/events')
const { sendWhatsAppMessage } = require('../services/notify')
const logger = require('../services/logger')
const twilio = require('twilio')
const axios = require('axios')

/**
 * Processes an incoming WhatsApp report (text or voice) and optionally replies
 * via Twilio REST API when executed asynchronously.
 */
const processReport = async ({ fromNumber, numMedia, mediaContentType, mediaUrl, body }) => {
  let rawText = ''
  let sourceChannel = 'whatsapp'

  if (numMedia > 0 && mediaContentType.includes('audio')) {
    try {
      const audioResponse = await axios.get(mediaUrl, {
        responseType: 'arraybuffer',
        auth: {
          username: process.env.TWILIO_ACCOUNT_SID,
          password: process.env.TWILIO_AUTH_TOKEN
        }
      })

      const audioBuffer = Buffer.from(audioResponse.data)
      const transcribed = await transcribeAudio(audioBuffer, mediaContentType)

      if (!transcribed.success) {
        return 'Could not transcribe your voice note. Please send a text message.'
      }

      rawText = transcribed.text
      sourceChannel = 'voice'
    } catch (err) {
      logger.error({ err: err.message }, 'Audio download/transcription error')
      return 'Could not process voice note. Please try again.'
    }
  } else {
    rawText = body
    if (!rawText) {
      return 'Please send a message describing the community need.'
    }
  }

  const extracted = await extractFieldsFromText(rawText)
  if (!extracted.success) {
    return 'Could not process your report. Please include location, what is needed, and how many people are affected.'
  }

  const data = extracted.data

  let finalLat = null
  let finalLng = null
  if (data.location_text) {
    const geo = await geocodeLocation(data.location_text)
    finalLat = geo.lat
    finalLng = geo.lng
  }

  const finalUrgency = calculateUrgencyScore({
    urgency_score: data.urgency_score,
    people_affected: data.people_affected,
    category: data.category,
    created_at: new Date()
  })

  try {
    const duplicate = await checkDuplicate(data.location_text, data.category, finalLat, finalLng)

    if (duplicate) {
      await pool.query(
        `UPDATE needs
         SET report_count = report_count + 1,
             urgency_score = GREATEST(urgency_score, $1)
         WHERE id = $2`,
        [finalUrgency, duplicate.id]
      )
      emitRealtimeEvent('need.merged', { id: duplicate.id, report_count: duplicate.report_count + 1 })
      return `Report merged with an existing ${data.category} need at ${data.location_text || 'your location'}. Thank you!`
    }

    const result = await pool.query(
      `INSERT INTO needs
        (location_text, latitude, longitude, category, urgency_score,
         people_affected, description, source_channel)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING id, category`,
      [
        data.location_text,
        finalLat,
        finalLng,
        data.category,
        finalUrgency,
        data.people_affected,
        data.description,
        sourceChannel
      ]
    )

    emitRealtimeEvent('need.created', { id: result.rows[0].id, category: result.rows[0].category })

    return (
      `Report received\n` +
      `Category: ${data.category}\n` +
      `Urgency: ${finalUrgency}/10\n` +
      `Location: ${data.location_text || 'not specified'}\n\n` +
      `Our team has been notified. Thank you.`
    )
  } catch (err) {
    logger.error({ err: err.message }, 'WhatsApp DB error')
    return 'Report received but could not be saved. Please try again.'
  }
}

router.post('/', async (req, res) => {
  const fromNumber = req.body.From || ''
  const numMedia = parseInt(req.body.NumMedia, 10) || 0
  const mediaContentType = req.body.MediaContentType0 || ''
  const mediaUrl = req.body.MediaUrl0 || ''
  const body = req.body.Body || ''
  const bodyText = body.trim().toUpperCase()

  const twiml = new twilio.twiml.MessagingResponse()

  // Step 1: Fast synchronous handling for volunteer YES/NO replies
  if ((bodyText === 'YES' || bodyText === 'NO') && numMedia === 0 && fromNumber) {
    const last10 = fromNumber.replace(/\D/g, '').slice(-10)

    const volResult = await pool.query(
      'SELECT * FROM volunteers WHERE phone LIKE $1',
      [`%${last10}`]
    )

    if (volResult.rows.length > 0) {
      const volunteer = volResult.rows[0]
      const client = await pool.connect()

      try {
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

        if (bodyText === 'YES') {
          await client.query(
            `UPDATE needs SET status = 'confirmed' WHERE id = $1`,
            [need.id]
          )
          await client.query('COMMIT')
          emitRealtimeEvent('need.confirmed', { id: need.id })
          twiml.message(
            `Thank you ${volunteer.name}! Your assignment is confirmed.\n\n` +
            `Task: ${need.description}\n` +
            `Location: ${need.location_text || 'Check with coordinator'}\n` +
            `Category: ${need.category}\n\n` +
            `Please reach out if you need help.`
          )
        } else {
          await client.query(
            `UPDATE needs
             SET status = 'open',
                 assigned_volunteer_id = NULL,
                 assigned_at = NULL
             WHERE id = $1`,
            [need.id]
          )
          await client.query(
            'UPDATE volunteers SET is_available = TRUE WHERE id = $1',
            [volunteer.id]
          )
          await client.query('COMMIT')
          emitRealtimeEvent('need.rejected', { id: need.id })
          twiml.message(
            `Understood ${volunteer.name}. We will find another volunteer. Thank you.`
          )
        }

        return res.type('text/xml').send(twiml.toString())
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {})
        logger.error({ err: err.message }, 'WhatsApp volunteer reply error')
        twiml.message('Could not process your reply. Please try again.')
        return res.type('text/xml').send(twiml.toString())
      } finally {
        client.release()
      }
    }
  }

  // Step 2: Non-blocking async processing (free alternative to paid webhook queues)
  const useAsync = process.env.ASYNC_WEBHOOK_PROCESSING !== 'false' && fromNumber
  if (useAsync) {
    twiml.message('Received! Processing your report now — we will confirm shortly.')
    res.type('text/xml').send(twiml.toString())

    setImmediate(async () => {
      try {
        const reply = await processReport({ fromNumber, numMedia, mediaContentType, mediaUrl, body })
        if (reply) {
          await sendWhatsAppMessage(fromNumber, reply)
        }
      } catch (err) {
        logger.error({ err: err.message }, 'Async WhatsApp processing failed')
      }
    })
    return
  }

  const reply = await processReport({ fromNumber, numMedia, mediaContentType, mediaUrl, body })
  twiml.message(reply)
  res.type('text/xml').send(twiml.toString())
})

module.exports = router
