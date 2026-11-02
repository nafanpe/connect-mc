import express from 'express'
import nodemailer from 'nodemailer'
import pool from '../db.js'
import { writeAudit, requireFreshAdminSession } from '../middleware/admin.js'
import { maskIp } from '../lib/adminSecurity.js'
import { parseGamemodes, normalizeAddress, cleanOptionalText } from '../lib/serverFields.js'
import { fetchServerStatus } from '../lib/mcstatus.js'
import { sendAdminAlert } from '../lib/adminAlerts.js'

const router = express.Router()

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const VALID_EDITIONS = new Set(['java', 'bedrock', 'crossplay'])

const SERVER_LIST_COLUMNS = `
    s.id, s.user_id, s.name, s.ip_address, s.port, s.description, s.edition,
    s.status, s.players_online, s.votes, s.hide_ip, s.whitelist, s.cracked,
    s.discord_link, s.website_link, s.youtube_link, s.gamemodes, s.motd,
    s.offline_since, s.admin_note, s.deleted_at, s.deleted_by,
    s.created_at, s.last_synced_at
`

function pagination(query, defaultLimit = 25, maxLimit = 100) {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1)
    const limit = Math.min(maxLimit, Math.max(1, Number.parseInt(query.limit, 10) || defaultLimit))
    return { page, limit, offset: (page - 1) * limit }
}

function isUuid(value) {
    return UUID_PATTERN.test(String(value || ''))
}

function toInt(value) {
    return Number.parseInt(value, 10) || 0
}

function changedFields(beforeRow, afterRow, fields) {
    const before = {}
    const after = {}

    for (const field of fields) {
        if (JSON.stringify(beforeRow?.[field] ?? null) !== JSON.stringify(afterRow?.[field] ?? null)) {
            before[field] = beforeRow?.[field] ?? null
            after[field] = afterRow?.[field] ?? null
        }
    }

    return { before, after, changed: Object.keys(after).length > 0 }
}

function engagement(interval) {
    return pool.query(`
        SELECT
            count(*) FILTER (WHERE e.event_type = 'view')::int AS views,
            count(DISTINCT e.visitor_hash) FILTER (WHERE e.event_type = 'view')::int AS visitors,
            count(*) FILTER (WHERE e.event_type = 'card_click')::int AS card_clicks,
            count(*) FILTER (WHERE e.event_type = 'ip_copy')::int AS ip_copies,
            count(*) FILTER (WHERE e.event_type = 'discord_click')::int AS discord_clicks,
            count(*) FILTER (WHERE e.event_type = 'website_click')::int AS website_clicks,
            count(*) FILTER (WHERE e.event_type = 'youtube_click')::int AS youtube_clicks
        FROM server_events e
        JOIN servers s ON s.id = e.server_id
        WHERE s.deleted_at IS NULL
          AND e.created_at >= now() - interval '${interval}'
    `)
}

