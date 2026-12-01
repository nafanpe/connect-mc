import express from 'express'
import pool from '../db.js'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import rateLimit from 'express-rate-limit'
import { createRequire } from 'module'
import { promises as dns } from 'dns'
import crypto from 'crypto'
import { Resend } from 'resend'
import dotenv from 'dotenv'
dotenv.config()

const require = createRequire(import.meta.url)
const disposableDomains = new Set(require('disposable-email-domains'))
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null

const router = express.Router()

// ─── Rate limiters ────────────────────────────────────────────────────────────
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 3,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many accounts created from this network. Try again in an hour." }
})

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many login attempts. Try again in 15 minutes." }
})

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function hasMxRecord(domain) {
    try {
        const records = await dns.resolveMx(domain)
        return records && records.length > 0
    } catch {
        return false
    }
}

function generateToken() {
    return crypto.randomBytes(32).toString('hex')
}

async function sendVerificationEmail(email, token) {
    if (!resend) {
        console.warn('RESEND_API_KEY is not set; skipping verification email')
        return
    }
    const verifyUrl = `${process.env.FRONTEND_URL || 'https://www.connectmc.in'}/verify-email?token=${token}`
    await resend.emails.send({
        from: 'ConnectMC <noreply@connectmc.in>',
        to: email,
        subject: 'Verify your ConnectMC account',
        html: `
            <div style="font-family: monospace; background: #121316; color: #e3e2e7; padding: 32px; border-radius: 8px; max-width: 480px;">
                <h2 style="color: #3ca44a; margin-top: 0;">ConnectMC Email Verification</h2>
                <p>Thanks for registering! Click the button below to verify your email and unlock voting.</p>
                <a href="${verifyUrl}" style="display: inline-block; background: #3ca44a; color: #00320b; font-weight: bold; padding: 12px 24px; border-radius: 4px; text-decoration: none; margin: 16px 0;">
                    Verify My Email
                </a>
                <p style="color: #9ca3af; font-size: 12px;">This link expires in 24 hours. If you did not register on ConnectMC, ignore this email.</p>
            </div>
        `
    })
}

// REGISTER DISABLED — route kept but disabled, using Google OAuth only
// ─── Register ─────────────────────────────────────────────────────────────────
// router.post('/register', registerLimiter, async (req, res) => {
//     const { name, email, password } = req.body
//
//     if (!name || !email || !password) {
//         return res.status(400).json({ error: "All fields are required." })
//     }
//
//     const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
//     if (!emailRegex.test(email)) {
//         return res.status(400).json({ error: "Invalid email format." })
//     }
//
//     const emailDomain = email.split('@')[1].toLowerCase()
//
//     // Block disposable email domains
//     if (disposableDomains.has(emailDomain)) {
//         return res.status(400).json({ error: "Temporary or disposable email addresses are not allowed. Please use a real email." })
//     }
//
//     // MX record check — does this domain actually receive email?
//     const domainHasMx = await hasMxRecord(emailDomain)
//     if (!domainHasMx) {
//         return res.status(400).json({ error: "That email domain does not appear to be valid. Please use a real email address." })
//     }
//
//     try {
//         const saltRounds = 10
//         const hashedPassword = await bcrypt.hash(password, saltRounds)
//         const verificationToken = generateToken()
//         const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
//
//         const newUser = await pool.query(`
//             INSERT INTO users (name, email, password_hash, verification_token, verification_token_expires)
//             VALUES ($1, $2, $3, $4, $5)
//             RETURNING id, name, email, created_at`,
//             [name, email, hashedPassword, verificationToken, tokenExpires]
//         )
//
//         // Send verification email in background
//         sendVerificationEmail(email, verificationToken).catch(err =>
//             console.error('Verification email failed:', err)
//         )
//
//         res.status(201).json({
//             user: newUser.rows[0],
//             message: "Account created! Please check your email to verify your account before voting."
//         })
//
//     } catch (error) {
//         console.error("Registration failed:", error)
//         if (error.code === '23505') {
//             return res.status(400).json({ error: "Email already exists." })
//         }
//         res.status(500).json({ error: "Failed to register user." })
//     }
// })

