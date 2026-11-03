import express from 'express'
import pool from '../db.js'
import authenticate from '../middleware/auth.js'
import rateLimit from 'express-rate-limit'
import { parseGamemodes } from '../lib/serverFields.js'
import { requireAdmin, requireAdminSession } from '../middleware/admin.js'
import { verifyUploadedAsset, destroyAsset } from '../lib/cloudinary.js'

const router = express.Router()

/**
 * Resolves the public ids sent by the browser into canonical Cloudinary
 * assets. A missing id clears the image; a missing field leaves it alone
 * (handled by the update route).
 */
async function resolveBranding(body, userId) {
    const logoId = typeof body.logo_public_id === 'string' && body.logo_public_id.trim()
        ? body.logo_public_id.trim()
        : null
    const bannerId = typeof body.banner_public_id === 'string' && body.banner_public_id.trim()
        ? body.banner_public_id.trim()
        : null

    const [logo, banner] = await Promise.all([
        logoId ? verifyUploadedAsset(logoId, userId) : Promise.resolve(null),
        bannerId ? verifyUploadedAsset(bannerId, userId) : Promise.resolve(null),
    ])

    return { logo, banner }
}

function sendBrandingError(res, error) {
    if (error.message === 'uploads_not_configured') {
        return res.status(503).json({
            error: 'Image uploads are not configured yet.',
            code: 'uploads_not_configured',
        })
    }
    if (error.message === 'too_large') {
        return res.status(400).json({ error: 'Images must be 2MB or smaller.' })
    }
    if (error.message === 'invalid_format') {
        return res.status(400).json({ error: 'Images must be JPG, PNG, or WebP.' })
    }
    if (error.message === 'uploads_busy') {
        return res.status(503).json({
            error: 'Image verification is busy right now. Please try again in a minute.',
            code: 'uploads_busy',
        })
    }
    return res.status(400).json({ error: 'Invalid image upload. Please try again.' })
}

// Rate limit specifically for voting. Runs after authentication, so only
// logged-in users are affected and each account gets its own bucket.
const voteLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 4, // max 4 vote requests per account per hour
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id || 'anonymous',
    message: { error: "Too many votes in a short time. Please try again in an hour." }
})

// get all servers (paginated)
router.get('/', async (req, res) => {
    try {
        const page  = Math.max(1, parseInt(req.query.page)  || 1)
        const limit = Math.max(1, parseInt(req.query.limit) || 8)
        const offset = (page - 1) * limit

        const [serversResult, countResult] = await Promise.all([
            pool.query(`
                SELECT * FROM servers
                WHERE deleted_at IS NULL
                ORDER BY
                    CASE WHEN status = 'offline' AND offline_since < NOW() - INTERVAL '24 hours' THEN 1 ELSE 0 END ASC,
                    votes DESC,
                    players_online DESC,
                    id ASC
                LIMIT $1 OFFSET $2
            `, [limit, offset]),
            pool.query(`SELECT COUNT(*) FROM servers WHERE deleted_at IS NULL`)
        ])

        res.status(200).json({
            servers: serversResult.rows,
            total: parseInt(countResult.rows[0].count),
            page,
            limit,
            totalPages: Math.ceil(parseInt(countResult.rows[0].count) / limit)
        })
    } catch (error) {
        res.status(500).json({error: "Failed to fetch servers."})
    }
})