// ─── Overview ────────────────────────────────────────────────────────────────
router.get('/overview', async (req, res) => {
    try {
        const [countsResult, engagement7Result, engagement30Result, duplicatesResult, staleResult, noDescriptionResult, recentUsersResult, recentAuditResult, topServersResult] = await Promise.all([
            pool.query(`
                SELECT
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL) AS servers_total,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND status = 'online') AS servers_online,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND status = 'offline') AS servers_offline,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND status = 'offline' AND offline_since < now() - interval '7 days') AS servers_stale,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND (description IS NULL OR description = '')) AS servers_no_description,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND hide_ip) AS servers_hidden_ip,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND COALESCE(votes, 0) = 0) AS servers_no_votes,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NOT NULL) AS servers_deleted,
                    (SELECT count(*)::int FROM servers WHERE deleted_at IS NULL AND last_synced_at IS NULL) AS servers_never_synced,
                    (SELECT count(*)::int FROM users) AS users_total,
                    (SELECT count(*)::int FROM users WHERE email_verified) AS users_verified,
                    (SELECT count(*)::int FROM users WHERE suspended_at IS NOT NULL) AS users_suspended,
                    (SELECT count(*)::int FROM users WHERE created_at > now() - interval '7 days') AS users_new_7d,
                    (SELECT count(*)::int FROM users WHERE role = 'admin') AS users_admins,
                    (SELECT count(*)::int FROM users WHERE google_id IS NOT NULL) AS users_google,
                    (SELECT count(*)::int FROM users WHERE discord_id IS NOT NULL) AS users_discord,
                    (SELECT count(*)::int FROM users WHERE password_hash IS NOT NULL) AS users_password,
                    (SELECT count(*)::int FROM server_votes) AS votes_total,
                    (SELECT count(*)::int FROM server_votes WHERE created_at > now() - interval '24 hours') AS votes_24h,
                    (SELECT count(*)::int FROM server_votes WHERE created_at > now() - interval '7 days') AS votes_7d,
                    (SELECT count(*)::int FROM server_votes WHERE created_at > now() - interval '30 days') AS votes_30d,
                    (SELECT max(last_synced_at) FROM servers WHERE deleted_at IS NULL) AS last_sync,
                    (SELECT count(*)::int FROM admin_sessions WHERE revoked_at IS NULL AND expires_at > now()) AS active_admin_sessions
            `),
            engagement('7 days'),
            engagement('30 days'),
            pool.query(`
                SELECT ip_address, port, count(*)::int AS copies
                FROM servers
                WHERE deleted_at IS NULL
                GROUP BY ip_address, port
                HAVING count(*) > 1
                ORDER BY copies DESC
                LIMIT 10
            `),
            pool.query(`
                SELECT id, name, ip_address, port, offline_since
                FROM servers
                WHERE deleted_at IS NULL
                  AND status = 'offline'
                  AND offline_since < now() - interval '7 days'
                ORDER BY offline_since ASC
                LIMIT 5
            `),
            pool.query(`
                SELECT id, name, ip_address, port
                FROM servers
                WHERE deleted_at IS NULL
                  AND (description IS NULL OR description = '')
                ORDER BY created_at DESC
                LIMIT 5
            `),
            pool.query(`
                SELECT id, name, email, email_verified, created_at,
                       (google_id IS NOT NULL) AS has_google,
                       (discord_id IS NOT NULL) AS has_discord
                FROM users
                ORDER BY created_at DESC
                LIMIT 8
            `),
            pool.query(`
                SELECT a.id, a.action, a.target_type, a.target_id, a.created_at,
                       u.name AS admin_name, u.email AS admin_email
                FROM admin_audit_log a
                LEFT JOIN users u ON u.id = a.admin_user_id
                ORDER BY a.created_at DESC
                LIMIT 8
            `),
            pool.query(`
                SELECT s.id, s.name, s.status, s.votes,
                       u.name AS owner_name, u.email AS owner_email
                FROM servers s
                JOIN users u ON u.id = s.user_id
                WHERE s.deleted_at IS NULL
                ORDER BY s.votes DESC, s.name ASC
                LIMIT 5
            `),
        ])

        const counts = countsResult.rows[0]
        const engagement7 = engagement7Result.rows[0]
        const engagement30 = engagement30Result.rows[0]

        res.json({
            generated_at: new Date().toISOString(),
            servers: {
                total: counts.servers_total,
                online: counts.servers_online,
                offline: counts.servers_offline,
                stale_offline: counts.servers_stale,
                no_description: counts.servers_no_description,
                hidden_ip: counts.servers_hidden_ip,
                no_votes: counts.servers_no_votes,
                deleted: counts.servers_deleted,
                never_synced: counts.servers_never_synced,
            },
            users: {
                total: counts.users_total,
                verified: counts.users_verified,
                suspended: counts.users_suspended,
                new_7d: counts.users_new_7d,
                admins: counts.users_admins,
                google: counts.users_google,
                discord: counts.users_discord,
                password: counts.users_password,
            },
            votes: {
                total: counts.votes_total,
                last_24h: counts.votes_24h,
                last_7d: counts.votes_7d,
                last_30d: counts.votes_30d,
                top_servers: topServersResult.rows,
            },
            engagement: {
                last_7d: { ...engagement7, link_clicks: engagement7.discord_clicks + engagement7.website_clicks + engagement7.youtube_clicks },
                last_30d: { ...engagement30, link_clicks: engagement30.discord_clicks + engagement30.website_clicks + engagement30.youtube_clicks },
            },
            attention: {
                stale_servers: staleResult.rows,
                no_description: noDescriptionResult.rows,
                duplicate_addresses: duplicatesResult.rows,
            },
            recent_users: recentUsersResult.rows,
            recent_audit: recentAuditResult.rows,
            last_sync: counts.last_sync,
            active_admin_sessions: counts.active_admin_sessions,
        })
    } catch (error) {
        console.error('Admin overview failed:', error.message)
        res.status(500).json({ error: "Failed to load the admin overview." })
    }
})

// ─── Servers ─────────────────────────────────────────────────────────────────
router.get('/servers', async (req, res) => {
    const { page, limit, offset } = pagination(req.query, 25)
    const conditions = []
    const params = []

    const addParam = (value) => {
        params.push(value)
        return `$${params.length}`
    }

    const deleted = String(req.query.deleted || 'active')
    if (deleted === 'only') {
        conditions.push('s.deleted_at IS NOT NULL')
    } else if (deleted !== 'include') {
        conditions.push('s.deleted_at IS NULL')
    }

    const query = String(req.query.q || '').trim()
    if (query) {
        const term = addParam(`%${query}%`)
        conditions.push(`(s.name ILIKE ${term} OR s.ip_address ILIKE ${term} OR u.email ILIKE ${term} OR u.name ILIKE ${term})`)
    }

    const status = String(req.query.status || '')
    if (['online', 'offline'].includes(status)) {
        conditions.push(`s.status = ${addParam(status)}`)
    } else if (status === 'unknown') {
        conditions.push('(s.status IS NULL OR s.status = \'\')')
    }

    const edition = String(req.query.edition || '')
    if (VALID_EDITIONS.has(edition)) {
        conditions.push(`s.edition = ${addParam(edition)}`)
    }

    const orderMap = {
        newest: 's.created_at DESC',
        oldest: 's.created_at ASC',
        votes: 's.votes DESC, s.created_at DESC',
        views: 'views_30d DESC, s.votes DESC',
        name: 's.name ASC',
        last_sync: 's.last_synced_at DESC NULLS LAST',
    }
    const order = orderMap[String(req.query.sort || 'newest')] || orderMap.newest

    const limitParam = addParam(limit)
    const offsetParam = addParam(offset)

    try {
        const result = await pool.query(`
            SELECT ${SERVER_LIST_COLUMNS},
                u.id AS owner_id, u.name AS owner_name, u.email AS owner_email,
                u.email_verified AS owner_verified, u.suspended_at AS owner_suspended,
                (SELECT count(*)::int FROM server_events e
                 WHERE e.server_id = s.id AND e.event_type = 'view'
                   AND e.created_at > now() - interval '30 days') AS views_30d,
                (SELECT count(DISTINCT e.visitor_hash)::int FROM server_events e
                 WHERE e.server_id = s.id AND e.event_type = 'view'
                   AND e.created_at > now() - interval '30 days') AS visitors_30d,
                (SELECT count(*)::int FROM server_votes v WHERE v.server_id = s.id) AS vote_rows,
                (count(*) OVER())::int AS total_count
            FROM servers s
            JOIN users u ON u.id = s.user_id
            WHERE ${conditions.join(' AND ')}
            ORDER BY ${order}
            LIMIT ${limitParam} OFFSET ${offsetParam}
        `, params)

        const total = result.rows[0]?.total_count || 0
        const servers = result.rows.map(({ total_count, ...server }) => server)

        res.json({
            servers,
            page,
            limit,
            total,
            total_pages: Math.ceil(total / limit),
        })
    } catch (error) {
        console.error('Admin servers list failed:', error.message)
        res.status(500).json({ error: "Failed to load servers." })
    }
})

