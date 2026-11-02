import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
import pool from '../db.js'

dotenv.config()

/**
 * Verifies the JWT and then re-reads the user from the database.
 *
 * The database lookup is deliberate: role changes, suspensions and deleted
 * accounts must take effect immediately, even for tokens issued up to 7 days
 * ago. The JWT only proves who the token was issued to, never what they may do.
 */
const authenticate = async (req, res, next) => {
    const authHeader = req.headers.authorization
    if (!authHeader) {
        return res.status(401).json({ error: "Access denied. Please login or register." })
    }

    const token = authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : authHeader.trim()

    let decoded
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
        return res.status(401).json({ error: "Invalid or expired token." })
    }

    try {
        const result = await pool.query(`
            SELECT id, name, email, email_verified, role, suspended_at, suspended_reason
            FROM users
            WHERE id = $1
        `, [decoded.id])

        if (result.rows.length === 0) {
            return res.status(401).json({ error: "This account no longer exists." })
        }

        const user = result.rows[0]

        if (user.suspended_at) {
            return res.status(403).json({
                error: "This account is suspended.",
                code: "account_suspended",
                reason: user.suspended_reason || null,
            })
        }

        req.user = {
            ...decoded,
            ...user,
            provider: decoded.provider || 'password',
        }

        next()
    } catch (error) {
        console.error('Auth database check failed:', error.message)
        res.status(500).json({ error: "Failed to verify your session." })
    }
}

export default authenticate