// create new servers
router.post('/', authenticate, async (req, res) => {
    const userId = req.user.id;
    const { 
        name, ip_address, port, description, discord_link, edition,
        website_link, youtube_link, cracked, whitelist, hide_ip, gamemodes 
    } = req.body;

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    const safeGamemodes = parseGamemodes(gamemodes);
    const isCracked = cracked === true || cracked === 'true';
    const isWhitelist = whitelist === true || whitelist === 'true';
    
    // Security: Only allow hide_ip if the server is actually whitelisted
    const isHideIpRequested = hide_ip === true || hide_ip === 'true';
    const finalHideIp = isWhitelist ? isHideIpRequested : false;
    
    let cleanIp = ip_address.trim();
    let finalPort = port || 25565;
    if (cleanIp.includes(':')) {
        const parts = cleanIp.split(':');
        cleanIp = parts[0];
        finalPort = parseInt(parts[1], 10);
    }

    let initialStatus = 'offline';
    let initialPlayers = 0;
    let fetchedMotd = null; 
    
    const type = edition === "bedrock" ? "bedrock" : "java";
    
    try {
        const pingResponse = await fetch(`https://api.mcstatus.io/v2/status/${type}/${cleanIp}:${finalPort}`);
        const data = await pingResponse.json();
        if (data.online) {
            initialStatus = 'online';
            initialPlayers = data.players?.online || 0;
            fetchedMotd = data.motd?.html || data.motd?.clean || null; 
        }
    } catch (pingError) {
        console.error("Initial ping failed, defaulting to offline.");
    }

    let branding
    try {
        branding = await resolveBranding(req.body, userId)
    } catch (error) {
        return sendBrandingError(res, error)
    }

    try {
        const newServer = await pool.query(
            `INSERT INTO servers (
                user_id, name, ip_address, port, description, discord_link, edition, status, players_online,
                website_link, youtube_link, motd, cracked, whitelist, hide_ip, gamemodes,
                logo_url, logo_public_id, banner_url, banner_public_id
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
             RETURNING *`,
            [
                userId, name, cleanIp, finalPort, description, discord_link, edition, initialStatus, initialPlayers,
                website_link || null, youtube_link || null, fetchedMotd, isCracked, isWhitelist, finalHideIp, safeGamemodes,
                branding.logo?.url || null, branding.logo?.publicId || null,
                branding.banner?.url || null, branding.banner?.publicId || null,
            ]
        );

        res.status(201).json({ message: "Server added successfully", server: newServer.rows[0] });
    } catch (error) {
        console.error("Error adding server:", error);
        res.status(500).json({ error: "Failed to add server." });
    }
});

// user's server to show in dashboard
router.get('/me', authenticate, async (req, res) => {
    const userId = req.user.id
    try {
        const result = await pool.query(
            `select * from servers where user_id = $1 and deleted_at is null`,
            [userId]
        )
        res.json({server: result.rows})
    } catch (error) {
        res.status(500).json({ error: "Failed to get server details." })
    }
})

// Engagement analytics for the signed-in owner's servers only.
const STATS_RANGES = {
    '7d': 7,
    '30d': 30,
    'all': null,
}