router.get('/servers/:id', async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    try {
        const serverResult = await pool.query(`
            SELECT s.*,
                   u.id AS owner_id, u.name AS owner_name, u.email AS owner_email,
                   u.email_verified AS owner_verified, u.role AS owner_role,
                   u.suspended_at AS owner_suspended, u.suspended_reason AS owner_suspended_reason,
                   u.created_at AS owner_created_at, u.last_login_at AS owner_last_login,
                   (u.google_id IS NOT NULL) AS owner_has_google,
                   (u.discord_id IS NOT NULL) AS owner_has_discord,
                   (u.password_hash IS NOT NULL) AS owner_has_password
            FROM servers s
            JOIN users u ON u.id = s.user_id
            WHERE s.id = $1
        `, [id])

        if (serverResult.rows.length === 0) {
            return res.status(404).json({ error: "Server not found." })
        }

        const row = serverResult.rows[0]
        const owner = {
            id: row.owner_id,
            name: row.owner_name,
            email: row.owner_email,
            email_verified: row.owner_verified,
            role: row.owner_role,
            suspended_at: row.owner_suspended,
            suspended_reason: row.owner_suspended_reason,
            created_at: row.owner_created_at,
            last_login_at: row.owner_last_login,
            has_google: row.owner_has_google,
            has_discord: row.owner_has_discord,
            has_password: row.owner_has_password,
        }

        delete row.owner_id
        delete row.owner_name
        delete row.owner_email
        delete row.owner_verified
        delete row.owner_role
        delete row.owner_suspended
        delete row.owner_suspended_reason
        delete row.owner_created_at
        delete row.owner_last_login
        delete row.owner_has_google
        delete row.owner_has_discord
        delete row.owner_has_password

        const [analyticsResult, seriesResult, votesResult, voteCountResult, otherServersResult, ownerStatsResult, auditResult] = await Promise.all([
            pool.query(`
                SELECT
                    count(*) FILTER (WHERE event_type = 'view')::int AS views,
                    count(DISTINCT visitor_hash) FILTER (WHERE event_type = 'view')::int AS visitors,
                    count(*) FILTER (WHERE event_type = 'card_click')::int AS card_clicks,
                    count(*) FILTER (WHERE event_type = 'ip_copy')::int AS ip_copies,
                    count(*) FILTER (WHERE event_type = 'discord_click')::int AS discord_clicks,
                    count(*) FILTER (WHERE event_type = 'website_click')::int AS website_clicks,
                    count(*) FILTER (WHERE event_type = 'youtube_click')::int AS youtube_clicks
                FROM server_events
                WHERE server_id = $1
                  AND created_at > now() - interval '30 days'
            `, [id]),
            pool.query(`
                SELECT d.day::date::text AS day,
                       count(e.*) FILTER (WHERE e.event_type = 'view')::int AS views,
                       count(e.*) FILTER (WHERE e.event_type = 'ip_copy')::int AS ip_copies
                FROM generate_series(current_date - 29, current_date, interval '1 day') AS d(day)
                LEFT JOIN server_events e
                       ON e.server_id = $1
                      AND e.created_at >= (d.day at time zone 'UTC')
                      AND e.created_at < ((d.day + interval '1 day') at time zone 'UTC')
                GROUP BY d.day
                ORDER BY d.day
            `, [id]),
            pool.query(`
                SELECT v.id, v.created_at, v.voter_ip, v.user_id,
                       u.name AS voter_name, u.email AS voter_email
                FROM server_votes v
                LEFT JOIN users u ON u.id = v.user_id
                WHERE v.server_id = $1
                ORDER BY v.created_at DESC
                LIMIT 12
            `, [id]),
            pool.query('SELECT count(*)::int AS vote_rows FROM server_votes WHERE server_id = $1', [id]),
            pool.query(`
                SELECT id, name, status, votes, created_at, deleted_at
                FROM servers
                WHERE user_id = $1 AND id <> $2
                ORDER BY created_at DESC
                LIMIT 10
            `, [row.user_id, id]),
            pool.query(`
                SELECT count(*)::int AS active_servers,
                       COALESCE(sum(votes), 0)::int AS total_votes
                FROM servers
                WHERE user_id = $1 AND deleted_at IS NULL
            `, [row.user_id]),
            pool.query(`
                SELECT a.id, a.action, a.target_type, a.target_id, a.before, a.after, a.created_at,
                       u.name AS admin_name, u.email AS admin_email
                FROM admin_audit_log a
                LEFT JOIN users u ON u.id = a.admin_user_id
                WHERE a.target_type = 'server' AND a.target_id = $1
                ORDER BY a.created_at DESC
                LIMIT 10
            `, [id]),
        ])

        const analytics = analyticsResult.rows[0]
        analytics.link_clicks = analytics.discord_clicks + analytics.website_clicks + analytics.youtube_clicks

        res.json({
            server: row,
            owner,
            owner_stats: ownerStatsResult.rows[0],
            owner_other_servers: otherServersResult.rows,
            analytics,
            series: seriesResult.rows,
            votes: votesResult.rows.map((vote) => ({
                id: vote.id,
                created_at: vote.created_at,
                user_id: vote.user_id,
                voter_name: vote.voter_name,
                voter_email: vote.voter_email,
                masked_ip: maskIp(vote.voter_ip),
            })),
            vote_rows: voteCountResult.rows[0].vote_rows,
            audit: auditResult.rows,
        })
    } catch (error) {
        console.error('Admin server detail failed:', error.message)
        res.status(500).json({ error: "Failed to load the server." })
    }
})

