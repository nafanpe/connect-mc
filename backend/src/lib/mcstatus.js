/**
 * Small wrapper around mcstatus.io used by admin-triggered resyncs.
 * Returns a calm "offline" result on any network/JSON failure.
 */
export async function fetchServerStatus({ ip_address, port, edition }) {
    const type = edition === 'bedrock' ? 'bedrock' : 'java'
    let cleanIp = String(ip_address || '').trim()
    let targetPort = port || (type === 'bedrock' ? 19132 : 25565)

    if (cleanIp.includes(':')) {
        const separator = cleanIp.lastIndexOf(':')
        const portPart = Number.parseInt(cleanIp.slice(separator + 1), 10)
        if (Number.isInteger(portPart)) {
            cleanIp = cleanIp.slice(0, separator)
            targetPort = portPart
        }
    }

    try {
        const response = await fetch(`https://api.mcstatus.io/v2/status/${type}/${encodeURIComponent(cleanIp)}:${targetPort}`)
        const text = await response.text()

        let data
        try {
            data = JSON.parse(text)
        } catch {
            return { online: false, players: 0, motd: null }
        }

        if (data.online) {
            return {
                online: true,
                players: data.players?.online || 0,
                motd: data.motd?.html || data.motd?.clean || null,
            }
        }
    } catch {
        // Network failures are treated the same as an offline server.
    }

    return { online: false, players: 0, motd: null }
}