// EMAIL VERIFICATION DISABLED — routes below are kept but disabled
// ─── Verify Email ─────────────────────────────────────────────────────────────
// router.get('/verify/:token', async (req, res) => {
//     const { token } = req.params
//     try {
//         const result = await pool.query(`
//             UPDATE users
//             SET email_verified = true, verification_token = NULL, verification_token_expires = NULL
//             WHERE verification_token = $1
//               AND verification_token_expires > now()
//             RETURNING id, email
//         `, [token])
//
//         if (result.rowCount === 0) {
//             return res.status(400).json({ error: "Invalid or expired verification link." })
//         }
//
//         res.redirect(`${process.env.FRONTEND_URL || 'https://www.connectmc.in'}/login?verified=1`)
//     } catch (error) {
//         console.error("Verification error:", error)
//         res.status(500).json({ error: "Verification failed." })
//     }
// })

// ─── Resend verification email ────────────────────────────────────────────────
// router.post('/resend-verification', loginLimiter, async (req, res) => {
//     const { email } = req.body
//     if (!email) return res.status(400).json({ error: "Email is required." })
//
//     try {
//         const userResult = await pool.query(
//             'SELECT id, email_verified FROM users WHERE email = $1', [email]
//         )
//         if (userResult.rows.length === 0) {
//             return res.json({ message: "If that email exists and is unverified, a new link has been sent." })
//         }
//         const user = userResult.rows[0]
//         if (user.email_verified) {
//             return res.json({ message: "This account is already verified." })
//         }
//
//         const newToken = generateToken()
//         const newExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000)
//         await pool.query(
//             'UPDATE users SET verification_token = $1, verification_token_expires = $2 WHERE email = $3',
//             [newToken, newExpiry, email]
//         )
//         sendVerificationEmail(email, newToken).catch(err =>
//             console.error('Resend verification email failed:', err)
//         )
//         res.json({ message: "If that email exists and is unverified, a new link has been sent." })
//     } catch (error) {
//         res.status(500).json({ error: "Failed to resend verification." })
//     }
// })

// ─── Login ────────────────────────────────────────────────────────────────────
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { email, password } = req.body
        if (!email || !password) {
            return res.status(400).json({ error: "All fields are required." })
        }

        const result = await pool.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email])
        if (result.rows.length === 0) {
            return res.status(401).json({ error: "Invalid email or password" })
        }
        const user = result.rows[0]

        // Admin accounts are OAuth-only. Even a correct password must not
        // produce an admin-capable token.
        if (user.role === 'admin') {
            return res.status(403).json({
                error: "Admin accounts must sign in with Google or Discord.",
                code: "admin_oauth_only",
            })
        }

        if (user.suspended_at) {
            return res.status(403).json({
                error: "This account is suspended.",
                code: "account_suspended",
                reason: user.suspended_reason || null,
            })
        }

        // Block login if no password (Google/Discord OAuth user)
        if (!user.password_hash) {
            return res.status(400).json({ error: "This account uses Google or Discord sign-in. Please sign in with Google or Discord." })
        }

        const isValidPassword = await bcrypt.compare(password, user.password_hash)
        if (!isValidPassword) {
            return res.status(401).json({ error: "Invalid email or password" })
        }

        await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])

        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                email_verified: user.email_verified,
                role: user.role,
                provider: 'password',
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        )

        res.json({
            token,
            user: { id: user.id, name: user.name, email: user.email, email_verified: user.email_verified }
        })

    } catch (error) {
        console.error("Login error:", error)
        res.status(500).json({ error: "Failed to log in." })
    }
})