router.put('/servers/:id', async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    const {
        name, ip_address, port, description, discord_link, edition,
        website_link, youtube_link, cracked, whitelist, hide_ip, gamemodes, admin_note,
    } = req.body || {}

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." })
    }

    const cleanName = String(name).trim().slice(0, 100)
    if (!cleanName) return res.status(400).json({ error: "Server name is required." })

    const address = normalizeAddress(ip_address, port)
    if (!address) return res.status(400).json({ error: "Enter a valid IP address and port." })

    const cleanEdition = String(edition || 'java').toLowerCase()
    if (!VALID_EDITIONS.has(cleanEdition)) {
        return res.status(400).json({ error: "Edition must be java, bedrock, or crossplay." })
    }

    const isCracked = cracked === true || cracked === 'true'
    const isWhitelist = whitelist === true || whitelist === 'true'
    const isHideIpRequested = hide_ip === true || hide_ip === 'true'
    const finalHideIp = isWhitelist ? isHideIpRequested : false
    const safeGamemodes = parseGamemodes(gamemodes)
    const safeAdminNote = cleanOptionalText(admin_note, 2000)

    try {
        const beforeResult = await pool.query('SELECT * FROM servers WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) {
            return res.status(404).json({ error: "Server not found." })
        }

        const updated = await pool.query(`
            UPDATE servers SET
                name = $1,
                ip_address = $2,
                port = $3,
                description = $4,
                discord_link = $5,
                edition = $6,
                website_link = $7,
                youtube_link = $8,
                cracked = $9,
                whitelist = $10,
                hide_ip = $11,
                gamemodes = $12,
                admin_note = $13
            WHERE id = $14
            RETURNING *
        `, [
            cleanName,
            address.ipAddress,
            address.port,
            cleanOptionalText(description, 5000),
            cleanOptionalText(discord_link, 500),
            cleanEdition,
            cleanOptionalText(website_link, 500),
            cleanOptionalText(youtube_link, 500),
            isCracked,
            isWhitelist,
            finalHideIp,
            safeGamemodes,
            safeAdminNote,
            id,
        ])

        const beforeRow = beforeResult.rows[0]
        const afterRow = updated.rows[0]
        const diff = changedFields(beforeRow, afterRow, [
            'name', 'ip_address', 'port', 'description', 'discord_link', 'edition',
            'website_link', 'youtube_link', 'cracked', 'whitelist', 'hide_ip',
            'gamemodes', 'admin_note',
        ])

        if (diff.changed) {
            await writeAudit(req, 'server_updated', 'server', id, diff.before, diff.after)
        }

        res.json({ message: diff.changed ? "Server updated." : "No changes to save.", server: afterRow })
    } catch (error) {
        console.error('Admin server update failed:', error.message)
        res.status(500).json({ error: "Failed to update the server." })
    }
})

router.delete('/servers/:id', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    const confirmName = String(req.body?.confirm_name || '').trim()

    try {
        const beforeResult = await pool.query('SELECT id, name, ip_address, port, user_id, votes, deleted_at FROM servers WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) {
            return res.status(404).json({ error: "Server not found." })
        }

        const server = beforeResult.rows[0]
        if (server.deleted_at) {
            return res.status(409).json({ error: "This server is already deleted." })
        }
        if (confirmName !== server.name) {
            return res.status(400).json({ error: "Type the server name exactly to confirm deletion." })
        }

        const updated = await pool.query(`
            UPDATE servers
            SET deleted_at = now(), deleted_by = $1
            WHERE id = $2 AND deleted_at IS NULL
            RETURNING deleted_at
        `, [req.user.id, id])

        if (updated.rowCount === 0) {
            return res.status(409).json({ error: "This server is already deleted." })
        }

        await writeAudit(req, 'server_soft_deleted', 'server', id, {
            name: server.name,
            ip_address: server.ip_address,
            port: server.port,
            owner_id: server.user_id,
            votes: server.votes,
        }, { deleted_at: updated.rows[0].deleted_at })

        sendAdminAlert(
            'Server soft-deleted',
            `Server "${server.name}" (${server.ip_address}:${server.port}) was soft-deleted by ${req.user.email}. It can be restored from the admin dashboard.`
        )

        res.json({ message: "Server removed from the public directory.", deleted_at: updated.rows[0].deleted_at })
    } catch (error) {
        console.error('Admin server delete failed:', error.message)
        res.status(500).json({ error: "Failed to delete the server." })
    }
})

