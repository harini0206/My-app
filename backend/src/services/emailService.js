const nodemailer = require('nodemailer');
const env = require('../config/env');

let customTransport = null;

/**
 * Allow injecting a custom nodemailer transport (e.g. for testing or Ethereal).
 */
function setEmailTransport(transport) {
  customTransport = transport;
}

function getTransport() {
  if (customTransport) return customTransport;
  if (!env.smtpHost) {
    throw new Error('Email provider is not configured (SMTP_HOST is missing)');
  }

  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpSecure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: env.smtpUser
      ? { user: env.smtpUser, pass: env.smtpPass }
      : undefined,
  });
}

async function verifyEmailTransport() {
  const transport = getTransport();
  if (typeof transport.verify === 'function') {
    await transport.verify();
  }
  return true;
}

async function sendMail({ to, subject, text, html }) {
  const transport = getTransport();
  const info = await transport.sendMail({
    from: env.emailFrom,
    to,
    subject,
    text,
    html,
  });

  if (Array.isArray(info.rejected) && info.rejected.length > 0) {
    throw new Error(`Email delivery rejected for recipient: ${to}`);
  }
  if (Array.isArray(info.accepted) && info.accepted.length === 0) {
    throw new Error('Email provider did not accept the message');
  }
  return info;
}

async function sendVerificationEmail({ to, name, token }) {
  const verifyUrl = `${env.appBaseUrl}/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail({
    to,
    subject: 'Verify your Visora email address',
    text: `Hi ${name},\n\nVerify your Visora account by opening this link (expires in 24 hours):\n${verifyUrl}\n\nVerification Token: ${token}\n`,
    html: `<p>Hi ${name},</p><p>Verify your Visora account using the link below (expires in 24 hours):</p><p><a href="${verifyUrl}">Verify Email Address</a></p><p>Or enter token: <strong>${token}</strong></p>`,
  });
}

async function sendPasswordResetEmail({ to, name, token }) {
  const resetUrl = `${env.appBaseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to,
    subject: 'Reset your Visora password',
    text: `Hi ${name},\n\nReset your Visora password using this single-use link (expires in 15 minutes):\n${resetUrl}\n\nReset Token: ${token}\n\nIf you did not request this, you can safely ignore this email.\n`,
    html: `<p>Hi ${name},</p><p>Reset your Visora password using this single-use link (expires in 15 minutes):</p><p><a href="${resetUrl}">Reset Password</a></p><p>Or enter token: <strong>${token}</strong></p><p>If you did not request this, you can safely ignore this email.</p>`,
  });
}

module.exports = {
  setEmailTransport,
  verifyEmailTransport,
  sendMail,
  sendVerificationEmail,
  sendPasswordResetEmail,
};