router.get('/me/stats', authenticate, async (req, res) => {
    const userId = req.user.id
    const requestedRange = typeof req.query.range === 'string' ? req.query.range : '30d'
    const range = Object.prototype.hasOwnProperty.call(STATS_RANGES, requestedRange) ? requestedRange : '30d'
    const days = STATS_RANGES[range]
    const since = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : null

    // The sparkline always shows a recent, readable window. A multi-year line
    // is noise at card size, so "all" still uses the last 30 days for the trend.
    const sparkDays = days || 30
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    const sparkStart = new Date(today)
    sparkStart.setUTCDate(today.getUTCDate() - (sparkDays - 1))
    // Pass plain YYYY-MM-DD strings: a JS Date is serialized in the Node
    // process's local timezone and can shift the day buckets by one.
    const sparkStartDate = sparkStart.toISOString().slice(0, 10)
    const sparkEndDate = today.toISOString().slice(0, 10)

    try {
        const [eventRows, voteRows, seriesRows, visitorRow] = await Promise.all([
            pool.query(`
                select s.id, s.votes as total_votes,
                    count(e.*) filter (where e.event_type = 'view') as views,
                    count(distinct e.visitor_hash) filter (where e.event_type = 'view') as visitors,
                    count(e.*) filter (where e.event_type = 'card_click') as card_clicks,
                    count(e.*) filter (where e.event_type = 'ip_copy') as ip_copies,
                    count(e.*) filter (where e.event_type = 'discord_click') as discord_clicks,
                    count(e.*) filter (where e.event_type = 'website_click') as website_clicks,
                    count(e.*) filter (where e.event_type = 'youtube_click') as youtube_clicks
                from servers s
                left join server_events e
                    on e.server_id = s.id
                   and ($2::timestamptz is null or e.created_at >= $2)
                where s.user_id = $1
                  and s.deleted_at is null
                group by s.id
            `, [userId, since]),
            pool.query(`
                select v.server_id, count(*) as votes
                from server_votes v
                join servers s on s.id = v.server_id
                where s.user_id = $1
                  and s.deleted_at is null
                  and ($2::timestamptz is null or v.created_at >= $2)
                group by v.server_id
            `, [userId, since]),
            pool.query(`
                select s.id as server_id,
                       d.day::date as day,
                       count(e.*) filter (where e.event_type = 'view') as views
                from servers s
                cross join generate_series($1::date, $2::date, interval '1 day') as d(day)
                left join server_events e
                       on e.server_id = s.id
                      and e.created_at >= (d.day at time zone 'UTC')
                      and e.created_at < ((d.day + interval '1 day') at time zone 'UTC')
                where s.user_id = $3
                  and s.deleted_at is null
                group by s.id, d.day
                order by s.id, d.day
            `, [sparkStartDate, sparkEndDate, userId]),
            pool.query(`
                select count(distinct e.visitor_hash) as visitors
                from server_events e
                join servers s on s.id = e.server_id
                where s.user_id = $1
                  and s.deleted_at is null
                  and e.event_type = 'view'
                  and ($2::timestamptz is null or e.created_at >= $2)
            `, [userId, since]),
        ])

        const votesByServer = new Map(
            voteRows.rows.map((row) => [row.server_id, Number(row.votes)])
        )

        const seriesByServer = new Map()
        for (const row of seriesRows.rows) {
            if (!seriesByServer.has(row.server_id)) seriesByServer.set(row.server_id, [])
            seriesByServer.get(row.server_id).push(Number(row.views))
        }

        const servers = eventRows.rows.map((row) => {
            const discordClicks = Number(row.discord_clicks)
            const websiteClicks = Number(row.website_clicks)
            const youtubeClicks = Number(row.youtube_clicks)
            return {
                id: row.id,
                total_votes: Number(row.total_votes),
                views: Number(row.views),
                visitors: Number(row.visitors),
                card_clicks: Number(row.card_clicks),
                ip_copies: Number(row.ip_copies),
                discord_clicks: discordClicks,
                website_clicks: websiteClicks,
                youtube_clicks: youtubeClicks,
                link_clicks: discordClicks + websiteClicks + youtubeClicks,
                votes: votesByServer.get(row.id) || 0,
                series: seriesByServer.get(row.id) || Array(sparkDays).fill(0),
            }
        })

        const totals = servers.reduce((acc, server) => ({
            views: acc.views + server.views,
            card_clicks: acc.card_clicks + server.card_clicks,
            ip_copies: acc.ip_copies + server.ip_copies,
            link_clicks: acc.link_clicks + server.link_clicks,
            votes: acc.votes + server.votes,
        }), { views: 0, card_clicks: 0, ip_copies: 0, link_clicks: 0, votes: 0 })

        // Visitors are counted once across all of the owner's servers,
        // not summed per server (the same person may visit several).
        totals.visitors = Number(visitorRow.rows[0]?.visitors || 0)
        totals.copy_rate = totals.visitors > 0 ? totals.ip_copies / totals.visitors : 0
        totals.card_click_rate = totals.visitors > 0 ? totals.card_clicks / totals.visitors : 0

        res.json({ range, since: since ? since.toISOString() : null, spark_days: sparkDays, totals, servers })
    } catch (error) {
        console.error('Failed to load server stats:', error)
        res.status(500).json({ error: "Failed to load analytics." })
    }
})

// Admin/Cron Route: Smart Sync for statuses, player counts, and MOTDs.
// This makes external network calls, so it must not be publicly triggerable.
router.get('/sync', requireAdmin, requireAdminSession, async (req, res) => {
    try {
        const result = await pool.query('SELECT id, ip_address, port, edition FROM servers WHERE deleted_at IS NULL');
        const servers = result.rows;
        let updatedCount = 0;

        for (const server of servers) {
            const isBedrock = server.edition === 'bedrock';
            let primaryType = isBedrock ? 'bedrock' : 'java';
            let primaryPort = server.port || (isBedrock ? 19132 : 25565);

            const checkStatus = async (type, port) => {
                try {
                    const response = await fetch(`https://api.mcstatus.io/v2/status/${type}/${server.ip_address}:${port}`);
                    const data = await response.json();
                    if (data.online) {
                        return {
                            online: true,
                            players: data.players?.online || 0,
                            motd: data.motd?.html || data.motd?.clean || null
                        };
                    }
                } catch (e) {}
                return { online: false, players: 0, motd: null };
            };

            let status = await checkStatus(primaryType, primaryPort);

            if ((server.edition === 'crossplay' || server.edition === 'both') && (!status.online || !status.motd)) {
                const secondaryType = primaryType === 'java' ? 'bedrock' : 'java';
                const secondaryPort = primaryType === 'java' ? 19132 : 25565;
                const secondaryStatus = await checkStatus(secondaryType, secondaryPort);
                
                if (secondaryStatus.online && (secondaryStatus.motd || !status.online)) {
                    status = secondaryStatus;
                }
            }

            if (status.online) {
                await pool.query(
                    `UPDATE servers SET motd = COALESCE($1, motd), status = 'online',
                     players_online = $2, offline_since = NULL, last_synced_at = now() WHERE id = $3`,
                    [status.motd, status.players, server.id]
                );
                updatedCount++;
            } else {
                await pool.query(
                    `UPDATE servers SET status = 'offline', players_online = 0,
                     offline_since = COALESCE(offline_since, now()), last_synced_at = now() WHERE id = $1`,
                    [server.id]
                );
            }
        }
        res.json({ message: `Successfully synced ${updatedCount} out of ${servers.length} servers.` });
    } catch (error) {
        console.error("Sync error:", error);
        res.status(500).json({ error: "Failed to run server sync." });
    }
});

