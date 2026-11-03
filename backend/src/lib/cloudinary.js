import { v2 as cloudinary } from 'cloudinary'
import dotenv from 'dotenv'

dotenv.config()

const cloudName = process.env.CLOUDINARY_CLOUD_NAME
const apiKey = process.env.CLOUDINARY_API_KEY
const apiSecret = process.env.CLOUDINARY_API_SECRET

const configured = Boolean(cloudName && apiKey && apiSecret)

if (configured) {
    cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
    })
}

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024
// GIF is intentionally excluded for now. It is planned as a premium feature.
export const ALLOWED_IMAGE_FORMATS = ['jpg', 'png', 'webp']
export const UPLOAD_FOLDER_ROOT = 'connectmc/servers'

export function isCloudinaryConfigured() {
    return configured
}

/**
 * Builds the short-lived parameters a signed browser upload needs. The API
 * secret never leaves the server; the browser only receives the signature.
 */
export function buildUploadSignature(userId) {
    if (!configured) throw new Error('uploads_not_configured')

    const timestamp = Math.round(Date.now() / 1000)
    const folder = `${UPLOAD_FOLDER_ROOT}/${userId}`
    const allowedFormats = ALLOWED_IMAGE_FORMATS.join(',')

    const signature = cloudinary.utils.api_sign_request(
        { folder, timestamp, allowed_formats: allowedFormats },
        apiSecret
    )

    return {
        cloudName,
        apiKey,
        timestamp,
        signature,
        folder,
        allowedFormats,
        uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    }
}

/**
 * Cloudinary answers 420 when the Admin API hourly allowance is exhausted.
 * That is temporary, so it must not be reported as a bad upload.
 */
function isRateLimited(error) {
    const code = Number(error?.http_code ?? error?.error?.http_code ?? error?.statusCode)
    return code === 420 || code === 429
}

/**
 * Never trust the URL or metadata the browser reports. The Admin API tells us
 * the real size, format and canonical URL of the asset before it is attached
 * to a listing.
 */
export async function verifyUploadedAsset(publicId, userId) {
    if (!configured) throw new Error('uploads_not_configured')
    if (!publicId || typeof publicId !== 'string') throw new Error('invalid_asset')

    const expectedPrefix = `${UPLOAD_FOLDER_ROOT}/${userId}/`
    if (!publicId.startsWith(expectedPrefix)) throw new Error('invalid_asset')
    if (!/^[A-Za-z0-9/_.-]+$/.test(publicId) || publicId.includes('..')) {
        throw new Error('invalid_asset')
    }

    let asset
    try {
        asset = await cloudinary.api.resource(publicId, { resource_type: 'image' })
    } catch (error) {
        if (isRateLimited(error)) {
            throw new Error('uploads_busy')
        }
        throw new Error('invalid_asset')
    }

    if (asset.resource_type !== 'image' || asset.type !== 'upload') {
        throw new Error('invalid_asset')
    }

    const format = String(asset.format || '').toLowerCase()
    if (!ALLOWED_IMAGE_FORMATS.includes(format)) {
        await destroyAsset(asset.public_id)
        throw new Error('invalid_format')
    }
    if (Number(asset.bytes) > MAX_IMAGE_BYTES) {
        await destroyAsset(asset.public_id)
        throw new Error('too_large')
    }

    return { url: asset.secure_url, publicId: asset.public_id }
}

/** Best-effort cleanup for replaced or removed assets. */
export async function destroyAsset(publicId) {
    if (!configured || !publicId) return
    try {
        await cloudinary.uploader.destroy(publicId, { resource_type: 'image' })
    } catch (error) {
        console.error('Cloudinary cleanup failed:', error.message)
    }
}
