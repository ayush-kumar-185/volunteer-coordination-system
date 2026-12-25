const twilio = require('twilio')
const logger = require('./logger')

const client = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
)

const sendWhatsAppMessage = async (toPhone, message) => {
  const formattedTo = toPhone.startsWith('whatsapp:') ? toPhone : `whatsapp:${toPhone}`
  try {
    const result = await client.messages.create({
      body: message,
      from: process.env.TWILIO_WHATSAPP_NUMBER,
      to: formattedTo
    })
    logger.info({ sid: result.sid }, 'WhatsApp message sent')
    return { success: true, sid: result.sid }
  } catch (err) {
    logger.error({ err: err.message }, 'WhatsApp send error')
    return { success: false, error: err.message }
  }
}

const sendDispatchSMS = async (volunteer, need) => {
  const message =
    `Hello ${volunteer.name}, you have been matched to a community need.\n\n` +
    `Category: ${need.category}\n` +
    `Location: ${need.location_text || 'See coordinator'}\n` +
    `Urgency: ${need.urgency_score}/10\n` +
    `People affected: ${need.people_affected || 'Unknown'}\n\n` +
    `Details: ${need.description}\n\n` +
    `Reply YES to accept or NO to decline.`

  return sendWhatsAppMessage(volunteer.phone, message)
}

module.exports = { sendDispatchSMS, sendWhatsAppMessage }
