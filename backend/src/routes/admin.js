import express from 'express';
import pool from '../db.js';
import nodemailer from 'nodemailer';

const router = express.Router();

// Configure the email transport using your email provider (e.g., Gmail)
const transporter = nodemailer.createTransport({
    service: 'gmail', // Use 'gmail' or your specific SMTP host
    auth: {
        user: process.env.EMAIL_USER, // e.g., yourname@gmail.com
        pass: process.env.EMAIL_PASS  // DO NOT USE YOUR REAL PASSWORD. Use a Gmail "App Password"
    }
});

// POST /api/admin/broadcast
router.post('/broadcast', async (req, res) => {
    // 1. Security Check: Ensure only you can trigger this via Postman
    const adminKey = req.headers['x-admin-key'];
    if (!adminKey || adminKey !== process.env.ADMIN_SECRET_KEY) {
        return res.status(403).json({ error: "Unauthorized. Invalid admin key." });
    }

    const { subject, htmlContent } = req.body;
    if (!subject || !htmlContent) {
        return res.status(400).json({ error: "Email subject and htmlContent are required." });
    }

    try {
        // 2. Fetch all user emails from your database
        // Adjust 'users' and 'email' if your table/column names differ
        const result = await pool.query('SELECT email FROM users WHERE email IS NOT NULL');
        const userEmails = result.rows.map(row => row.email);

        if (userEmails.length === 0) {
            return res.status(404).json({ error: "No users found to email." });
        }

        let successCount = 0;
        let failCount = 0;

        // 3. Loop through and send emails individually
        for (const email of userEmails) {
            try {
                await transporter.sendMail({
                    from: `"ConnectMC Admin" <${process.env.EMAIL_USER}>`,
                    to: email,
                    subject: subject,
                    html: htmlContent
                });
                successCount++;
                
                // Add a tiny 100ms delay to prevent rate-limiting from your email provider
                await new Promise(resolve => setTimeout(resolve, 100)); 
            } catch (err) {
                console.error(`Failed to send to ${email}:`, err);
                failCount++;
            }
        }

        res.status(200).json({ 
            message: "Broadcast complete!", 
            totalAttempted: userEmails.length,
            successCount, 
            failCount 
        });

    } catch (error) {
        console.error("Broadcast Error:", error);
        res.status(500).json({ error: "Failed to process broadcast." });
    }
});

export default router;