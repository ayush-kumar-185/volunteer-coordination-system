const { GoogleGenerativeAI, SchemaType } = require('@google/generative-ai')
require('dotenv').config()

const VALID_CATEGORIES = ['food', 'water', 'medical', 'shelter', 'education', 'other']

const CATEGORY_NORMALIZATION = {
  food: 'food',
  cooking: 'food',
  nutrition: 'food',
  water: 'water',
  plumbing: 'water',
  sanitation: 'water',
  medical: 'medical',
  first_aid: 'medical',
  nursing: 'medical',
  pharmacy: 'medical',
  shelter: 'shelter',
  construction: 'shelter',
  carpentry: 'shelter',
  education: 'education',
  teaching: 'education',
  counseling: 'education',
  driving: 'other',
  logistics: 'other',
  other: 'other'
}

const normalizeCategory = (category) => {
  if (!category || typeof category !== 'string') return 'other'
  const key = category.toLowerCase().trim()
  return CATEGORY_NORMALIZATION[key] || (VALID_CATEGORIES.includes(key) ? key : 'other')
}

const extractionSchema = {
  type: SchemaType.OBJECT,
  properties: {
    location_text: { type: SchemaType.STRING, nullable: true },
    category: {
      type: SchemaType.STRING,
      enum: VALID_CATEGORIES
    },
    urgency_score: { type: SchemaType.INTEGER },
    people_affected: { type: SchemaType.INTEGER, nullable: true },
    description: { type: SchemaType.STRING }
  },
  required: ['category', 'urgency_score', 'description']
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
const model = genAI.getGenerativeModel({
  model: 'gemini-2.5-flash',
  generationConfig: {
    responseMimeType: 'application/json',
    responseSchema: extractionSchema
  }
})

const extractFieldsFromText = async (rawText, retries = 3) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const prompt = `You are a data extraction assistant for an NGO relief platform in India.
Extract structured details from this community need report (may be English, Hindi, or mixed).
- location_text: location mentioned, translated to English if in Hindi, or null
- category: exactly one of ${JSON.stringify(VALID_CATEGORIES)}
- urgency_score: integer 1-10 (10 = life-threatening emergency)
- people_affected: integer estimate or null
- description: one concise English sentence summarizing the need

Report: "${rawText}"`

      const result = await model.generateContent(prompt)
      const responseText = result.response.text().trim()

      const cleaned = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim()

      const parsed = JSON.parse(cleaned)

      parsed.category = normalizeCategory(parsed.category)
      if (!parsed.urgency_score || parsed.urgency_score < 1 || parsed.urgency_score > 10) {
        parsed.urgency_score = 5
      }
      if (parsed.people_affected !== null && parsed.people_affected !== undefined && parsed.people_affected < 0) {
        parsed.people_affected = null
      }

      return { success: true, data: parsed }
    } catch (err) {
      console.error(`Gemini extraction attempt ${attempt} failed:`, err.message)

      if (err.message.includes('503') && attempt < retries) {
        const waitTime = attempt * 2000
        await new Promise((resolve) => setTimeout(resolve, waitTime))
        continue
      }

      return { success: false, data: null, error: err.message }
    }
  }

  return { success: false, data: null, error: 'Extraction failed after retries' }
}

const extractFieldsFromImage = async (imageBuffer, mimeType = 'image/jpeg', retries = 3) => {
  const imagePart = {
    inlineData: {
      data: imageBuffer.toString('base64'),
      mimeType
    }
  }

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const prompt = `You are a data extraction assistant for an NGO relief platform in India.
Read any handwritten or printed text in this image (may be English, Hindi, or mixed) and extract structured community need details.
- location_text: location mentioned, translated to English if in Hindi, or null
- category: exactly one of ${JSON.stringify(VALID_CATEGORIES)}
- urgency_score: integer 1-10 (10 = life-threatening emergency)
- people_affected: integer estimate or null
- description: one concise English sentence summarizing the need`

      const result = await model.generateContent([prompt, imagePart])
      const responseText = result.response.text().trim()

      const cleaned = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim()

      const parsed = JSON.parse(cleaned)
      parsed.category = normalizeCategory(parsed.category)
      if (!parsed.urgency_score || parsed.urgency_score < 1 || parsed.urgency_score > 10) {
        parsed.urgency_score = 5
      }
      if (parsed.people_affected !== null && parsed.people_affected !== undefined && parsed.people_affected < 0) {
        parsed.people_affected = null
      }

      return { success: true, data: parsed }
    } catch (err) {
      console.error(`Gemini vision attempt ${attempt} failed:`, err.message)
      if (err.message.includes('503') && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
        continue
      }
      return { success: false, data: null, error: err.message }
    }
  }

  return { success: false, data: null, error: 'Image extraction failed after retries' }
}

module.exports = { extractFieldsFromText, extractFieldsFromImage, normalizeCategory, VALID_CATEGORIES }
