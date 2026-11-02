import express from 'express'
import crypto from 'crypto'
import rateLimit from 'express-rate-limit'
import pool from '../db.js'

const router = express.Router()

const EVENT_TYPES = new Set([
    'view',
    'card_click',
    'ip_copy',
    'discord_click',
    'website_click',
    'youtube_click',
])

// How long before the same visitor can record the same event again.
// Keeps refreshes and multi-tab browsing from inflating the numbers.
const DEDUPE_WINDOWS = {
    view: '30 minutes',
    card_click: '10 minutes',
    ip_copy: '10 minutes',
    discord_click: '10 minutes',
    website_click: '10 minutes',
    youtube_click: '10 minutes',
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

// Link previews, crawlers and automation should never count as players.
const BOT_RE = /bot|crawl|spider|slurp|headless|phantom|puppeteer|playwright|lighthouse|preview|facebookexternalhit|slackbot|discordbot|telegrambot|whatsapp|pinterest|embedly|validator/i

// The global API limiter is intentionally strict (100 requests / 15 min).
// Tracking adds a request per click, so it gets its own higher bucket and is
// mounted before the global limiter in server.js.
const trackLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many tracking requests." },
})

router.post('/:id', trackLimiter, async (req, res) => {
    try {
        const type = typeof req.query.type === 'string' ? req.query.type : ''
        const serverId = req.params.id
        const userAgent = req.get('user-agent') || ''

        if (!EVENT_TYPES.has(type) || !UUID_RE.test(serverId) || !userAgent || BOT_RE.test(userAgent)) {
            return res.status(204).end()
        }

        const secret = process.env.ANALYTICS_SECRET || process.env.JWT_SECRET
        if (!secret) return res.status(204).end()

        // HMAC so the stored value cannot be reversed to an IP, even though
        // the IPv4 space is small enough to brute-force a plain hash.
        const visitorHash = crypto
            .createHmac('sha256', secret)
            .update(`${req.ip}|${userAgent}`)
            .digest('hex')

        const dedupeWindow = DEDUPE_WINDOWS[type]
        const recent = await pool.query(
            `select 1 from server_events
             where server_id = $1 and event_type = $2 and visitor_hash = $3
               and created_at > now() - $4::interval
             limit 1`,
            [serverId, type, visitorHash, dedupeWindow]
        )

        if (recent.rows.length === 0) {
            await pool.query(
                `insert into server_events (server_id, event_type, visitor_hash)
                 values ($1, $2, $3)`,
                [serverId, type, visitorHash]
            )
        }
    } catch (error) {
        // The FK fails when a server does not exist (or was just deleted).
        // Analytics must never break the visitor's experience.
        if (error.code !== '23503') {
            console.error('Analytics tracking error:', error.message)
        }
    }

    res.status(204).end()
})

export default router
