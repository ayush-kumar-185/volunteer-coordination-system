const Groq = require('groq-sdk')
const fs = require('fs')
const path = require('path')
const os = require('os')
const crypto = require('crypto')

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

const transcribeAudio = async (audioBuffer, mimeType = 'audio/ogg') => {
  const ext = mimeType.includes('ogg') ? '.ogg'
    : mimeType.includes('mp4') ? '.mp4'
    : mimeType.includes('mpeg') ? '.mp3'
    : '.ogg'

  const uniqueName = `voice_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`
  const tempPath = path.join(os.tmpdir(), uniqueName)

  try {
    fs.writeFileSync(tempPath, audioBuffer)

    const transcription = await groq.audio.transcriptions.create({
      file: fs.createReadStream(tempPath),
      model: 'whisper-large-v3',
      language: 'hi',
      response_format: 'text'
    })

    return { success: true, text: transcription }
  } catch (err) {
    console.error('Transcription error:', err.message)
    return { success: false, text: null, error: err.message }
  } finally {
    try {
      if (fs.existsSync(tempPath)) {
        fs.unlinkSync(tempPath)
      }
    } catch (cleanupErr) {
      console.error('Temp audio cleanup failed:', cleanupErr.message)
    }
  }
}

module.exports = { transcribeAudio }
