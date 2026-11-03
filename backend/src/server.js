import express from 'express'
import cors from 'cors'
import dotenv from 'dotenv'
import pool from './db.js'
dotenv.config()
import rateLimit from 'express-rate-limit'
import './pingWorker.js'

import authRoutes from './routes/auth.js'
import serversRoute from './routes/servers.js'
import uploadsRoute from './routes/uploads.js'
import adminRoute from './routes/admin.js'
import trackRoute from './routes/track.js'

const app = express()
app.set('trust proxy', 1)

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { error: "Too many requests, please try again later." }
})

// Middlewares & Routes
app.use(cors({
    origin: [
        'http://localhost:3000',
        'https://connectmc.in',
        'https://www.connectmc.in',
    ],
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token'],
    credentials: true
}))
app.use(express.json())
// Tracking fires on every card click / view / copy, so mount it before the
// global API limiter and give it its own, more generous bucket.
app.use('/api/track', trackRoute)
// Admin endpoints use their own bucket and their own two-step auth. Mounting
// before the public limiter keeps dashboard navigation from consuming the
// 100-request public allowance.
app.use('/api/admin', adminRoute)
app.use('/api', apiLimiter)
app.use('/api/auth', authRoutes)
app.use('/api/servers', serversRoute)
app.use('/api/uploads', uploadsRoute)

// test route
app.get('/api/health', async (req, res) => {
    try {        
        const dbTest = await pool.query('select now()')
        res.status(200).json({status: 'ok', time:dbTest.rows[0].now})
    } catch (error) {
        res.status(500).json({error: "Failed to check api health."})
    }
})

const PORT = process.env.PORT
app.listen(PORT, () => {
    console.log(`Backend running on http://localhost:${PORT}`)
})