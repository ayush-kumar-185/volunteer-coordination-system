const twilio = require('twilio')

/**
 * Validates Twilio X-Twilio-Signature header for webhook endpoints.
 * Enforced automatically when NODE_ENV === 'production' or
 * ENFORCE_TWILIO_SIGNATURE === 'true'.
 */
const validateTwilioSignature = (req, res, next) => {
  const shouldEnforce =
    process.env.NODE_ENV === 'production' ||
    process.env.ENFORCE_TWILIO_SIGNATURE === 'true'

  if (!shouldEnforce) {
    return next()
  }

  const authToken = process.env.TWILIO_AUTH_TOKEN
  const signature = req.headers['x-twilio-signature']

  if (!authToken || !signature) {
    return res.status(403).json({
      success: false,
      error: 'Missing Twilio signature verification data'
    })
  }

  const protocol = req.headers['x-forwarded-proto'] || req.protocol
  const host = req.headers['x-forwarded-host'] || req.get('host')
  const fullUrl = `${protocol}://${host}${req.originalUrl}`

  const isValid = twilio.validateRequest(authToken, signature, fullUrl, req.body || {})
  if (!isValid) {
    return res.status(403).json({
      success: false,
      error: 'Invalid Twilio signature'
    })
  }

  next()
}

module.exports = { validateTwilioSignature }