router.post('/servers/:id/restore', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    try {
        const beforeResult = await pool.query('SELECT id, name, ip_address, port, user_id, deleted_at FROM servers WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) {
            return res.status(404).json({ error: "Server not found." })
        }
        if (!beforeResult.rows[0].deleted_at) {
            return res.status(409).json({ error: "This server is not deleted." })
        }

        const updated = await pool.query(`
            UPDATE servers
            SET deleted_at = NULL, deleted_by = NULL
            WHERE id = $1 AND deleted_at IS NOT NULL
            RETURNING id
        `, [id])

        if (updated.rowCount === 0) {
            return res.status(409).json({ error: "This server is not deleted." })
        }

        await writeAudit(req, 'server_restored', 'server', id, {
            name: beforeResult.rows[0].name,
            deleted_at: beforeResult.rows[0].deleted_at,
        }, { deleted_at: null })

        sendAdminAlert(
            'Server restored',
            `Server "${beforeResult.rows[0].name}" was restored by ${req.user.email}.`
        )

        res.json({ message: "Server restored to the public directory." })
    } catch (error) {
        console.error('Admin server restore failed:', error.message)
        res.status(500).json({ error: "Failed to restore the server." })
    }
})

router.post('/servers/:id/sync', async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    try {
        const result = await pool.query(
            'SELECT id, name, ip_address, port, edition, status, players_online FROM servers WHERE id = $1',
            [id]
        )
        const server = result.rows[0]
        if (!server) return res.status(404).json({ error: "Server not found." })

        const status = await fetchServerStatus(server)
        const updated = await pool.query(`
            UPDATE servers
            SET status = $1,
                players_online = $2,
                motd = COALESCE($3, motd),
                offline_since = CASE WHEN $1 = 'online' THEN NULL ELSE COALESCE(offline_since, now()) END,
                last_synced_at = now()
            WHERE id = $4
            RETURNING status, players_online, motd, last_synced_at
        `, [status.online ? 'online' : 'offline', status.players, status.motd, id])

        await writeAudit(req, 'server_synced', 'server', id, {
            status: server.status,
            players_online: server.players_online,
        }, {
            status: updated.rows[0].status,
            players_online: updated.rows[0].players_online,
        })

        res.json({
            message: status.online ? "Server is online." : "Server is offline.",
            status: updated.rows[0],
        })
    } catch (error) {
        console.error('Admin server sync failed:', error.message)
        res.status(500).json({ error: "Failed to resync the server." })
    }
})

router.post('/servers/:id/recalc-votes', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid server id." })

    try {
        const beforeResult = await pool.query('SELECT id, name, votes, deleted_at FROM servers WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) return res.status(404).json({ error: "Server not found." })

        const countResult = await pool.query('SELECT count(*)::int AS actual FROM server_votes WHERE server_id = $1', [id])
        const actual = countResult.rows[0].actual

        await pool.query('UPDATE servers SET votes = $1 WHERE id = $2', [actual, id])

        await writeAudit(req, 'server_votes_recalculated', 'server', id, {
            votes: beforeResult.rows[0].votes,
            vote_rows: null,
        }, {
            votes: actual,
            vote_rows: actual,
        })

        res.json({ message: "Vote count recalculated.", votes: actual })
    } catch (error) {
        console.error('Admin vote recalculation failed:', error.message)
        res.status(500).json({ error: "Failed to recalculate votes." })
    }
})

// ─── Users ───────────────────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
    const { page, limit, offset } = pagination(req.query, 25)
    const conditions = []
    const params = []

    const addParam = (value) => {
        params.push(value)
        return `$${params.length}`
    }

    const query = String(req.query.q || '').trim()
    if (query) {
        const term = addParam(`%${query}%`)
        conditions.push(`(u.name ILIKE ${term} OR u.email ILIKE ${term})`)
    }

    const provider = String(req.query.provider || '')
    if (provider === 'google') conditions.push('u.google_id IS NOT NULL')
    if (provider === 'discord') conditions.push('u.discord_id IS NOT NULL')
    if (provider === 'oauth') conditions.push('(u.google_id IS NOT NULL OR u.discord_id IS NOT NULL)')
    if (provider === 'password') conditions.push('u.password_hash IS NOT NULL')

    const verified = String(req.query.verified || '')
    if (verified === 'true') conditions.push('u.email_verified = true')
    if (verified === 'false') conditions.push('u.email_verified = false')

    const suspended = String(req.query.suspended || '')
    if (suspended === 'true') conditions.push('u.suspended_at IS NOT NULL')
    if (suspended === 'false') conditions.push('u.suspended_at IS NULL')

    const role = String(req.query.role || '')
    if (role === 'admin' || role === 'user') conditions.push(`u.role = ${addParam(role)}`)

    const orderMap = {
        newest: 'u.created_at DESC',
        oldest: 'u.created_at ASC',
        name: 'u.name ASC',
        last_login: 'u.last_login_at DESC NULLS LAST',
    }
    const order = orderMap[String(req.query.sort || 'newest')] || orderMap.newest

    const limitParam = addParam(limit)
    const offsetParam = addParam(offset)

    try {
        const result = await pool.query(`
            SELECT u.id, u.name, u.email, u.email_verified, u.role,
                   u.suspended_at, u.suspended_reason, u.created_at, u.last_login_at,
                   (u.google_id IS NOT NULL) AS has_google,
                   (u.discord_id IS NOT NULL) AS has_discord,
                   (u.password_hash IS NOT NULL) AS has_password,
                   (SELECT count(*)::int FROM servers s
                    WHERE s.user_id = u.id AND s.deleted_at IS NULL) AS server_count,
                   (SELECT count(*)::int FROM server_votes v WHERE v.user_id = u.id) AS votes_cast,
                   (count(*) OVER())::int AS total_count
            FROM users u
            ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
            ORDER BY ${order}
            LIMIT ${limitParam} OFFSET ${offsetParam}
        `, params)

        const total = result.rows[0]?.total_count || 0
        const users = result.rows.map(({ total_count, ...user }) => user)

        res.json({ users, page, limit, total, total_pages: Math.ceil(total / limit) })
    } catch (error) {
        console.error('Admin users list failed:', error.message)
        res.status(500).json({ error: "Failed to load users." })
    }
})

