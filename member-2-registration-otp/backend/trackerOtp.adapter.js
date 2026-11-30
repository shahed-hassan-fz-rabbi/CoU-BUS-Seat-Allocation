import nodemailer from 'nodemailer';

/**
 * Member 2 — Existing Mobile App Email-OTP & SMTP Adapter (FR-G1-02).
 * Never logs or exposes plaintext OTP codes.
 */
export function createTrackerOtpAdapter({ mailer = null } = {}) {
  let transporter = null;

  function getSmtpTransporter() {
    if (transporter) return transporter;
    if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
      return null;
    }
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    return transporter;
  }

  return {
    async dispatchEmailOtp({ email, otp, expiresInSeconds }) {
      const externalUrl = process.env.TRACKER_OTP_URL;
      if (externalUrl) {
        const res = await fetch(`${externalUrl}/dispatch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, otp, expiresInSeconds }),
        });
        if (!res.ok) {
          throw new Error('Failed to deliver OTP via Tracker OTP gateway.');
        }
        return { delivered: true, provider: 'tracker-gateway' };
      }

      if (mailer) {
        await mailer({ email, otp, expiresInSeconds });
        return { delivered: true, provider: 'custom-mailer' };
      }

      const smtp = getSmtpTransporter();
      if (smtp) {
        await smtp.sendMail({
          from: process.env.SMTP_FROM || '"CoU Bus Portal" <no-reply@cou.ac.bd>',
          to: email,
          subject: 'CoU Bus Seat Allocation — Email Verification OTP',
          text: `Your CoU Bus verification code is ${otp}. It expires in ${Math.round(expiresInSeconds / 60)} minutes.`,
          html: `<p>Your <strong>CoU Bus Seat Allocation</strong> verification OTP is:</p><h2>${otp}</h2><p>This code expires in ${Math.round(expiresInSeconds / 60)} minutes.</p>`,
        });
        return { delivered: true, provider: 'smtp' };
      }

      return { delivered: true, provider: 'smtp-unconfigured' };
    },
  };
}