// ─── Google OAuth ─────────────────────────────────────────────────────────────
// Work in local dev and production: use explicit env URLs when available,
// otherwise fall back to the host the request came in on.
function getBackendUrl(req) {
    const url = process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`
    return url.replace(/\/+$/, '')
}

function getFrontendUrl() {
    return (process.env.FRONTEND_URL || 'https://www.connectmc.in').replace(/\/+$/, '')
}

/**
 * Discord's mobile app runs OAuth in an embedded browser and treats a 3xx
 * response from the callback as a closed window ("authorization cancelled").
 * Returning a 200 page that navigates itself keeps the flow alive there,
 * while regular browsers still land on the same page instantly.
 */
function completeOAuth(res, url) {
    const escaped = url
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')

    // The URL carries the session token, so it must never be cached or leaked
    // through a Referer header.
    res.set('Cache-Control', 'no-store')
    res.status(200).type('html').send(`<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<meta http-equiv="refresh" content="0;url=${escaped}">
<title>Signing you in...</title>
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#121316;color:#e3e2e7;font-family:system-ui,sans-serif}
a{color:#3ca44a}
</style>
</head>
<body>
<p>Signing you in... <a href="${escaped}">Continue</a></p>
<script>window.location.replace(${JSON.stringify(url)})</script>
</body>
</html>`)
}

router.get('/google', (req, res) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        return res.status(500).json({
            error: 'Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend/.env.'
        })
    }

    const params = new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID,
        redirect_uri: `${getBackendUrl(req)}/api/auth/google/callback`,
        response_type: 'code',
        scope: 'openid email profile',
        access_type: 'offline',
        prompt: 'select_account'
    })
    res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`)
})

router.get('/google/callback', async (req, res) => {
    const { code } = req.query
    const FRONTEND_URL = getFrontendUrl()
    const BACKEND_URL = getBackendUrl(req)

    if (!code) {
        return res.redirect(`${FRONTEND_URL}/login?error=google_cancelled`)
    }

    try {
        // Exchange code for tokens
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                code,
                client_id: process.env.GOOGLE_CLIENT_ID,
                client_secret: process.env.GOOGLE_CLIENT_SECRET,
                redirect_uri: `${BACKEND_URL}/api/auth/google/callback`,
                grant_type: 'authorization_code'
            })
        })
        const tokenData = await tokenRes.json()

        if (!tokenData.access_token) {
            console.error('Google token exchange failed:', tokenData?.error || 'unknown error')
            return res.redirect(`${FRONTEND_URL}/login?error=google_failed`)
        }

        // Get user info from Google
        const userRes = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` }
        })
        const googleUser = await userRes.json()

        // Upsert user — create if not exists, update google_id if exists
        const upsertResult = await pool.query(`
            INSERT INTO users (name, email, google_id, email_verified)
            VALUES ($1, $2, $3, true)
            ON CONFLICT (email) DO UPDATE
              SET google_id = EXCLUDED.google_id,
                  email_verified = true
            RETURNING id, name, email, email_verified, role, suspended_at, suspended_reason
        `, [googleUser.name, googleUser.email, googleUser.id])

        const user = upsertResult.rows[0]

        if (user.suspended_at) {
            return res.redirect(`${FRONTEND_URL}/login?error=account_suspended`)
        }

        await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])

        const jwtToken = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                email_verified: true,
                role: user.role,
                provider: 'google',
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        )

        res.redirect(`${FRONTEND_URL}/login?token=${jwtToken}&name=${encodeURIComponent(user.name)}&provider=google`)

    } catch (error) {
        console.error("Google OAuth error:", error)
        res.redirect(`${FRONTEND_URL}/login?error=google_failed`)
    }
})

// ─── Discord OAuth ────────────────────────────────────────────────────────────
function getDiscordRedirectUri(req) {
    return `${getBackendUrl(req)}/api/auth/discord/callback`
}

router.get('/discord', (req, res) => {
    if (!process.env.DISCORD_CLIENT_ID || !process.env.DISCORD_CLIENT_SECRET) {
        return res.status(500).json({
            error: 'Discord OAuth is not configured on this server. Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in backend/.env.'
        })
    }

    const params = new URLSearchParams({
        client_id: process.env.DISCORD_CLIENT_ID,
        redirect_uri: getDiscordRedirectUri(req),
        response_type: 'code',
        scope: 'identify email',
    })
    res.redirect(`https://discord.com/oauth2/authorize?${params}`)
})

