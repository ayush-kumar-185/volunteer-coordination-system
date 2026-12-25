const express = require('express')
const router = express.Router()
const pool = require('../db')
const { extractFieldsFromText } = require('../services/llm')
const { calculateUrgencyScore } = require('../services/scoring')
const { geocodeLocation } = require('../services/geocoding')
const { checkDuplicate } = require('../services/dedup')
const { emitRealtimeEvent } = require('../services/events')
const { validateBody } = require('../middleware/validate')
const { ingestSchema } = require('../schemas')

router.post('/', validateBody(ingestSchema), async (req, res) => {
  const { raw_text, source_channel, latitude, longitude } = req.body

  // LLM extraction
  const extracted = await extractFieldsFromText(raw_text)
  if (!extracted.success) {
    return res.status(422).json({ success: false, error: 'Could not extract fields from text' })
  }

  const data = extracted.data

  // Auto-geocode if no coordinates provided
  let finalLat = latitude ?? null
  let finalLng = longitude ?? null

  if (finalLat === null && finalLng === null && data.location_text) {
    const geo = await geocodeLocation(data.location_text)
    finalLat = geo.lat
    finalLng = geo.lng
  }

  // Deduplication check
  const duplicate = await checkDuplicate(data.location_text, data.category, finalLat, finalLng)

  // Urgency scoring
  const finalUrgency = calculateUrgencyScore({
    urgency_score: data.urgency_score,
    people_affected: data.people_affected,
    category: data.category,
    created_at: new Date()
  })

  if (duplicate) {
    await pool.query(
      `UPDATE needs
       SET report_count = report_count + 1,
           urgency_score = GREATEST(urgency_score, $1)
       WHERE id = $2`,
      [finalUrgency, duplicate.id]
    )
    emitRealtimeEvent('need.merged', { id: duplicate.id, report_count: duplicate.report_count + 1 })
    return res.status(200).json({
      success: true,
      merged: true,
      message: 'Merged with existing report',
      data: { id: duplicate.id, report_count: duplicate.report_count + 1 }
    })
  }

  try {
    const result = await pool.query(
      `INSERT INTO needs
        (location_text, latitude, longitude, category, urgency_score,
         people_affected, description, source_channel)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        data.location_text,
        finalLat,
        finalLng,
        data.category,
        finalUrgency,
        data.people_affected,
        data.description,
        source_channel || 'form'
      ]
    )

    emitRealtimeEvent('need.created', { id: result.rows[0].id, category: result.rows[0].category })
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    console.error('Ingest DB error:', err.message)
    res.status(500).json({ success: false, error: 'Failed to save record' })
  }
})

module.exports = router
