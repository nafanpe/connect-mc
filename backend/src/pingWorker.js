import cron from 'node-cron'
import pool from './db.js'

async function safeFetchJson(url) {
    const response = await fetch(url);
    const text = await response.text();
    try {
        return JSON.parse(text);
    } catch {
        // mcstatus returned plain text error like "Invalid address"
        return { online: false };
    }
}

cron.schedule('*/3 * * * *', async () => {
    try {
        const servers = await pool.query(
            "select id, ip_address, port, edition from servers where deleted_at is null"
        )
    
        for (let server of servers.rows){
            try {
                const type = server.edition === "bedrock" ? "bedrock" : "java";
                
                let cleanIp = server.ip_address.trim();
                let targetPort = server.port;

                if (cleanIp.includes(':')) {
                    const parts = cleanIp.split(':');
                    cleanIp = parts[0];
                    targetPort = parts[1];
                }

                const url = `https://api.mcstatus.io/v2/status/${type}/${cleanIp}:${targetPort}`;
                let data = await safeFetchJson(url);

                // SRV Fallback: If offline, try again without port for DNS SRV lookup
                if (!data.online) {
                    const srvUrl = `https://api.mcstatus.io/v2/status/${type}/${server.ip_address}`;
                    const srvData = await safeFetchJson(srvUrl);
                    if (srvData.online) {
                        data = srvData;
                    }
                }

                const playersOnline = data.players?.online || 0;
                const isOnline = data.online ? 'online' : 'offline';
    
                if (isOnline === 'online') {
                    // Back online — clear offline_since
                    await pool.query(
                        `UPDATE servers SET players_online = $1, status = $2,
                         offline_since = NULL, last_synced_at = NOW() WHERE id = $3`,
                        [playersOnline, isOnline, server.id]
                    )
                } else {
                    // Gone offline — set offline_since only if not already set
                    await pool.query(
                        `UPDATE servers SET players_online = 0, status = 'offline',
                         offline_since = COALESCE(offline_since, NOW()),
                         last_synced_at = NOW() WHERE id = $1`,
                        [server.id]
                    )
                }
            } catch (error) {
                console.error(`ERROR for ${server.ip_address}: failed to fetch mcstatus or update player-count: `, error.message)
                await pool.query(
                    `UPDATE servers SET status = 'offline', players_online = 0,
                     offline_since = COALESCE(offline_since, NOW()),
                     last_synced_at = NOW() WHERE id = $1`,
                    [server.id]
                )
            }
        }
    } catch (error) {
        console.error("CRITICAL: Failed to connect to Supabase during cron run: ", error.message)
    }
})
