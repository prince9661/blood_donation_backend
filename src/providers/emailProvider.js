import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.SMTP_HOST) return null;

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER
      ? {
          user: env.SMTP_USER,
          pass: env.SMTP_PASS,
        }
      : undefined,
  });

  return transporter;
}

export async function sendEmail({ to, subject, text, html }) {
  const smtp = getTransporter();
  if (!smtp) {
    logger.info(
      {
        provider: 'console-email-fallback',
        to,
        subject,
        text,
      },
      'SMTP not configured; email logged instead of sent'
    );
    return { delivered: false, mode: 'console' };
  }

  const info = await smtp.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  logger.info({ messageId: info.messageId, to, subject }, 'Email sent via SMTP');
  return { delivered: true, mode: 'smtp', messageId: info.messageId };
}

