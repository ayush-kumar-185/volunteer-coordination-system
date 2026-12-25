const axios = require('axios')
const logger = require('./logger')

const CACHE_TTL_MS = 24 * 60 * 60 * 1000 // 24 hours
const MAX_CACHE_SIZE = 500
const geoCache = new Map()

const getCached = (key) => {
  const entry = geoCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    geoCache.delete(key)
    return null
  }
  return entry.value
}

const setCached = (key, value) => {
  if (geoCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = geoCache.keys().next().value
    geoCache.delete(oldestKey)
  }
  geoCache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS })
}

const geocodeWithNominatim = async (locationText) => {
  const query = encodeURIComponent(`${locationText}, India`)
  const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&limit=1`

  const response = await axios.get(url, {
    timeout: 5000,
    headers: {
      'User-Agent': 'VolunteerCoordinationSystem/1.0'
    }
  })

  if (response.data && response.data.length > 0) {
    const result = response.data[0]
    return {
      lat: parseFloat(result.lat),
      lng: parseFloat(result.lon),
      display_name: result.display_name,
      provider: 'nominatim'
    }
  }
  return null
}

/**
 * Free OpenStreetMap-based fallback using Photon by Komoot (no API key required).
 */
const geocodeWithPhoton = async (locationText) => {
  const query = encodeURIComponent(`${locationText}, India`)
  const url = `https://photon.komoot.io/api/?q=${query}&limit=1`

  const response = await axios.get(url, { timeout: 5000 })
  const feature = response.data?.features?.[0]
  if (feature?.geometry?.coordinates) {
    const [lng, lat] = feature.geometry.coordinates
    const props = feature.properties || {}
    return {
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      display_name: [props.name, props.city, props.state, props.country].filter(Boolean).join(', '),
      provider: 'photon'
    }
  }
  return null
}

const geocodeLocation = async (locationText) => {
  if (!locationText || !locationText.trim()) return { lat: null, lng: null }

  const cacheKey = locationText.trim().toLowerCase()
  const cached = getCached(cacheKey)
  if (cached) return cached

  try {
    const nominatimResult = await geocodeWithNominatim(locationText)
    if (nominatimResult) {
      setCached(cacheKey, nominatimResult)
      return nominatimResult
    }
  } catch (err) {
    logger.warn({ err: err.message, locationText }, 'Nominatim geocoding failed, trying Photon fallback')
  }

  try {
    const photonResult = await geocodeWithPhoton(locationText)
    if (photonResult) {
      setCached(cacheKey, photonResult)
      return photonResult
    }
  } catch (err) {
    logger.warn({ err: err.message, locationText }, 'Photon fallback geocoding failed')
  }

  return { lat: null, lng: null }
}

module.exports = { geocodeLocation }