// get single server by id
router.get('/:id', async (req, res) => {
    try {
        const serverId = req.params.id;
        const server = await pool.query(
            'SELECT * FROM servers WHERE id = $1 AND deleted_at IS NULL',
            [serverId]
        );
        
        if (server.rows.length === 0) {
            return res.status(404).json({ error: "Server not found." });
        }
        
        res.status(200).json({ server: server.rows[0] });
    } catch (error) {
        console.error("Error fetching server:", error);
        res.status(500).json({ error: "Failed to fetch server details." });
    }
});

// to update server details
router.put('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id
    const { 
        name, ip_address, port, description, discord_link, edition,
        website_link, youtube_link, cracked, whitelist, hide_ip, gamemodes 
    } = req.body;

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    const safeGamemodes = parseGamemodes(gamemodes);
    const isCracked = cracked === true || cracked === 'true';
    const isWhitelist = whitelist === true || whitelist === 'true';
    
    const isHideIpRequested = hide_ip === true || hide_ip === 'true';
    const finalHideIp = isWhitelist ? isHideIpRequested : false;

    let cleanIp = ip_address.trim();
    let finalPort = port || 25565;
    if (cleanIp.includes(':')) {
        const parts = cleanIp.split(':');
        cleanIp = parts[0];
        finalPort = parseInt(parts[1], 10);
    }

    let existing
    try {
        const existingResult = await pool.query(
            `SELECT logo_url, logo_public_id, banner_url, banner_public_id
             FROM servers
             WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL`,
            [serverId, userId]
        )
        if (existingResult.rowCount === 0) {
            return res.status(403).json({ error: "Unauthorized or server not found." })
        }
        existing = existingResult.rows[0]
    } catch (error) {
        console.error("Error loading server for update:", error)
        return res.status(500).json({ error: "Failed to update server details." })
    }

    // A missing field means "leave the current image alone"; an empty string
    // means the owner explicitly removed it.
    const logoProvided = Object.prototype.hasOwnProperty.call(req.body, 'logo_public_id')
    const bannerProvided = Object.prototype.hasOwnProperty.call(req.body, 'banner_public_id')

    let nextLogo = { url: existing.logo_url, publicId: existing.logo_public_id }
    let nextBanner = { url: existing.banner_url, publicId: existing.banner_public_id }

    try {
        if (logoProvided) {
            const logoId = typeof req.body.logo_public_id === 'string' ? req.body.logo_public_id.trim() : ''
            if (!logoId) {
                nextLogo = { url: null, publicId: null }
            } else if (logoId === existing.logo_public_id) {
                nextLogo = { url: existing.logo_url, publicId: existing.logo_public_id }
            } else {
                nextLogo = await verifyUploadedAsset(logoId, userId)
            }
        }

        if (bannerProvided) {
            const bannerId = typeof req.body.banner_public_id === 'string' ? req.body.banner_public_id.trim() : ''
            if (!bannerId) {
                nextBanner = { url: null, publicId: null }
            } else if (bannerId === existing.banner_public_id) {
                nextBanner = { url: existing.banner_url, publicId: existing.banner_public_id }
            } else {
                nextBanner = await verifyUploadedAsset(bannerId, userId)
            }
        }
    } catch (error) {
        return sendBrandingError(res, error)
    }
    
    let fetchedMotd = null;
    const type = edition === "bedrock" ? "bedrock" : "java";
    try {
        const pingResponse = await fetch(`https://api.mcstatus.io/v2/status/${type}/${cleanIp}:${finalPort}`);
        const data = await pingResponse.json();
        if (data.online) {
            fetchedMotd = data.motd?.html || data.motd?.clean || null;
        }
    } catch (pingError) {
        console.error("Ping failed during update.");
    }

    try {
        const result = await pool.query(`
            UPDATE servers SET
                name = $1, 
                ip_address = $2, 
                port = $3, 
                description = $4, 
                discord_link = $5, 
                edition = $6,
                website_link = $7,
                youtube_link = $8,
                motd = COALESCE($9, motd),
                cracked = $10,
                whitelist = $11,
                hide_ip = $12,
                gamemodes = $13,
                logo_url = $14,
                logo_public_id = $15,
                banner_url = $16,
                banner_public_id = $17
            WHERE id = $18 AND user_id = $19 AND deleted_at IS NULL
            RETURNING *`,
            [
                name, cleanIp, finalPort, description, discord_link, edition, 
                website_link || null, youtube_link || null, fetchedMotd, 
                isCracked, isWhitelist, finalHideIp, safeGamemodes,
                nextLogo.url || null, nextLogo.publicId || null,
                nextBanner.url || null, nextBanner.publicId || null,
                serverId, userId
            ]
        )

        if (result.rowCount === 0){
            return res.status(403).json({ error: "Unauthorized or server not found."})
        }

        if (existing.logo_public_id && existing.logo_public_id !== nextLogo.publicId && existing.logo_public_id !== nextBanner.publicId) {
            await destroyAsset(existing.logo_public_id)
        }
        if (existing.banner_public_id && existing.banner_public_id !== nextBanner.publicId && existing.banner_public_id !== nextLogo.publicId) {
            await destroyAsset(existing.banner_public_id)
        }

        res.json({
            message: "Successfully updated the server details.",
            server: result.rows[0],
        })
    } catch (error) {
        console.error("error: ", error)
        res.status(500).json({error: "Failed to update server details."})
    }
});

