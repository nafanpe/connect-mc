import express from 'express'
import authenticate from '../middleware/auth.js'
import { buildUploadSignature, isCloudinaryConfigured } from '../lib/cloudinary.js'

const router = express.Router()

// POST /api/uploads/sign
// Returns the short-lived signature needed for a direct browser upload.
// The image itself never passes through this server.
router.post('/sign', authenticate, (req, res) => {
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
