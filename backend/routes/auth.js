const express = require('express')
const router = express.Router()
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const pool = require('../db')
const { validateBody } = require('../middleware/validate')
const { registerSchema, loginSchema } = require('../schemas')

const generateTokens = (user) => {
  const accessToken = jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  )
  return { accessToken }
}

// POST /api/auth/register
router.post('/register', validateBody(registerSchema), async (req, res) => {
  const { email, password, full_name, name, role, phone, invite_code } = req.body
  const resolvedName = full_name || name

  if (!resolvedName) {
    return res.status(400).json({ success: false, error: 'full_name is required' })
  }

  // Prevent unauthenticated privilege escalation to ngo_admin
  if (role === 'ngo_admin') {
    const expectedInvite = process.env.ADMIN_INVITE_CODE
    if (!expectedInvite || invite_code !== expectedInvite) {
      return res.status(403).json({
        success: false,
        error: 'Valid admin invite code is required to register as NGO Admin'
      })
    }
  }

  try {
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email])
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, error: 'Email already registered' })
    }

    const password_hash = await bcrypt.hash(password, 12)

    const result = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role, phone)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING id, email, role, full_name`,
      [email, password_hash, resolvedName, role, phone || null]
    )

    const user = result.rows[0]
    const { accessToken } = generateTokens(user)

    res.status(201).json({
      success: true,
      data: { user, accessToken }
    })
  } catch (err) {
    console.error('Register error:', err.message)
    res.status(500).json({ success: false, error: 'Registration failed' })
  }
})

// POST /api/auth/login
router.post('/login', validateBody(loginSchema), async (req, res) => {
  const { email, password } = req.body

  try {
    const result = await pool.query(
      'SELECT * FROM users WHERE email = $1 AND is_active = TRUE',
      [email]
    )

    if (result.rows.length === 0) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' })
    }

    const user = result.rows[0]
    const isValid = await bcrypt.compare(password, user.password_hash)

    if (!isValid) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' })
    }

    await pool.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id])

    const { accessToken } = generateTokens(user)

    res.json({
      success: true,
      data: {
        user: { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
        accessToken
      }
    })
  } catch (err) {
    console.error('Login error:', err.message)
    res.status(500).json({ success: false, error: 'Login failed' })
  }
})

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  res.json({ success: true, message: 'Logged out' })
})

module.exports = router