router.get('/users/:id', async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid user id." })

    try {
        const userResult = await pool.query(`
            SELECT u.id, u.name, u.email, u.email_verified, u.role,
                   u.suspended_at, u.suspended_reason, u.created_at, u.last_login_at,
                   (u.google_id IS NOT NULL) AS has_google,
                   (u.discord_id IS NOT NULL) AS has_discord,
                   (u.password_hash IS NOT NULL) AS has_password
            FROM users u
            WHERE u.id = $1
        `, [id])

        if (userResult.rows.length === 0) {
            return res.status(404).json({ error: "User not found." })
        }

        const user = userResult.rows[0]

        const [serversResult, votesResult, statsResult] = await Promise.all([
            pool.query(`
                SELECT id, name, ip_address, port, status, players_online, votes,
                       created_at, deleted_at
                FROM servers
                WHERE user_id = $1
                ORDER BY created_at DESC
            `, [id]),
            pool.query(`
                SELECT v.id, v.created_at, v.server_id, s.name AS server_name,
                       s.deleted_at AS server_deleted_at
                FROM server_votes v
                LEFT JOIN servers s ON s.id = v.server_id
                WHERE v.user_id = $1
                ORDER BY v.created_at DESC
                LIMIT 10
            `, [id]),
            pool.query(`
                SELECT
                    (SELECT count(*)::int FROM servers WHERE user_id = $1 AND deleted_at IS NULL) AS active_servers,
                    (SELECT count(*)::int FROM servers WHERE user_id = $1 AND deleted_at IS NOT NULL) AS deleted_servers,
                    (SELECT count(*)::int FROM server_votes WHERE user_id = $1) AS votes_cast
            `, [id]),
        ])

        res.json({
            user,
            stats: statsResult.rows[0],
            servers: serversResult.rows,
            votes: votesResult.rows,
        })
    } catch (error) {
        console.error('Admin user detail failed:', error.message)
        res.status(500).json({ error: "Failed to load the user." })
    }
})

router.post('/users/:id/verify', async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid user id." })

    try {
        const beforeResult = await pool.query('SELECT id, email, email_verified FROM users WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) return res.status(404).json({ error: "User not found." })

        const updated = await pool.query(
            'UPDATE users SET email_verified = true WHERE id = $1 RETURNING id, email, email_verified',
            [id]
        )

        await writeAudit(req, 'user_email_verified', 'user', id, {
            email_verified: beforeResult.rows[0].email_verified,
        }, {
            email_verified: true,
        })

        res.json({ message: "Email marked as verified.", user: updated.rows[0] })
    } catch (error) {
        console.error('Admin user verify failed:', error.message)
        res.status(500).json({ error: "Failed to verify the user." })
    }
})

router.post('/users/:id/suspend', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid user id." })
    if (id === req.user.id) return res.status(400).json({ error: "You cannot suspend your own account." })

    const reason = String(req.body?.reason || '').trim()
    if (reason.length < 3) return res.status(400).json({ error: "Add a short reason for the suspension." })

    try {
        const beforeResult = await pool.query('SELECT id, name, email, role, suspended_at FROM users WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) return res.status(404).json({ error: "User not found." })
        if (beforeResult.rows[0].role === 'admin') {
            return res.status(400).json({ error: "Admin accounts cannot be suspended." })
        }

        const updated = await pool.query(`
            UPDATE users
            SET suspended_at = now(), suspended_reason = $1
            WHERE id = $2
            RETURNING id, name, email, suspended_at, suspended_reason
        `, [reason.slice(0, 500), id])

        await writeAudit(req, 'user_suspended', 'user', id, {
            suspended_at: beforeResult.rows[0].suspended_at,
            name: beforeResult.rows[0].name,
            email: beforeResult.rows[0].email,
        }, {
            suspended_at: updated.rows[0].suspended_at,
            suspended_reason: updated.rows[0].suspended_reason,
        })

        sendAdminAlert(
            'User suspended',
            `User ${beforeResult.rows[0].email} was suspended by ${req.user.email}.\nReason: ${reason}`
        )

        res.json({ message: "User suspended.", user: updated.rows[0] })
    } catch (error) {
        console.error('Admin user suspend failed:', error.message)
        res.status(500).json({ error: "Failed to suspend the user." })
    }
})

