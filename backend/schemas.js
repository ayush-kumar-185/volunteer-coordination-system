const { z } = require('zod')

const registerSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  full_name: z.string().trim().min(1, 'Full name is required').optional(),
  name: z.string().trim().min(1).optional(),
  role: z.enum(['ngo_admin', 'field_worker', 'volunteer']),
  phone: z.string().trim().min(8, 'Valid phone number is required').max(20).optional(),
  invite_code: z.string().trim().optional()
})

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(1, 'Password is required')
})

const ingestSchema = z.object({
  raw_text: z.string().trim().min(3, 'raw_text is required').max(4000),
  source_channel: z.enum(['form', 'whatsapp', 'voice', 'photo']).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional()
})

const dispatchSchema = z.object({
  volunteer_id: z.union([z.string().min(1), z.number().int().positive()])
})

const volunteerRegisterSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  phone: z.string().trim().min(8, 'Valid phone number is required').max(20),
  skills: z.array(z.string().trim().min(1)).min(1, 'At least one skill is required'),
  available_hours: z.number().positive().max(168).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  location_text: z.string().trim().min(2, 'Area / neighborhood is required').max(255)
})

const availabilitySchema = z.object({
  is_available: z.boolean()
})

module.exports = {
  registerSchema,
  loginSchema,
  ingestSchema,
  dispatchSchema,
  volunteerRegisterSchema,
  availabilitySchema
}

