import cron from 'node-cron'
import pool from './db.js'

cron.schedule('*/3 * * * *', async () => {
    try {
        const servers = await pool.query("select id, ip_address, port, edition from servers")
    
        for (let server of servers.rows){
            try {
                const type = server.edition === "bedrock" ? "bedrock" : "java";
                
                // 1. Initial check using explicit IP and Port
                let cleanIp = server.ip_address.trim();
                let targetPort = server.port;

                if (cleanIp.includes(':')) {
                    const parts = cleanIp.split(':');
                    cleanIp = parts[0];
                    targetPort = parts[1]; // Extract the port embedded in the string
                }

                const url = `https://api.mcstatus.io/v2/status/${type}/${cleanIp}:${targetPort}`;
                const response = await fetch(url);
                let data = await response.json(); // Changed to 'let' so it can be overwritten

                // 2. SRV Fallback: If offline, try again without the port to trigger DNS SRV lookup
                if(!data.online){
                    const srvUrl = `https://api.mcstatus.io/v2/status/${type}/${server.ip_address}`;
                    const srvResponse = await fetch(srvUrl);
                    const srvData = await srvResponse.json();
                    
                    // If the clean domain resolves successfully, override the failed data
                    if (srvData.online) {
                        data = srvData;
                    }
                }

                const playersOnline = data.players?.online || 0;
                const isOnline = data.online ? 'online' : 'offline';
    
                await pool.query(`
                    update servers set players_online = $1, status=$2 where id = $3`,
                    [playersOnline, isOnline, server.id]
                )
            } catch (error) {
                console.error(`ERROR for ${server.ip_address}: failed to fetch mcstatus or update player-count: `, error.message)
                
                await pool.query(`update servers set status='offline', players_online=0 where id=$1`,
                    [server.id]
                )
            }
        }
    } catch (error) {
        console.error("CRITICAL: Failed to connect to Supabase during cron run: ", error.message)
    }
})