router.delete('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id

    try {
        // Owners soft-delete too: votes and analytics survive, and an admin can
        // restore the listing if the deletion was accidental.
        const response = await pool.query(`
            UPDATE servers
            SET deleted_at = now(), deleted_by = $2
            WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
        `, [serverId, userId])
        if (response.rowCount === 0) return res.status(403).json({ error: "Unauthorized or server not found." })
        res.json({ message: "Server removed from the public directory." })
    } catch (error) {
        res.status(500).json({ error: "Failed to delete the server." })
    }
})

router.post('/:id/vote', authenticate, voteLimiter, async (req, res) => {
    const serverId = req.params.id
    const userId = req.user.id
    // Use req.ip which respects trust proxy setting — NOT the raw header which can be spoofed
    const voterIp = req.ip;

    // EMAIL VERIFICATION DISABLED — allow all authenticated users to vote
    // if (!req.user.email_verified) {
    //     return res.status(403).json({ error: "Please verify your email address before voting. Check your inbox for a verification link." })
    // }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        // Check for recent vote by same user OR same IP
        const recentVote = await client.query(`
            select id from server_votes where server_id = $1 and (user_id = $2 or voter_ip = $3)
            and created_at > now() - interval '24 hours'
        `, [serverId, userId, voterIp])

        if(recentVote.rows.length > 0){
            await client.query('ROLLBACK');
            return res.status(429).json({error: "You can vote once in 24 hours."})
        }

        // Check that the server exists and is still public
        const serverCheck = await client.query(
            'SELECT id FROM servers WHERE id = $1 AND deleted_at IS NULL',
            [serverId]
        );
        if (serverCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Server not found." });
        }

        await client.query(`insert into server_votes (server_id, user_id, voter_ip) values ($1, $2, $3)`, [serverId, userId, voterIp])
        await client.query(`update servers set votes = votes + 1 where id = $1 and deleted_at is null`, [serverId])
        
        await client.query('COMMIT');
        res.status(200).json({ message: "Vote cast successfully!" })
    } catch (error) {
        await client.query('ROLLBACK');
        console.error("Vote error:", error);
        res.status(500).json({error: "Failed to vote."})
    } finally {
        client.release();
    }
})

export default router
