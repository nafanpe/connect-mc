export const VALID_GAMEMODES = [
    "survival", "creative", "anarchy", "lifesteal", "bedwars",
    "parkour", "economy", "hardcore", "adventure", "vanilla",
    "skyblock", "hunger games", "survival games", "mini games",
    "prison", "pixelmon", "cobblemon", "pvp", "skywars",
    "oneblock", "modded survival",
]

export function parseGamemodes(inputArray) {
    if (!Array.isArray(inputArray)) return []
    return inputArray
        .map((gamemode) => String(gamemode).toLowerCase().trim())
        .filter((gamemode) => VALID_GAMEMODES.includes(gamemode))
}

/**
 * Accepts "play.example.com", "play.example.com:25566" or an IPv6-ish value
 * and returns a clean host + numeric port. Mirrors the public server routes.
 */
export function normalizeAddress(ipAddress, port, fallbackPort = 25565) {
    let cleanIp = String(ipAddress || '').trim()
    let finalPort = Number.parseInt(port, 10)

    if (!Number.isInteger(finalPort) || finalPort < 1 || finalPort > 65535) {
        finalPort = fallbackPort
    }

    if (cleanIp.includes(':')) {
        const separator = cleanIp.lastIndexOf(':')
        const hostPart = cleanIp.slice(0, separator)
        const portPart = Number.parseInt(cleanIp.slice(separator + 1), 10)

        // Leave IPv6 addresses without a port intact. A normal host:port pair
        // will have a numeric suffix.
        if (hostPart && Number.isInteger(portPart)) {
            cleanIp = hostPart
            finalPort = portPart
        }
    }

    if (!cleanIp || cleanIp.length > 255) return null
    if (!Number.isInteger(finalPort) || finalPort < 1 || finalPort > 65535) return null

    return { ipAddress: cleanIp, port: finalPort }
}

export function cleanOptionalText(value, maxLength = 5000) {
    if (value == null) return null
    const text = String(value).trim()
    if (!text) return null
    return text.slice(0, maxLength)
}
