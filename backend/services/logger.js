const pino = require('pino')

const logger = pino({
  level: process.env.LOG_LEVEL || (process.env.NODE_ENV === 'test' ? 'silent' : 'info'),
  redact: {
    paths: [
      'DATABASE_URL',
      'JWT_SECRET',
      'TWILIO_AUTH_TOKEN',
      'GEMINI_API_KEY',
      'GROQ_API_KEY',
      'password',
      'password_hash',
      'req.headers.authorization',
      '*.password',
      '*.token'
    ],
    censor: '[REDACTED]'
  }
})

module.exports = logger