router.get('/discord/callback', async (req, res) => {
    const FRONTEND_URL = getFrontendUrl()
    const { code, error: oauthError } = req.query

    if (oauthError) {
        return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_cancelled`)
    }
    if (!code) {
        return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_failed`)
    }

    try {
        // Exchange the authorization code for an access token
        const tokenRes = await fetch('https://discord.com/api/oauth2/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                client_id: process.env.DISCORD_CLIENT_ID,
                client_secret: process.env.DISCORD_CLIENT_SECRET,
                grant_type: 'authorization_code',
                code,
                redirect_uri: getDiscordRedirectUri(req),
            })
        })
        const tokenData = await tokenRes.json()

        if (!tokenData.access_token) {
            console.error('Discord token exchange failed:', tokenData?.error || 'unknown error')
            return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_failed`)
        }

        // Fetch the Discord profile
        const userRes = await fetch('https://discord.com/api/users/@me', {
            headers: { Authorization: `Bearer ${tokenData.access_token}` }
        })
        const discordUser = await userRes.json()

        if (!discordUser.id) {
            console.error('Discord user lookup failed:', discordUser)
            return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_failed`)
        }

        // Discord returns email only when it is present and the email scope was approved.
        if (!discordUser.email) {
            return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_no_email`)
        }

        const email = discordUser.email.trim().toLowerCase()
        const displayName = discordUser.global_name || discordUser.username || 'Discord User'
        const isVerified = discordUser.verified === true

        // Returning Discord user: keep their Connect MC name/email, just refresh verification.
        const existing = await pool.query(
            'SELECT id FROM users WHERE discord_id = $1',
            [discordUser.id]
        )

        // Never auto-link an unverified Discord email to an existing Connect MC account.
        if (existing.rows.length === 0 && !isVerified) {
            return completeOAuth(res, `${FRONTEND_URL}/login?error=discord_unverified`)
        }

        let user
        if (existing.rows.length > 0) {
            const updated = await pool.query(`
                UPDATE users
                SET email_verified = COALESCE(email_verified, false) OR $1
                WHERE discord_id = $2
                RETURNING id, name, email, email_verified, role, suspended_at, suspended_reason
            `, [isVerified, discordUser.id])
            user = updated.rows[0]
        } else {
            // Link to an existing account with the same email (e.g. Google) or create a new user.
            const upsertResult = await pool.query(`
                INSERT INTO users (name, email, discord_id, email_verified)
                VALUES ($1, $2, $3, $4)
                ON CONFLICT (email) DO UPDATE
                  SET discord_id = EXCLUDED.discord_id,
                      email_verified = users.email_verified OR EXCLUDED.email_verified
                RETURNING id, name, email, email_verified, role, suspended_at, suspended_reason
            `, [displayName, email, discordUser.id, isVerified])
            user = upsertResult.rows[0]
        }

        if (user.suspended_at) {
            return completeOAuth(res, `${FRONTEND_URL}/login?error=account_suspended`)
        }

        await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [user.id])

        const jwtToken = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                email_verified: user.email_verified,
                role: user.role,
                provider: 'discord',
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        )

        completeOAuth(res, `${FRONTEND_URL}/login?token=${jwtToken}&name=${encodeURIComponent(user.name)}&provider=discord`)

    } catch (err) {
        console.error("Discord OAuth error:", err)
        completeOAuth(res, `${FRONTEND_URL}/login?error=discord_failed`)
    }
})

export default router
