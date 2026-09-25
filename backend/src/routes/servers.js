import express from 'express'
import pool from '../db.js'
import authenticate from '../middleware/auth.js'
import crypto from 'crypto';

const router = express.Router()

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
    const { name, ip_address, port, description, discord_link, edition } = req.body;

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    // 1. Sanitize the inputs (as discussed previously)
    let cleanIp = ip_address.trim();
    let finalPort = port || 25565;
    if (cleanIp.includes(':')) {
        const parts = cleanIp.split(':');
        cleanIp = parts[0];
        finalPort = parseInt(parts[1], 10);
    }

    // 2. Perform an immediate initial ping
    let initialStatus = 'offline';
    let initialPlayers = 0;
    const type = edition === "bedrock" ? "bedrock" : "java";
    
    try {
        const pingResponse = await fetch(`https://api.mcstatus.io/v2/status/${type}/${cleanIp}:${finalPort}`);
        const data = await pingResponse.json();
        
        if (data.online) {
            initialStatus = 'online';
            initialPlayers = data.players?.online || 0;
        }
    } catch (pingError) {
        console.error("Initial ping failed, defaulting to offline.");
    }

    try {
        // 3. Save the server with the live ping data included
        const newServer = await pool.query(
            `INSERT INTO servers (user_id, name, ip_address, port, description, discord_link, edition, status, players_online)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [userId, name, cleanIp, finalPort, description, discord_link, edition, initialStatus, initialPlayers]
        );

        res.status(201).json({ 
            message: "Server added successfully", 
            server: newServer.rows[0] 
        });

    } catch (error) {
        console.error("Error adding server:", error);
        res.status(500).json({ error: "Failed to add server." });
    }
});

// to update server details
router.put('/:id', authenticate, async (req, res) => {
    const userId = req.user.id
    const serverId = req.params.id
    const { name, ip_address, port, description, discord_link, edition } = req.body

    if (!name || !ip_address) {
        return res.status(400).json({ error: "Server name and IP address are required." });
    }

    let cleanIp = ip_address.trim();
    let finalPort = port || 25565;

    // If the user pastes an IP with a port, split it and override the submitted port
    if (cleanIp.includes(':')) {
        const parts = cleanIp.split(':');
        cleanIp = parts[0];
        finalPort = parseInt(parts[1], 10);
    }

    try {
        const result = await pool.query(`
            update servers set
            name = $1, ip_address = $2, port = $3, description = $4, discord_link = $7, edition = $8
            where id = $5 and user_id = $6`,
            [name, cleanIp, finalPort, description, serverId, userId, discord_link, edition]
        )

        if (result.rowCount === 0){
            return res.status(403).json({ error: "Unauthorized or server not found."})
        }

        res.json({ message: "Succesfully updated the server details." })
    } catch (error) {
        console.error("error: ", error)
        res.status(500).json({error: "Failed to update server details."})
    }
})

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

        res.json({ message: "Succesfully deleted the server." })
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

        // increment vote by 1 in servers table
        await pool.query(`
            update servers set votes = votes + 1 where id = $1`,
            [serverId]
        )

        // insert vote details to vote ledger table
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