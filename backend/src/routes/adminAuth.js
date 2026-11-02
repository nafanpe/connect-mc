import express from 'express'
import crypto from 'crypto'
import rateLimit from 'express-rate-limit'
import QRCode from 'qrcode'
import pool from '../db.js'
import {
    requireAdmin,
    requireAdminSession,
    requireFreshAdminSession,
    writeAudit,
    FRESH_SESSION_MINUTES,
} from '../middleware/admin.js'
import {
    generateTotpSecret,
    totpUri,
    verifyTotp,
    encryptSecret,
    decryptSecret,
    generateRecoveryCodes,
    hashRecoveryCode,
    hashToken,
    hashIp,
} from '../lib/adminSecurity.js'
import { sendAdminAlert } from '../lib/adminAlerts.js'

const router = express.Router()

const SESSION_MINUTES = 30
const LOCKOUT_MINUTES = 15
const MAX_FAILED_ATTEMPTS = 5

// The DB lockout is authoritative; this is a cheap first line of defence.
const stepUpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id || 'admin',
    message: { error: "Too many verification attempts. Try again in 15 minutes.", code: "too_many_attempts" },
})

const twoFactorLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 12,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id || 'admin',
    message: { error: "Too many two-factor requests. Try again in 15 minutes.", code: "too_many_attempts" },
})

function lockedSeconds(lockedUntil) {
    if (!lockedUntil) return 0
    return Math.max(0, Math.ceil((new Date(lockedUntil).getTime() - Date.now()) / 1000))
}

function userAgent(req) {
    return String(req.get('user-agent') || '').slice(0, 500)
}

