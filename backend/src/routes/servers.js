import express from 'express'
import pool from '../db.js'
import authenticate from '../middleware/auth.js'
import rateLimit from 'express-rate-limit'

const router = express.Router()

// Strict rate limit specifically for voting
const voteLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // max 5 votes per hour per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many votes from this network. Try again later." }
})

const VALID_GAMEMODES = [
    "survival", "creative", "anarchy", "lifesteal", "bedwars", 
    "parkour", "economy", "hardcore", "adventure", "vanilla", 
    "skyblock", "hunger games", "survival games", "mini games", 
    "prison", "pixelmon", "cobblemon", "pvp", "skywars", 
    "oneblock", "modded survival"
];

const parseGamemodes = (inputArray) => {
    if (!Array.isArray(inputArray)) return [];
    return inputArray
        .map(g => g.toLowerCase().trim())
        .filter(g => VALID_GAMEMODES.includes(g));
};

// get all servers (paginated)
router.get('/', async (req, res) => {
    try {
        const page  = Math.max(1, parseInt(req.query.page)  || 1)
        const limit = Math.max(1, parseInt(req.query.limit) || 8)
        const offset = (page - 1) * limit

        const [serversResult, countResult] = await Promise.all([
            pool.query(`
                SELECT * FROM servers
                ORDER BY
                    CASE WHEN status = 'offline' AND offline_since < NOW() - INTERVAL '24 hours' THEN 1 ELSE 0 END ASC,
                    votes DESC,
                    players_online DESC,
                    id ASC
                LIMIT $1 OFFSET $2
            `, [limit, offset]),
            pool.query(`SELECT COUNT(*) FROM servers`)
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

    try {
        const newServer = await pool.query(
            `INSERT INTO servers (
                user_id, name, ip_address, port, description, discord_link, edition, status, players_online,
                website_link, youtube_link, motd, cracked, whitelist, hide_ip, gamemodes
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
             RETURNING *`,
            [
                userId, name, cleanIp, finalPort, description, discord_link, edition, initialStatus, initialPlayers,
                website_link || null, youtube_link || null, fetchedMotd, isCracked, isWhitelist, finalHideIp, safeGamemodes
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
        const result = await pool.query(`select * from servers where user_id = $1`, [userId])
        res.json({server: result.rows})
    } catch (error) {
        res.status(500).json({ error: "Failed to get server details." })
    }
})

// Admin/Cron Route: Smart Sync for statuses, player counts, and MOTDs
router.get('/sync', async (req, res) => {
    try {
        const result = await pool.query('SELECT id, ip_address, port, edition FROM servers');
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
                    `UPDATE servers SET motd = COALESCE($1, motd), status = 'online', players_online = $2 WHERE id = $3`,
                    [status.motd, status.players, server.id]
                );
                updatedCount++;
            } else {
                await pool.query(
                    `UPDATE servers SET status = 'offline', players_online = 0 WHERE id = $1`,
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
        const server = await pool.query('SELECT * FROM servers WHERE id = $1', [serverId]);
        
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
                gamemodes = $13
            WHERE id = $14 AND user_id = $15`,
            [
                name, cleanIp, finalPort, description, discord_link, edition, 
                website_link || null, youtube_link || null, fetchedMotd, 
                isCracked, isWhitelist, finalHideIp, safeGamemodes,
                serverId, userId
            ]
        )

        if (result.rowCount === 0){
            return res.status(403).json({ error: "Unauthorized or server not found."})
        }

        res.json({ message: "Successfully updated the server details." })
    } catch (error) {
        console.error("error: ", error)
        res.status(500).json({error: "Failed to update server details."})
    }
});

router.delete('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id

    try {
        const response = await pool.query(`delete from servers where id = $1 and user_id = $2`, [serverId, userId])
        if (response.rowCount === 0) return res.status(403).json({ error: "Unauthorized or server not found." })
        res.json({ message: "Successfully deleted the server." })
    } catch (error) {
        res.status(500).json({ error: "Failed to delete the server." })
    }
})

router.post('/:id/vote', voteLimiter, authenticate, async (req, res) => {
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

        // Check that the server exists
        const serverCheck = await client.query('SELECT id FROM servers WHERE id = $1', [serverId]);
        if (serverCheck.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Server not found." });
        }

        await client.query(`insert into server_votes (server_id, user_id, voter_ip) values ($1, $2, $3)`, [serverId, userId, voterIp])
        await client.query(`update servers set votes = votes + 1 where id = $1`, [serverId])
        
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
