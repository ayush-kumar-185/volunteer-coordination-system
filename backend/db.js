const { Pool } = require('pg')
require('dotenv').config()

const rawUrl = process.env.DATABASE_URL || ''
const connectionString =
  rawUrl.includes('sslmode=require') && !rawUrl.includes('uselibpqcompat=')
    ? rawUrl.replace('sslmode=require', 'uselibpqcompat=true&sslmode=require')
    : rawUrl

const pool = new Pool({
  connectionString,
  ssl: { rejectUnauthorized: false }
})

pool.connect((err, client, release) => {
  if (err) {
    console.error('Database connection failed:', err.message)
    return
  }
  release()
  console.log('Database connected successfully')
})

module.exports = pool