router.post('/users/:id/unsuspend', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid user id." })

    try {
        const beforeResult = await pool.query('SELECT id, name, email, suspended_at, suspended_reason FROM users WHERE id = $1', [id])
        if (beforeResult.rows.length === 0) return res.status(404).json({ error: "User not found." })
        if (!beforeResult.rows[0].suspended_at) {
            return res.status(409).json({ error: "This user is not suspended." })
        }

        const updated = await pool.query(`
            UPDATE users
            SET suspended_at = NULL, suspended_reason = NULL
            WHERE id = $1
            RETURNING id, name, email, suspended_at
        `, [id])

        await writeAudit(req, 'user_unsuspended', 'user', id, {
            suspended_at: beforeResult.rows[0].suspended_at,
            suspended_reason: beforeResult.rows[0].suspended_reason,
        }, {
            suspended_at: null,
            suspended_reason: null,
        })

        sendAdminAlert(
            'User unsuspended',
            `User ${beforeResult.rows[0].email} was unsuspended by ${req.user.email}.`
        )

        res.json({ message: "User unsuspended.", user: updated.rows[0] })
    } catch (error) {
        console.error('Admin user unsuspend failed:', error.message)
        res.status(500).json({ error: "Failed to unsuspend the user." })
    }
})

// ─── Votes ───────────────────────────────────────────────────────────────────
router.get('/votes', async (req, res) => {
    const { page, limit, offset } = pagination(req.query, 30)
    const conditions = []
    const params = []

    const addParam = (value) => {
        params.push(value)
        return `$${params.length}`
    }

    const range = String(req.query.range || '30d')
    const rangeMap = { '24h': '24 hours', '7d': '7 days', '30d': '30 days' }
    if (rangeMap[range]) {
        conditions.push(`v.created_at >= now() - interval '${rangeMap[range]}'`)
    }

    const query = String(req.query.q || '').trim()
    if (query) {
        const term = addParam(`%${query}%`)
        conditions.push(`(s.name ILIKE ${term} OR u.name ILIKE ${term} OR u.email ILIKE ${term})`)
    }

    const serverId = String(req.query.server_id || '')
    if (isUuid(serverId)) {
        conditions.push(`v.server_id = ${addParam(serverId)}`)
    }

    const limitParam = addParam(limit)
    const offsetParam = addParam(offset)
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    try {
        const [votesResult, topServersResult, clustersResult] = await Promise.all([
            pool.query(`
                SELECT v.id, v.created_at, v.server_id, v.user_id, v.voter_ip,
                       s.name AS server_name, s.votes AS server_votes, s.deleted_at AS server_deleted_at,
                       u.name AS voter_name, u.email AS voter_email,
                       (count(*) OVER())::int AS total_count
                FROM server_votes v
                LEFT JOIN servers s ON s.id = v.server_id
                LEFT JOIN users u ON u.id = v.user_id
                ${where}
                ORDER BY v.created_at DESC
                LIMIT ${limitParam} OFFSET ${offsetParam}
            `, params),
            pool.query(`
                SELECT s.id, s.name, s.votes AS stored_votes,
                       count(v.id)::int AS votes_30d
                FROM servers s
                LEFT JOIN server_votes v
                       ON v.server_id = s.id
                      AND v.created_at > now() - interval '30 days'
                WHERE s.deleted_at IS NULL
                GROUP BY s.id
                ORDER BY votes_30d DESC, s.votes DESC
                LIMIT 8
            `),
            pool.query(`
                SELECT voter_ip, count(*)::int AS votes,
                       count(DISTINCT server_id)::int AS servers,
                       min(created_at) AS first_seen, max(created_at) AS last_seen
                FROM server_votes
                WHERE created_at > now() - interval '7 days'
                  AND voter_ip IS NOT NULL
                GROUP BY voter_ip
                HAVING count(*) >= 3
                ORDER BY votes DESC
                LIMIT 8
            `),
        ])

        const total = votesResult.rows[0]?.total_count || 0
        const votes = votesResult.rows.map(({ voter_ip, total_count, ...vote }) => ({
            ...vote,
            masked_ip: maskIp(voter_ip),
        }))

        res.json({
            votes,
            page,
            limit,
            total,
            total_pages: Math.ceil(total / limit),
            top_servers: topServersResult.rows,
            clusters: clustersResult.rows.map((cluster) => ({
                masked_ip: maskIp(cluster.voter_ip),
                votes: cluster.votes,
                servers: cluster.servers,
                first_seen: cluster.first_seen,
                last_seen: cluster.last_seen,
            })),
        })
    } catch (error) {
        console.error('Admin votes list failed:', error.message)
        res.status(500).json({ error: "Failed to load votes." })
    }
})

