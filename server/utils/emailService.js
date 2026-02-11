const nodemailer = require('nodemailer');

let transporter = null;

/**
 * Initialize email transporter based on env config.
 */
function getTransporter() {
    if (transporter) return transporter;

    if (process.env.EMAIL_ENABLED === 'true') {
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port: parseInt(process.env.SMTP_PORT, 10) || 587,
            secure: false,
            auth: {
                user: process.env.SMTP_USER,
                pass: process.env.SMTP_PASS
            }
        });
        console.log('📧 Email service: SMTP configured');
    } else {
        // Console-mock transporter
        transporter = {
            sendMail: async (mailOptions) => {
                console.log('📧 [MOCK EMAIL] ─────────────────────');
                console.log(`   To:      ${mailOptions.to}`);
                console.log(`   Subject: ${mailOptions.subject}`);
                console.log(`   Body:    ${mailOptions.text || '(HTML email)'}`);
                console.log('─────────────────────────────────────');
                return { messageId: 'mock-' + Date.now() };
            }
        };
        console.log('📧 Email service: Console mock (set EMAIL_ENABLED=true for real emails)');
    }

    return transporter;
}

/**
 * Send QR code email to a participant.
 */
async function sendQrEmail({ to, participantName, eventName, eventDate, eventLocation, qrToken, studentPortalUrl }) {
    const transport = getTransporter();

    const mailOptions = {
        from: process.env.SMTP_FROM || 'noreply@campusevents.com',
        to,
        subject: `🎟️ Your QR Code for ${eventName}`,
        text: `Hi ${participantName},\n\nYou're registered for "${eventName}"!\n📅 ${eventDate}\n📍 ${eventLocation}\n\nView your QR code here: ${studentPortalUrl}\n\nYour QR Token: ${qrToken}\n\nShow this QR code at the entrance for quick check-in.\n\nSee you there! 🎉`,
        html: `
      <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; background: #1a1a2e; color: #eee; border-radius: 12px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 24px;">🎟️ Your Event QR Code</h1>
        </div>
        <div style="padding: 30px;">
          <p style="font-size: 16px;">Hi <strong>${participantName}</strong>,</p>
          <p>You're registered for:</p>
          <div style="background: rgba(255,255,255,0.1); border-radius: 8px; padding: 15px; margin: 15px 0;">
            <h2 style="color: #667eea; margin: 0 0 10px;">${eventName}</h2>
            <p style="margin: 5px 0;">📅 ${eventDate}</p>
            <p style="margin: 5px 0;">📍 ${eventLocation}</p>
          </div>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${studentPortalUrl}" style="background: linear-gradient(135deg, #667eea, #764ba2); color: white; padding: 12px 30px; border-radius: 8px; text-decoration: none; font-weight: bold; display: inline-block;">View Your QR Code</a>
          </div>
          <p style="color: #999; font-size: 13px; text-align: center;">Show this QR code at the entrance for instant check-in.</p>
        </div>
      </div>
    `
    };

    return transport.sendMail(mailOptions);
}

module.exports = { sendQrEmail, getTransporter };
