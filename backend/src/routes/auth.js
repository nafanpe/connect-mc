import express from 'express'
import pool from '../db.js'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
dotenv.config()

const router = express.Router()

// register a user
router.post('/register', async (req, res) => {
    const {name, email, password} = req.body

    if(!name || !email || !password){
        return res.status(400).json({error: "All fields are required."})
    }

    // email regex check
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if(!emailRegex.test(email)){
        return res.status(400).json({error: "Invalid email format."})
    }

    try {
        const saltRounds = 10
        const hashedPassword = await bcrypt.hash(password, saltRounds)

        const verificationToken = crypto.randomBytes(32).toString('hex')

        const newUser = await pool.query(`
            insert into users (name, email, password_hash, verification_token)
            values ($1, $2, $3, $4)
            returning id, name, email, created_at`,
            [name, email, hashedPassword, verificationToken]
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


// login route
router.post('/login', async (req, res) => {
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