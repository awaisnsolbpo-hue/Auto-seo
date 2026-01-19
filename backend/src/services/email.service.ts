import nodemailer from 'nodemailer';
import logger from '../utils/logger';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

export async function sendEmail(
  to: string,
  subject: string,
  html: string,
  text?: string
): Promise<void> {
  try {
    await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'AutoSEO <noreply@autoseo.com>',
      to,
      subject,
      text: text || html.replace(/<[^>]*>/g, ''),
      html,
    });
    logger.info(`Email sent to ${to}`);
  } catch (error) {
    logger.error('Failed to send email:', error);
    throw error;
  }
}

export async function sendWelcomeEmail(email: string, firstName: string): Promise<void> {
  const html = `
    <h1>Welcome to AutoSEO, ${firstName}!</h1>
    <p>Your account has been created successfully.</p>
    <p>Start optimizing your websites today!</p>
  `;
  await sendEmail(email, 'Welcome to AutoSEO', html);
}

export async function sendPasswordResetEmail(email: string, resetToken: string): Promise<void> {
  const resetUrl = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
  const html = `
    <h1>Password Reset Request</h1>
    <p>Click the link below to reset your password:</p>
    <a href="${resetUrl}">${resetUrl}</a>
    <p>This link will expire in 1 hour.</p>
  `;
  await sendEmail(email, 'Password Reset Request', html);
}
