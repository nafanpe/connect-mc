const UPLOAD_MARKER = '/image/upload/'

/**
 * Inserts a Cloudinary delivery transformation into a stored secure URL.
 * Cloudinary does the resizing, cropping and format negotiation, so the
 * browser downloads an appropriately sized WebP/AVIF instead of the original.
 */
export function cloudinaryImage(url, { width, height, crop = 'fill', gravity = 'auto' } = {}) {
    if (!url || typeof url !== 'string') return url

    const markerIndex = url.indexOf(UPLOAD_MARKER)
    if (markerIndex === -1) return url

    const base = url.slice(0, markerIndex + UPLOAD_MARKER.length)
    const rest = url.slice(markerIndex + UPLOAD_MARKER.length)

    // Raw uploads start with a version (v123...). A URL that already has a
    // transformation is returned unchanged so transformations never stack.
    if (!rest.startsWith('v')) return url

    const transforms = ['f_auto', 'q_auto', `c_${crop}`, `g_${gravity}`]
    if (width) transforms.push(`w_${width}`)
    if (height) transforms.push(`h_${height}`)
    transforms.push('dpr_auto')

    return `${base}${transforms.join(',')}/${rest}`
}

export const LOGO_TRANSFORM = { width: 48, height: 48 }
export const BANNER_TRANSFORM = { width: 468, height: 60, gravity: 'center' }