// ─── Admin identity / two-factor status ───────────────────────────────────────
router.get('/me', requireAdmin, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT enabled_at, locked_until, recovery_codes
            FROM admin_totp
            WHERE user_id = $1
        `, [req.user.id])

        const totp = result.rows[0]

        res.json({
            user: {
                id: req.user.id,
                name: req.user.name,
                email: req.user.email,
                role: req.user.role,
                email_verified: req.user.email_verified,
                provider: req.user.provider,
            },
            two_factor_enabled: Boolean(totp?.enabled_at),
            two_factor_enabled_at: totp?.enabled_at || null,
            locked_until: totp?.locked_until || null,
            recovery_codes_remaining: Array.isArray(totp?.recovery_codes) ? totp.recovery_codes.length : 0,
            session_minutes: SESSION_MINUTES,
            fresh_minutes: FRESH_SESSION_MINUTES,
        })
    } catch (error) {
        console.error('Admin /me failed:', error.message)
        res.status(500).json({ error: "Failed to load the admin account." })
    }
})

// ─── First-time TOTP enrollment ────────────────────────────────────────────────
router.post('/2fa/setup', requireAdmin, twoFactorLimiter, async (req, res) => {
    try {
        const existing = await pool.query(
            'SELECT enabled_at FROM admin_totp WHERE user_id = $1',
            [req.user.id]
        )

        if (existing.rows[0]?.enabled_at) {
            return res.status(409).json({
                error: "Two-factor authentication is already enabled.",
                code: "two_factor_already_enabled",
            })
        }

        const secret = generateTotpSecret()
        const uri = totpUri(secret, req.user.email)
        const qr = await QRCode.toDataURL(uri, {
            margin: 1,
            width: 260,
            color: { dark: '#0b0d0f', light: '#ffffff' },
        })

        await pool.query(`
            INSERT INTO admin_totp (user_id, secret_enc, enabled_at, recovery_codes, updated_at)
            VALUES ($1, $2, NULL, '[]'::jsonb, now())
            ON CONFLICT (user_id) DO UPDATE
              SET secret_enc = EXCLUDED.secret_enc,
                  enabled_at = NULL,
                  last_used_step = NULL,
                  failed_attempts = 0,
                  locked_until = NULL,
                  recovery_codes = '[]'::jsonb,
                  updated_at = now()
        `, [req.user.id, encryptSecret(secret)])

        await writeAudit(req, 'admin_2fa_setup_started', 'user', req.user.id)

        res.json({ secret, otpauth: uri, qr })
    } catch (error) {
        console.error('Admin 2FA setup failed:', error.message)
        res.status(500).json({ error: "Failed to start two-factor setup." })
    }
})

router.post('/2fa/enable', requireAdmin, twoFactorLimiter, async (req, res) => {
    const code = String(req.body?.code || '').trim()

    try {
        const result = await pool.query(
            'SELECT secret_enc, enabled_at FROM admin_totp WHERE user_id = $1',
            [req.user.id]
        )
        const record = result.rows[0]

        if (!record) {
            return res.status(409).json({ error: "Start two-factor setup first.", code: "two_factor_not_started" })
        }
        if (record.enabled_at) {
            return res.status(409).json({ error: "Two-factor authentication is already enabled.", code: "two_factor_already_enabled" })
        }

        const step = verifyTotp(decryptSecret(record.secret_enc), code)
        if (step == null) {
            return res.status(401).json({ error: "That code is not valid. Check your authenticator app and try again.", code: "invalid_totp" })
        }

        const recoveryCodes = generateRecoveryCodes()
        const hashedCodes = recoveryCodes.map(hashRecoveryCode)

        const updated = await pool.query(`
            UPDATE admin_totp
            SET enabled_at = now(),
                last_used_step = $1,
                failed_attempts = 0,
                locked_until = NULL,
                recovery_codes = $2,
                updated_at = now()
            WHERE user_id = $3 AND enabled_at IS NULL
        `, [step, JSON.stringify(hashedCodes), req.user.id])

        if (updated.rowCount === 0) {
            return res.status(409).json({ error: "Two-factor authentication is already enabled.", code: "two_factor_already_enabled" })
        }

        await writeAudit(req, 'admin_2fa_enabled', 'user', req.user.id)
        sendAdminAlert(
            'Two-factor authentication enabled',
            `TOTP was enabled for ${req.user.email}.\nIf this was not you, revoke all admin sessions immediately.`
        )

        res.json({
            message: "Two-factor authentication enabled.",
            recovery_codes: recoveryCodes,
        })
    } catch (error) {
        console.error('Admin 2FA enable failed:', error.message)
        res.status(500).json({ error: "Failed to enable two-factor authentication." })
    }
})

// ─── Step-up: issue a short-lived admin session ───────────────────────────────
router.post('/step-up', requireAdmin, stepUpLimiter, async (req, res) => {
    const code = String(req.body?.code || '').trim()
    if (!code) {
        return res.status(400).json({ error: "Enter your authenticator code.", code: "code_required" })
    }

    const client = await pool.connect()

    try {
        await client.query('BEGIN')

        const result = await client.query(`
            SELECT secret_enc, enabled_at, last_used_step, failed_attempts,
                   locked_until, recovery_codes
            FROM admin_totp
            WHERE user_id = $1
            FOR UPDATE
        `, [req.user.id])

        const record = result.rows[0]

        if (!record?.enabled_at) {
            await client.query('ROLLBACK')
            return res.status(409).json({
                error: "Set up two-factor authentication before continuing.",
                code: "two_factor_not_enabled",
            })
        }

        const waitSeconds = lockedSeconds(record.locked_until)
        if (waitSeconds > 0) {
            await client.query('ROLLBACK')
            return res.status(429).json({
                error: `Too many failed attempts. Try again in ${Math.ceil(waitSeconds / 60)} minute(s).`,
                code: "totp_locked",
                retry_after_seconds: waitSeconds,
            })
        }

        const recoveryCodes = Array.isArray(record.recovery_codes) ? record.recovery_codes : []
        const isSixDigitCode = /^\d{6}$/.test(code)
        let matchedStep = null
        let usedRecoveryCode = false
        let nextRecoveryCodes = recoveryCodes
        let failureReason = 'invalid_code'

        if (isSixDigitCode) {
            matchedStep = verifyTotp(decryptSecret(record.secret_enc), code)

            if (matchedStep != null && record.last_used_step != null && matchedStep <= Number(record.last_used_step)) {
                matchedStep = null
                failureReason = 'replayed_code'
            }
        } else {
            const hashed = hashRecoveryCode(code)
            const index = recoveryCodes.indexOf(hashed)
            if (index !== -1) {
                usedRecoveryCode = true
                nextRecoveryCodes = recoveryCodes.filter((_, i) => i !== index)
            }
        }

        if (matchedStep == null && !usedRecoveryCode) {
            const attempts = Number(record.failed_attempts) + 1
            const shouldLock = attempts >= MAX_FAILED_ATTEMPTS
            const lockedUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000) : null

            await client.query(`
                UPDATE admin_totp
                SET failed_attempts = $1,
                    locked_until = $2,
                    updated_at = now()
                WHERE user_id = $3
            `, [shouldLock ? 0 : attempts, lockedUntil, req.user.id])

            await client.query('COMMIT')

            await writeAudit(req, 'admin_step_up_failed', 'user', req.user.id, null, {
                reason: failureReason,
                locked: shouldLock,
            })

            if (shouldLock) {
                sendAdminAlert(
                    'Admin step-up locked',
                    `Five failed two-factor attempts were made for ${req.user.email}. The account is locked for ${LOCKOUT_MINUTES} minutes.`
                )
            }

            return res.status(shouldLock ? 429 : 401).json({
                error: shouldLock
                    ? `Too many failed attempts. Try again in ${LOCKOUT_MINUTES} minutes.`
                    : "Invalid verification code.",
                code: shouldLock ? "totp_locked" : "invalid_totp",
                attempts_remaining: shouldLock ? 0 : MAX_FAILED_ATTEMPTS - attempts,
                retry_after_seconds: shouldLock ? LOCKOUT_MINUTES * 60 : undefined,
            })
        }

        const expiresAt = new Date(Date.now() + SESSION_MINUTES * 60 * 1000)
        const sessionToken = cryptoRandomToken()

        const updated = await client.query(`
            UPDATE admin_totp
            SET failed_attempts = 0,
                locked_until = NULL,
                last_used_step = COALESCE($1, last_used_step),
                recovery_codes = $2,
                updated_at = now()
            WHERE user_id = $3
            RETURNING recovery_codes
        `, [matchedStep, JSON.stringify(nextRecoveryCodes), req.user.id])

        // Keep the session table tidy without needing a separate cron job.
        await client.query('DELETE FROM admin_sessions WHERE expires_at < now() - interval \'1 day\'')

        const inserted = await client.query(`
            INSERT INTO admin_sessions
                (user_id, token_hash, expires_at, ip_hash, user_agent)
            VALUES ($1, $2, $3, $4, $5)
            RETURNING id, created_at, expires_at
        `, [
            req.user.id,
            hashToken(sessionToken),
            expiresAt,
            hashIp(req.ip),
            userAgent(req),
        ])

        await client.query('COMMIT')

        const session = inserted.rows[0]
        const freshUntil = new Date(new Date(session.created_at).getTime() + FRESH_SESSION_MINUTES * 60 * 1000)

        await writeAudit(req, 'admin_step_up_success', 'user', req.user.id, null, {
            session_id: session.id,
            used_recovery_code: usedRecoveryCode,
        })

        sendAdminAlert(
            'Admin step-up succeeded',
            `A new admin session was created for ${req.user.email}.\nIP hash: ${hashIp(req.ip).slice(0, 16)}...\nBrowser: ${userAgent(req) || 'unknown'}\n\nIf this was not you, revoke sessions in the admin Security page.`
        )

        res.json({
            token: sessionToken,
            session: {
                id: session.id,
                created_at: session.created_at,
                expires_at: session.expires_at,
                fresh_until: freshUntil,
                used_recovery_code: usedRecoveryCode,
            },
            recovery_codes_remaining: updated.rows[0]?.recovery_codes?.length || 0,
        })
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        console.error('Admin step-up failed:', error.message)
        res.status(500).json({ error: "Failed to verify the authenticator code." })
    } finally {
        client.release()
    }
})

// ─── Session management ──────────────────────────────────────────────────────
router.get('/sessions', requireAdmin, requireAdminSession, async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT id, created_at, expires_at, last_used_at, ip_hash, user_agent
            FROM admin_sessions
            WHERE user_id = $1
              AND revoked_at IS NULL
              AND expires_at > now()
            ORDER BY last_used_at DESC
        `, [req.user.id])

        res.json({
            sessions: result.rows.map((session) => ({
                id: session.id,
                created_at: session.created_at,
                expires_at: session.expires_at,
                last_used_at: session.last_used_at,
                ip_hash: session.ip_hash ? `${session.ip_hash.slice(0, 12)}...` : null,
                user_agent: session.user_agent,
                current: session.id === req.adminSession.id,
            })),
        })
    } catch (error) {
        console.error('Admin sessions list failed:', error.message)
        res.status(500).json({ error: "Failed to load admin sessions." })
    }
})

