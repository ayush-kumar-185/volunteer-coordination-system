/**
 * Express middleware that validates req.body against a Zod schema.
 */
const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    const firstIssue = result.error.issues?.[0]
    const message = firstIssue
      ? `${firstIssue.path.join('.') || 'body'}: ${firstIssue.message}`
      : 'Invalid request body'
    return res.status(400).json({
      success: false,
      error: message,
      details: result.error.issues
    })
  }
  req.body = result.data
  next()
}

module.exports = { validateBody }

