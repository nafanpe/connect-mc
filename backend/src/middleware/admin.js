import authenticate from './auth.js'
import pool from '../db.js'
import { hashToken, hashIp } from '../lib/adminSecurity.js'

const ADMIN_PROVIDERS = new Set(['google', 'discord'])
const FRESH_SESSION_MINUTES = 10

/**
 * Gate 1: a valid user JWT for an account that is currently an admin.
 * Admin access is OAuth-only; password-issued tokens are rejected.
 */
export function requireAdmin(req, res, next) {
    authenticate(req, res, () => {
        try {
            if (req.user.role !== 'admin') {
                return res.status(403).json({
                    error: "Admin access is required.",
                    code: "admin_required",
                })
            }

            if (!ADMIN_PROVIDERS.has(req.user.provider)) {
                return res.status(403).json({
                    error: "Admin access requires Google or Discord sign-in.",
                    code: "admin_oauth_only",
                })
            }

            if (!req.user.email_verified) {
                return res.status(403).json({
                    error: "The admin email address must be verified.",
                    code: "admin_email_unverified",
                })
            }

            next()
        } catch (error) {
            console.error('Admin authorization failed:', error.message)
            res.status(500).json({ error: "Failed to verify admin access." })
        }
    })
}

/**
 * Gate 2: a short-lived, DB-backed admin session created by a TOTP step-up.
 * Tokens are sent in X-Admin-Token and only their SHA-256 hash is stored.
 */
export async function requireAdminSession(req, res, next) {
    const token = req.headers['x-admin-token']

    if (!token || typeof token !== 'string' || token.length < 32) {
        return res.status(401).json({
            error: "Please complete two-step verification.",
            code: "admin_session_required",
        })
    }

    try {
        const result = await pool.query(`
            SELECT s.id, s.user_id, s.created_at, s.expires_at, s.last_used_at,
                   s.ip_hash, s.user_agent, s.revoked_at,
                   u.role, u.email_verified, u.suspended_at
            FROM admin_sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = $1
        `, [hashToken(token)])

        const session = result.rows[0]

        if (!session || session.revoked_at || new Date(session.expires_at) <= new Date()) {
            return res.status(401).json({
                error: "Your admin session has expired. Verify again to continue.",
                code: "admin_session_expired",
            })
        }

        if (
            session.user_id !== req.user.id ||
            session.role !== 'admin' ||
            !session.email_verified ||
            session.suspended_at
        ) {
            return res.status(403).json({
                error: "This admin session is no longer valid.",
                code: "admin_session_invalid",
            })
        }

        await pool.query(
            'UPDATE admin_sessions SET last_used_at = now() WHERE id = $1',
            [session.id]
        )

        req.adminSession = {
            ...session,
            fresh: Date.now() - new Date(session.created_at).getTime() < FRESH_SESSION_MINUTES * 60 * 1000,
        }

        next()
    } catch (error) {
        console.error('Admin session check failed:', error.message)
        res.status(500).json({ error: "Failed to verify the admin session." })
    }
}

/** Destructive actions need a step-up in the last 10 minutes. */
export function requireFreshAdminSession(req, res, next) {
    if (!req.adminSession?.fresh) {
        return res.status(403).json({
            error: "Confirm your identity again before making this change.",
            code: "step_up_required",
        })
    }

    next()
}

/**
 * Append-only audit entry. Failures are logged, never allowed to break the
 * actual operation after it has already happened.
 */
export async function writeAudit(req, action, targetType = null, targetId = null, before = null, after = null) {
    try {
        await pool.query(`
            INSERT INTO admin_audit_log
                (admin_user_id, action, target_type, target_id, before, after, ip_hash, user_agent)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        `, [
            req.user?.id || null,
            action,
            targetType,
            targetId != null ? String(targetId) : null,
            before,
            after,
            hashIp(req.ip),
            String(req.get('user-agent') || '').slice(0, 500),
        ])
    } catch (error) {
        console.error('Admin audit log write failed:', error.message)
    }
}

export { FRESH_SESSION_MINUTES }
