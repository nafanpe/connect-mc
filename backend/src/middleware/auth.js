import jwt from 'jsonwebtoken'
import dotenv from 'dotenv'
dotenv.config()

const authenticate = (req, res, next) => {
    const authHeader = req.headers.authorization
    if(!authHeader ){
        return res.status(401).json({error: "Access denied. Please login or register."})
    }

    const token = authHeader.split(' ')[1]
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET)
        req.user = decoded
        console.log(decoded)
        next()
    } catch (error) {
        res.status(401).json({error: "Invalid or expired token."})
    }
}

export default authenticate