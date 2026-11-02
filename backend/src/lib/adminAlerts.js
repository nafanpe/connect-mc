import { Resend } from 'resend'

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null
const adminEmail = process.env.ADMIN_EMAIL || 'owner@example.com'

/**
 * Best-effort security alert. Uses the Resend HTTPS API (works on Render's
 * free tier, unlike SMTP ports). Never blocks or breaks the request.
 */
export function sendAdminAlert(subject, text) {
    if (!resend) return

    resend.emails.send({
        from: process.env.RESEND_FROM || 'ConnectMC <noreply@connectmc.in>',
        to: adminEmail,
        subject: `[ConnectMC Admin] ${subject}`,
        text,
    }).catch((error) => {
        console.error('Admin alert email failed:', error.message)
    })
}
