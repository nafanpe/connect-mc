import crypto from 'crypto'

// ─── Base32 / TOTP ────────────────────────────────────────────────────────────
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function base32Encode(buffer) {
    let bits = 0
    let value = 0
    let output = ''

    for (const byte of buffer) {
        value = (value << 8) | byte
        bits += 8
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
            bits -= 5
        }
    }

    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
    }

    return output
}

function base32Decode(input) {
    const clean = String(input).toUpperCase().replace(/=+$/, '').replace(/\s/g, '')
    let bits = 0
    let value = 0
    const bytes = []

    for (const char of clean) {
        const index = BASE32_ALPHABET.indexOf(char)
        if (index === -1) throw new Error('Invalid base32 secret')
        value = (value << 5) | index
        bits += 5
        if (bits >= 8) {
            bytes.push((value >>> (bits - 8)) & 0xff)
            bits -= 8
        }
    }

    return Buffer.from(bytes)
}

export function generateTotpSecret() {
    return base32Encode(crypto.randomBytes(20))
}

function hotp(secret, step) {
    const key = base32Decode(secret)
    const counter = Buffer.alloc(8)
    counter.writeBigUInt64BE(BigInt(step))

    const digest = crypto.createHmac('sha1', key).update(counter).digest()
    const offset = digest[digest.length - 1] & 0x0f
    const binary =
        ((digest[offset] & 0x7f) << 24) |
        ((digest[offset + 1] & 0xff) << 16) |
        ((digest[offset + 2] & 0xff) << 8) |
        (digest[offset + 3] & 0xff)

    return String(binary % 1000000).padStart(6, '0')
}

export function generateTotp(secret, at = Date.now()) {
    return hotp(secret, Math.floor(at / 30000))
}

/** Returns the matching time step, or null. Allows ±30 seconds of clock drift. */
export function verifyTotp(secret, token, window = 1) {
    const candidate = String(token || '')
    if (!/^\d{6}$/.test(candidate)) return null

    const expectedBuffer = Buffer.from(candidate)
    const currentStep = Math.floor(Date.now() / 30000)

    for (let offset = -window; offset <= window; offset += 1) {
        const step = currentStep + offset
        const actualBuffer = Buffer.from(hotp(secret, step))
        if (
            actualBuffer.length === expectedBuffer.length &&
            crypto.timingSafeEqual(actualBuffer, expectedBuffer)
        ) {
            return step
        }
    }

    return null
}

export function totpUri(secret, email) {
    const label = encodeURIComponent(`ConnectMC:${email}`)
    return `otpauth://totp/${label}?secret=${secret}&issuer=ConnectMC&algorithm=SHA1&digits=6&period=30`
}

// ─── Hashing / encryption ─────────────────────────────────────────────────────
export function hashToken(token) {
    return crypto.createHash('sha256').update(token).digest('hex')
}

function hmacKey() {
    const key = process.env.ANALYTICS_SECRET || process.env.JWT_SECRET
    if (!key) throw new Error('ANALYTICS_SECRET or JWT_SECRET must be set')
    return key
}

export function hashIp(ip) {
    return crypto.createHmac('sha256', hmacKey()).update(String(ip || '')).digest('hex')
}

export function hashRecoveryCode(code) {
    const normalized = String(code || '').replace(/[^a-z0-9]/gi, '').toUpperCase()
    return crypto.createHmac('sha256', hmacKey()).update(normalized).digest('hex')
}

export function generateRecoveryCodes(count = 10) {
    return Array.from({ length: count }, () => {
        const raw = crypto.randomBytes(5).toString('hex').toUpperCase()
        return `${raw.slice(0, 5)}-${raw.slice(5)}`
    })
}

function encryptionKey() {
    const key = process.env.ADMIN_2FA_KEY || process.env.JWT_SECRET
    if (!key) throw new Error('ADMIN_2FA_KEY or JWT_SECRET must be set')
    return crypto
        .createHash('sha256')
        .update(key)
        .digest()
}

export function encryptSecret(secret) {
    const iv = crypto.randomBytes(12)
    const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv)
    const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()])
    const tag = cipher.getAuthTag()
    return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`
}

export function decryptSecret(payload) {
    const [ivPart, tagPart, dataPart] = String(payload).split('.')
    if (!ivPart || !tagPart || !dataPart) throw new Error('Invalid encrypted secret')

    const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        encryptionKey(),
        Buffer.from(ivPart, 'base64')
    )
    decipher.setAuthTag(Buffer.from(tagPart, 'base64'))

    return Buffer.concat([
        decipher.update(Buffer.from(dataPart, 'base64')),
        decipher.final(),
    ]).toString('utf8')
}

/**
 * Admins can investigate voting abuse without seeing a full visitor IP.
 * IPv4 keeps the first two octets, IPv6 keeps the first two groups.
 */
export function maskIp(value) {
    const ip = String(value || '').trim()
    if (!ip) return null

    if (ip.includes(':')) {
        const groups = ip.split(':').filter(Boolean)
        return groups.length >= 2 ? `${groups[0]}:${groups[1]}:****` : '****'
    }

    const parts = ip.split('.')
    if (parts.length === 4) {
        return `${parts[0]}.${parts[1]}.*.*`
    }

    return '****'
}
