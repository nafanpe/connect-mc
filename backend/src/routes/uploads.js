import express from 'express'
import rateLimit from 'express-rate-limit'
import authenticate from '../middleware/auth.js'
import { buildUploadSignature, isCloudinaryConfigured } from '../lib/cloudinary.js'

const router = express.Router()

// Every signature can become a stored image, and the whole site shares one
// Cloudinary credit pool. Cap each account so a single owner cannot drain it.
// Mounted after authenticate, so the bucket is keyed by user rather than IP.
// Note: the default in-memory store resets on restart and is per-process,
// which is fine for this single-instance backend.
const signLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 20, // logo + banner, with room to retry while editing
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id || 'anonymous',
    message: {
        error: 'Too many image uploads. Please try again in an hour.',
        code: 'upload_rate_limited',
    },
})

// POST /api/uploads/sign
// Returns the short-lived signature needed for a direct browser upload.
// The image itself never passes through this server.
router.post('/sign', authenticate, signLimiter, (req, res) => {
    if (!isCloudinaryConfigured()) {
        return res.status(503).json({
            error: 'Image uploads are not configured yet.',
            code: 'uploads_not_configured',
        })
    }

    try {
        res.json(buildUploadSignature(req.user.id))
    } catch (error) {
        console.error('Upload signature failed:', error.message)
        res.status(500).json({ error: 'Could not prepare the upload.' })
    }
})

export default router
