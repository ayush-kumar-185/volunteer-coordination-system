const express = require('express')
const router = express.Router()
const multer = require('multer')
const pool = require('../db')
const { extractFieldsFromImage } = require('../services/llm')
const { calculateUrgencyScore } = require('../services/scoring')
const { geocodeLocation } = require('../services/geocoding')
const { checkDuplicate } = require('../services/dedup')
const { emitRealtimeEvent } = require('../services/events')
const logger = require('../services/logger')

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Only JPEG, PNG and WebP images are allowed'))
    }
  }
})

// POST /api/ingest/photo — extracts community need directly using Gemini 2.5 Flash Vision
router.post('/', upload.single('image'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'Image file is required. Send as form-data with key "image"'
    })
  }

  try {
    const extracted = await extractFieldsFromImage(req.file.buffer, req.file.mimetype)
    if (!extracted.success) {
      return res.status(422).json({
        success: false,
        error: 'Could not extract structured fields from this image'
      })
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
      return res.status(200).json({
        success: true,
        merged: true,
        message: 'Merged with existing report',
        data: { id: duplicate.id, report_count: duplicate.report_count + 1 }
      })
    }

    const result = await pool.query(
      `INSERT INTO needs
        (location_text, latitude, longitude, category, urgency_score,
         people_affected, description, source_channel)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'photo')
       RETURNING *`,
      [
        data.location_text,
        finalLat,
        finalLng,
        data.category,
        finalUrgency,
        data.people_affected,
        data.description
      ]
    )

    emitRealtimeEvent('need.created', { id: result.rows[0].id, category: result.rows[0].category })
    res.status(201).json({ success: true, data: result.rows[0] })
  } catch (err) {
    logger.error({ err: err.message }, 'Photo ingest error')
    res.status(500).json({ success: false, error: 'Failed to process image report' })
  }
})

module.exports = router
