import express from 'express'
import pool from '../db.js'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import rateLimit from 'express-rate-limit'
import { createRequire } from 'module'
import dotenv from 'dotenv'
dotenv.config()

const require = createRequire(import.meta.url)
const disposableDomains = new Set(require('disposable-email-domains'))

const router = express.Router()

// Strict rate limit on registration to prevent mass fake account creation
const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 3, // max 3 registrations per hour per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many accounts created from this network. Try again in an hour." }
})

// register a user
router.post('/register', registerLimiter, async (req, res) => {
    const {name, email, password} = req.body

    if(!name || !email || !password){
        return res.status(400).json({error: "All fields are required."})
    }

    // email regex check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if(!emailRegex.test(email)){
        return res.status(400).json({error: "Invalid email format."})
    }

    // Block disposable/temporary email domains
    const emailDomain = email.split('@')[1].toLowerCase()
    if(disposableDomains.has(emailDomain)){
        return res.status(400).json({error: "Temporary or disposable email addresses are not allowed. Please use a real email."})
    }

    try {
        const saltRounds = 10
        const hashedPassword = await bcrypt.hash(password, saltRounds)

        const newUser = await pool.query(`
            insert into users (name, email, password_hash)
            values ($1, $2, $3)
            returning id, name, email, created_at`,
            [name, email, hashedPassword]
        )

        res.status(201).json({ user: newUser.rows[0] })

    } catch (error) {
        console.error("Registration failed: ", error)

        if(error.code === '23505'){
            return res.status(400).json({error: "Email already exists."})
        }

        res.status(500).json({error: "Failed to register user."})
    }
})

// Rate limit on login to prevent brute force
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // max 10 login attempts per 15 min per IP
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: "Too many login attempts. Try again in 15 minutes." }
})

// login route
router.post('/login', loginLimiter, async (req, res) => {
    try {
        const { email, password } = req.body
        
        if (!email || !password ){
            return res.status(400).json({error: "All fields are required."})
        }

        const result = await pool.query(`select * from users where email = $1`, [email])
        if(result.rows.length === 0){
            return res.status(401).json({error: "Invalid email or password"})
        }
        const user = result.rows[0]

        const isValidPassword = await bcrypt.compare(password, user.password_hash)
        if(!isValidPassword){
            return res.status(401).json({error: "Invalid email or password"})
        }

        const token = jwt.sign(
            { 
                id: user.id, 
                name: user.name,
                email: user.email 
            },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        )

        res.json({
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email
            }
        })

    } catch (error) {
        console.error("Login error: ", error)
        res.status(500).json({error: "Failed to log in."})
    }
})

export default router
