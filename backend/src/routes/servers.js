import express from 'express'
import pool from '../db.js'
import authenticate from '../middleware/auth.js'
import crypto from 'crypto';

const router = express.Router()

const VALID_GAMEMODES = [
    "survival", "creative", "anarchy", "lifesteal", "bedwars", 
    "parkour", "economy", "hardcore", "adventure", "vanilla", 
    "skyblock", "hunger games", "survival games", "mini games", 
    "prison", "pixelmon", "cobblemon", "pvp", "skywars", 
    "oneblock", "modded survival"
];

// Helper to sanitize incoming arrays
const parseGamemodes = (inputArray) => {
    if (!Array.isArray(inputArray)) return [];
    return inputArray
        .map(g => g.toLowerCase().trim())
        .filter(g => VALID_GAMEMODES.includes(g));
};

// get all servers
router.get('/', async (req, res) => {
    try {
        const servers = await pool.query('select * from servers ORDER BY votes DESC, players_online DESC, id ASC')
        res.status(200).json({servers: servers.rows})
    } catch (error) {
        res.status(500).json({error: "Failed to fetch servers."})
    }
})

// create new servers
router.post('/', authenticate, async (req, res) => {
    const userId = req.user.id;
    const { 
        name, ip_address, port, description, discord_link, edition,
        website_link, youtube_link, cracked, whitelist, gamemodes 
    } = req.body;

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    const safeGamemodes = parseGamemodes(gamemodes);
    const isCracked = cracked === true || cracked === 'true';
    const isWhitelist = whitelist === true || whitelist === 'true';
    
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
            // Grab the pre-formatted HTML MOTD from the API
            fetchedMotd = data.motd?.html || data.motd?.clean || null; 
        }
    } catch (pingError) {
        console.error("Initial ping failed, defaulting to offline.");
    }

    try {
        const newServer = await pool.query(
            `INSERT INTO servers (
                user_id, name, ip_address, port, description, discord_link, edition, status, players_online,
                website_link, youtube_link, motd, cracked, whitelist, gamemodes
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
             RETURNING *`,
            [
                userId, name, cleanIp, finalPort, description, discord_link, edition, initialStatus, initialPlayers,
                website_link || null, youtube_link || null, fetchedMotd, isCracked, isWhitelist, safeGamemodes
            ]
        );

        res.status(201).json({ message: "Server added successfully", server: newServer.rows[0] });
    } catch (error) {
        console.error("Error adding server:", error);
        res.status(500).json({ error: "Failed to add server." });
    }
});

// to update server details
router.put('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id
    const { 
        name, ip_address, port, description, discord_link, edition,
        website_link, youtube_link, cracked, whitelist, gamemodes 
    } = req.body;

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    const safeGamemodes = parseGamemodes(gamemodes);
    const isCracked = cracked === true || cracked === 'true';
    const isWhitelist = whitelist === true || whitelist === 'true';

    let cleanIp = ip_address.trim();
    let finalPort = port || 25565;
    if (cleanIp.includes(':')) {
        const parts = cleanIp.split(':');
        cleanIp = parts[0];
        finalPort = parseInt(parts[1], 10);
    }
    
    // Re-ping the server to grab the latest MOTD during an update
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
                motd = COALESCE($9, motd), -- Only update MOTD if the ping was successful
                cracked = $10,
                whitelist = $11,
                gamemodes = $12
            WHERE id = $13 AND user_id = $14`,
            [
                name, cleanIp, finalPort, description, discord_link, edition, 
                website_link || null, youtube_link || null, fetchedMotd, isCracked, isWhitelist, safeGamemodes,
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

// to delete a server
router.delete('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id

    try {
        const response = await pool.query(`
            delete from servers
            where id = $1 and user_id = $2`,
            [serverId, userId]
        )

        if (response.rowCount === 0) {
            return res.status(403).json({ error: "Unauthorized or server not found." })
        }

        res.json({ message: "Successfully deleted the server." })
    } catch (error) {
        console.error("error: ", error)
        res.status(500).json({ error: "Failed to delete the server." })
    }
})

// get specific user's server in dashboard
router.get('/me', authenticate, async (req, res) => {
    const userId = req.user.id

    try {
        const result = await pool.query(`
            select * from servers
            where user_id = $1`,
            [userId]
        )

        res.json({server: result.rows})
    } catch (error) {
        console.error("error: ", error)
        res.status(500).json({ error: "Failed to get server details." })
    }
})

// vote for a server
router.post('/:id/vote', authenticate, async (req, res) => {
    const serverId = req.params.id
    const userId = req.user.id

    const rawIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
    const voterIp = rawIp ? rawIp.split(',')[0].trim() : req.socket.remoteAddress;

    try {
        const recentVote = await pool.query(`
            select id from server_votes
            where server_id = $1
            and (user_id = $2 or voter_ip = $3 )
            and created_at > now() - interval '24 hours'
        `, [serverId, userId, voterIp])

        if(recentVote.rows.length > 0){
            return res.status(429).json({error: "A vote for this server was already recorded from this account/network in the last 24 hours."})
        }

        await pool.query(`
            update servers set votes = votes + 1 where id = $1`,
            [serverId]
        )

        await pool.query(`
            insert into server_votes (server_id, user_id, voter_ip)
            values ($1, $2, $3)`,
            [serverId, userId, voterIp]
        )

        res.status(200).json({ message: "Vote cast successfully!" })
    } catch (error) {
        console.error("vote error: ", error)
        res.status(500).json({error: "Failed to vote."})
    }
})

export default router