router.post('/sessions/revoke-others', requireAdmin, requireAdminSession, requireFreshAdminSession, async (req, res) => {
    try {
        const result = await pool.query(`
            UPDATE admin_sessions
            SET revoked_at = now()
            WHERE user_id = $1
              AND id <> $2
              AND revoked_at IS NULL
              AND expires_at > now()
        `, [req.user.id, req.adminSession.id])

        await writeAudit(req, 'admin_sessions_revoked_others', 'user', req.user.id, null, {
            revoked_count: result.rowCount,
        })
        sendAdminAlert(
            'Other admin sessions revoked',
            `${result.rowCount} other admin session(s) were revoked for ${req.user.email}.`
        )

        res.json({ message: "Other admin sessions revoked.", revoked: result.rowCount })
    } catch (error) {
        console.error('Admin revoke sessions failed:', error.message)
        res.status(500).json({ error: "Failed to revoke admin sessions." })
    }
})

router.delete('/sessions/:id', requireAdmin, requireAdminSession, requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return res.status(400).json({ error: "Invalid session id." })
    }

    try {
        const result = await pool.query(`
            UPDATE admin_sessions
            SET revoked_at = now()
            WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
            RETURNING id
        `, [id, req.user.id])

        if (result.rowCount === 0) {
            return res.status(404).json({ error: "Admin session not found." })
        }

        await writeAudit(req, 'admin_session_revoked', 'admin_session', id)
        res.json({ message: "Admin session revoked." })
    } catch (error) {
        console.error('Admin session revoke failed:', error.message)
        res.status(500).json({ error: "Failed to revoke the admin session." })
    }
})

