import express from 'express'
import rateLimit from 'express-rate-limit'
import adminAuthRoutes from './adminAuth.js'
import adminDataRoutes from './adminData.js'
import { requireAdmin, requireAdminSession } from '../middleware/admin.js'

const router = express.Router()

// Admin traffic is tiny, but it should not consume the public API bucket.
// Keeping a separate, generous bucket avoids the dashboard locking itself out
// while still bounding accidental loops and abuse.
const adminLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many admin requests. Please slow down.", code: "admin_rate_limited" },
})

router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private')
    res.set('Pragma', 'no-cache')
    res.set('X-Frame-Options', 'DENY')
    res.set('X-Content-Type-Options', 'nosniff')
    res.set('Referrer-Policy', 'no-referrer')
    next()
})

router.use(adminLimiter)

// Identity, 2FA enrolment, step-up and session management.
router.use('/', adminAuthRoutes)

// Everything below requires BOTH a valid admin JWT and a live admin session.
router.use('/', requireAdmin, requireAdminSession, adminDataRoutes)

export default router