router.delete('/votes/:id', requireFreshAdminSession, async (req, res) => {
    const { id } = req.params
    if (!isUuid(id)) return res.status(400).json({ error: "Invalid vote id." })

    const client = await pool.connect()

    try {
        await client.query('BEGIN')

        const voteResult = await client.query(`
            SELECT v.id, v.server_id, v.user_id, v.voter_ip, v.created_at,
                   s.name AS server_name, s.votes AS server_votes
            FROM server_votes v
            LEFT JOIN servers s ON s.id = v.server_id
            WHERE v.id = $1
            FOR UPDATE OF v
        `, [id])

        if (voteResult.rows.length === 0) {
            await client.query('ROLLBACK')
            return res.status(404).json({ error: "Vote not found." })
        }

        const vote = voteResult.rows[0]

        await client.query('DELETE FROM server_votes WHERE id = $1', [id])

        let serverVotesAfter = null
        if (vote.server_id) {
            const updated = await client.query(`
                UPDATE servers
                SET votes = GREATEST(COALESCE(votes, 0) - 1, 0)
                WHERE id = $1
                RETURNING votes
            `, [vote.server_id])
            serverVotesAfter = updated.rows[0]?.votes ?? null
        }

        await client.query('COMMIT')

        await writeAudit(req, 'vote_deleted', 'vote', id, {
            server_id: vote.server_id,
            server_name: vote.server_name,
            user_id: vote.user_id,
            masked_ip: maskIp(vote.voter_ip),
            created_at: vote.created_at,
            server_votes: vote.server_votes,
        }, {
            server_votes: serverVotesAfter,
        })

        sendAdminAlert(
            'Vote deleted',
            `A vote on "${vote.server_name || 'unknown server'}" was deleted by ${req.user.email}. The server vote count is now ${serverVotesAfter ?? 'unknown'}.`
        )

        res.json({ message: "Vote deleted.", server_votes: serverVotesAfter })
    } catch (error) {
        await client.query('ROLLBACK').catch(() => {})
        console.error('Admin vote delete failed:', error.message)
        res.status(500).json({ error: "Failed to delete the vote." })
    } finally {
        client.release()
    }
})

// ─── Audit log ───────────────────────────────────────────────────────────────
router.get('/audit', async (req, res) => {
    const { page, limit, offset } = pagination(req.query, 40, 100)
    const conditions = []
    const params = []

    const addParam = (value) => {
        params.push(value)
        return `$${params.length}`
    }

    const query = String(req.query.q || '').trim()
    if (query) {
        const term = addParam(`%${query}%`)
        conditions.push(`(a.action ILIKE ${term} OR a.target_id ILIKE ${term})`)
    }

    const action = String(req.query.action || '').trim()
    if (action) conditions.push(`a.action = ${addParam(action)}`)

    const targetType = String(req.query.target_type || '').trim()
    if (targetType) conditions.push(`a.target_type = ${addParam(targetType)}`)

    const limitParam = addParam(limit)
    const offsetParam = addParam(offset)
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''

    try {
        const result = await pool.query(`
            SELECT a.id, a.admin_user_id, a.action, a.target_type, a.target_id,
                   a.before, a.after, a.ip_hash, a.user_agent, a.created_at,
                   u.name AS admin_name, u.email AS admin_email,
                   (count(*) OVER())::int AS total_count
            FROM admin_audit_log a
            LEFT JOIN users u ON u.id = a.admin_user_id
            ${where}
            ORDER BY a.created_at DESC
            LIMIT ${limitParam} OFFSET ${offsetParam}
        `, params)

        const total = result.rows[0]?.total_count || 0
        const entries = result.rows.map(({ total_count, ip_hash, ...entry }) => ({
            ...entry,
            ip_hash: ip_hash ? `${ip_hash.slice(0, 16)}...` : null,
        }))

        res.json({ entries, page, limit, total, total_pages: Math.ceil(total / limit) })
    } catch (error) {
        console.error('Admin audit list failed:', error.message)
        res.status(500).json({ error: "Failed to load the audit log." })
    }
})

// ─── Broadcast (kept for the owner, now behind admin auth + fresh step-up) ───
router.post('/broadcast', requireFreshAdminSession, async (req, res) => {
    const { subject, htmlContent } = req.body || {}

    if (!subject || !htmlContent) {
        return res.status(400).json({ error: "Email subject and htmlContent are required." })
    }
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        return res.status(503).json({ error: "Email broadcast is not configured on this server." })
    }

    const cleanSubject = String(subject).trim().slice(0, 200)
    const cleanHtml = String(htmlContent)
    if (!cleanSubject || cleanHtml.length > 200000) {
        return res.status(400).json({ error: "Invalid broadcast content." })
    }

    try {
        const result = await pool.query(
            'SELECT email FROM users WHERE email IS NOT NULL AND suspended_at IS NULL'
        )
        const userEmails = result.rows.map((row) => row.email)

        if (userEmails.length === 0) {
            return res.status(404).json({ error: "No users found to email." })
        }

        await writeAudit(req, 'broadcast_started', 'broadcast', null, null, {
            subject: cleanSubject,
            recipients: userEmails.length,
        })
        sendAdminAlert(
            'Broadcast started',
            `A broadcast with subject "${cleanSubject}" was started for ${userEmails.length} users by ${req.user.email}.`
        )

        res.status(200).json({
            message: "Broadcast started. Emails are being sent in the background.",
            totalAttempted: userEmails.length,
        })

        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS,
            },
        })

        ;(async () => {
            let successCount = 0
            let failCount = 0

            for (const email of userEmails) {
                try {
                    await transporter.sendMail({
                        from: `"ConnectMC Admin" <${process.env.EMAIL_USER}>`,
                        to: email,
                        subject: cleanSubject,
                        html: cleanHtml,
                    })
                    successCount++
                    await new Promise((resolve) => setTimeout(resolve, 500))
                } catch (error) {
                    failCount++
                    console.error(`Broadcast failed for ${email}:`, error.message)
                }
            }

            console.log(`Broadcast complete. Sent: ${successCount}, Failed: ${failCount}`)
        })()
    } catch (error) {
        console.error('Broadcast failed:', error.message)
        res.status(500).json({ error: "Failed to process broadcast." })
    }
})

export default router