router.post('/logout', requireAdmin, requireAdminSession, async (req, res) => {
    try {
        await pool.query(
            'UPDATE admin_sessions SET revoked_at = now() WHERE id = $1',
            [req.adminSession.id]
        )
        await writeAudit(req, 'admin_logout', 'admin_session', req.adminSession.id)
        res.json({ message: "Signed out of the admin session." })
    } catch (error) {
        console.error('Admin logout failed:', error.message)
        res.status(500).json({ error: "Failed to sign out." })
    }
})

// ─── Recovery codes ──────────────────────────────────────────────────────────
router.post('/2fa/recovery-codes', requireAdmin, requireAdminSession, requireFreshAdminSession, twoFactorLimiter, async (req, res) => {
    try {
        const recoveryCodes = generateRecoveryCodes()
        const hashedCodes = recoveryCodes.map(hashRecoveryCode)

        const result = await pool.query(`
            UPDATE admin_totp
            SET recovery_codes = $1, updated_at = now()
            WHERE user_id = $2 AND enabled_at IS NOT NULL
            RETURNING user_id
        `, [JSON.stringify(hashedCodes), req.user.id])

        if (result.rowCount === 0) {
            return res.status(409).json({ error: "Two-factor authentication is not enabled.", code: "two_factor_not_enabled" })
        }

        await writeAudit(req, 'admin_recovery_codes_regenerated', 'user', req.user.id)
        sendAdminAlert(
            'Recovery codes regenerated',
            `New admin recovery codes were generated for ${req.user.email}. The previous codes no longer work.`
        )

        res.json({ recovery_codes: recoveryCodes })
    } catch (error) {
        console.error('Admin recovery code regeneration failed:', error.message)
        res.status(500).json({ error: "Failed to generate recovery codes." })
    }
})

function cryptoRandomToken() {
    // 256 bits of entropy. Only the SHA-256 hash is stored in the database.
    return crypto.randomBytes(32).toString('hex')
}

export default router
