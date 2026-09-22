import cron from 'node-cron'
import pool from './db.js'

cron.schedule('*/5 * * * *', async () => {
    try {
        const servers = await pool.query("select id, ip_address, port, edition from servers")
    
        for (let server of servers.rows){
            try {
                const response = server.edition === "bedrock"
                ? await fetch(`https://api.mcstatus.io/v2/status/bedrock/${server.ip_address}:${server.port}`)
                : await fetch(`https://api.mcstatus.io/v2/status/java/${server.ip_address}:${server.port}`)
    
                const data = await response.json()

                const playersOnline = data.players?.online || 0;
                const isOnline = data.online ? 'online' : 'offline';
    
                await pool.query(`
                    update servers set players_online = $1, status=$2 where id = $3`,
                    [playersOnline, isOnline, server.id]
                )
            } catch (error) {
                console.error("ERROR: server offline or failed to fetch mcstatus or update player-count: ", error)
                // or server is offline
                await pool.query(`update servers set status='offline' where id=$1`,
                    [server.id]
                )
            }
        }
    } catch (error) {
        console.error("CRITICAL: Failed to connect to Supabase during cron run: ", error.message)
    }
})