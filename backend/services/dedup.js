const pool = require('../db')

/**
 * Finds an open duplicate need from the last 24 hours matching category and either:
 * 1) within 500 meters (PostGIS spatial check), or
 * 2) matching up to 2 significant words in location_text.
 */
const checkDuplicate = async (location_text, category, lat, lng) => {
  try {
    if (lat !== null && lat !== undefined && lng !== null && lng !== undefined) {
      const result = await pool.query(
        `SELECT id, report_count FROM needs
         WHERE category = $1
           AND status = 'open'
           AND created_at > NOW() - INTERVAL '24 hours'
           AND geom IS NOT NULL
           AND ST_DWithin(
             geom,
             ST_MakePoint($2, $3)::geography,
             500
           )
         ORDER BY created_at DESC
         LIMIT 1`,
        [category, lng, lat]
      )

      if (result.rows.length > 0) return result.rows[0]
    }

    if (location_text && location_text.trim().length > 0) {
      const words = location_text
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .slice(0, 2)

      if (words.length === 0) return null

      let query
      let params

      if (words.length >= 2) {
        query = `
          SELECT id, report_count FROM needs
          WHERE category = $1
            AND status = 'open'
            AND created_at > NOW() - INTERVAL '24 hours'
            AND LOWER(location_text) LIKE $2
            AND LOWER(location_text) LIKE $3
          ORDER BY created_at DESC
          LIMIT 1`
        params = [category, `%${words[0]}%`, `%${words[1]}%`]
      } else {
        query = `
          SELECT id, report_count FROM needs
          WHERE category = $1
            AND status = 'open'
            AND created_at > NOW() - INTERVAL '24 hours'
            AND LOWER(location_text) LIKE $2
          ORDER BY created_at DESC
          LIMIT 1`
        params = [category, `%${words[0]}%`]
      }

      const result = await pool.query(query, params)
      if (result.rows.length > 0) return result.rows[0]
    }

    return null
  } catch (err) {
    console.error('Dedup check error:', err.message)
    return null
  }
}

module.exports = { checkDuplicate }

