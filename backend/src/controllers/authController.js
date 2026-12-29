const jwt = require('jsonwebtoken');
const User = require('../models/User');
const env = require('../config/env');
const { createSingleUseToken, hashToken } = require('../utils/tokens');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../services/emailService');
const { sanitizeUser } = require('../utils/sanitizeUser');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = ['resident', 'guard', 'admin'];
const RESEND_COOLDOWN_MS = 60 * 1000;
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must contain at least one lowercase letter';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number';
  }
  if (!/[!@#$%^&*(),.?":{}|<>_\-+=~`[\]\\/;']/.test(password)) {
    return 'Password must contain at least one special character';
  }
  return null;
}

function signToken(user) {
  return jwt.sign(
    { id: user._id, role: user.role, tv: user.tokenVersion },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password, role, phone, unitNumber, block } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';
    const trimmedName = typeof name === 'string' ? name.trim() : '';

    if (!trimmedName || !normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password are required',
      });
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid role specified',
      });
    }

    const existing = await User.exists({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const { rawToken, tokenHash } = createSingleUseToken();
    const user = await User.create({
      name: trimmedName,
      email: normalizedEmail,
      password,
      role: role || 'resident',
      phone: phone || '',
      unitNumber: unitNumber || '',
      block: block || '',
      isEmailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: new Date(Date.now() + EMAIL_VERIFY_TTL_MS),
    });

    let emailSent = false;
    try {
      await sendVerificationEmail({ to: user.email, name: user.name, token: rawToken });
      user.lastVerificationSentAt = new Date();
      await user.save();
      emailSent = true;
    } catch (_err) {
      user.emailVerificationTokenHash = null;
      user.emailVerificationExpires = null;
      await user.save();
    }

    const token = signToken(user);
    res.status(201).json({
      success: true,
      emailSent,
      message: emailSent
        ? 'Account created. Verification email sent.'
        : 'Account created, but verification email could not be delivered right now.',
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = typeof email === 'string' ? email.toLowerCase().trim() : '';

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required',
      });
    }

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Account is deactivated. Contact admin.',
      });
    }

    const token = signToken(user);
    res.json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const rawToken = req.body?.token || req.query?.token || '';
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required',
      });
    }

    const tokenHash = hashToken(rawToken.trim());
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Verification link is invalid or has expired',
      });
    }

    user.isEmailVerified = true;
    user.emailVerificationTokenHash = null;
    user.emailVerificationExpires = null;
    await user.save();

    res.json({
      success: true,
      message: 'Email verified successfully',
    });
  } catch (err) {
    next(err);
  }
}

async function resendVerification(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    const genericMessage =
      'If an unverified account with that email exists, a verification link has been sent.';
    const user = await User.findOne({ email: normalizedEmail }).select('+lastVerificationSentAt');

    if (!user || user.isEmailVerified) {
      return res.json({ success: true, message: genericMessage });
    }

    if (
      user.lastVerificationSentAt &&
      Date.now() - user.lastVerificationSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return res.status(429).json({
        success: false,
        message: 'Please wait at least 60 seconds before requesting another verification email.',
      });
    }

    const { rawToken, tokenHash } = createSingleUseToken();
    user.emailVerificationTokenHash = tokenHash;
    user.emailVerificationExpires = new Date(Date.now() + EMAIL_VERIFY_TTL_MS);

    try {
      await sendVerificationEmail({ to: user.email, name: user.name, token: rawToken });
      user.lastVerificationSentAt = new Date();
      await user.save();
    } catch (_err) {
      user.emailVerificationTokenHash = null;
      user.emailVerificationExpires = null;
      await user.save();
      return res.status(502).json({
        success: false,
        message: 'Unable to deliver verification email right now. Please try again later.',
      });
    }

    res.json({ success: true, message: genericMessage });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const normalizedEmail =
      typeof req.body?.email === 'string' ? req.body.email.toLowerCase().trim() : '';

    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid email address',
      });
    }

    const genericMessage =
      'If an account with that email exists, a password reset link has been sent.';
    const user = await User.findOne({ email: normalizedEmail }).select('+lastPasswordResetSentAt');

    if (!user || !user.isActive) {
      return res.json({ success: true, message: genericMessage });
    }

    if (
      user.lastPasswordResetSentAt &&
      Date.now() - user.lastPasswordResetSentAt.getTime() < RESEND_COOLDOWN_MS
    ) {
      return res.status(429).json({
        success: false,
        message: 'Please wait at least 60 seconds before requesting another password reset.',
      });
    }

    const { rawToken, tokenHash } = createSingleUseToken();
    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    try {
      await sendPasswordResetEmail({ to: user.email, name: user.name, token: rawToken });
      user.lastPasswordResetSentAt = new Date();
      await user.save();
    } catch (_err) {
      user.passwordResetTokenHash = null;
      user.passwordResetExpires = null;
      await user.save();
      return res.status(502).json({
        success: false,
        message: 'Unable to deliver password reset email right now. Please try again later.',
      });
    }

    res.json({ success: true, message: genericMessage });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token: rawToken, password } = req.body || {};
    if (!rawToken || typeof rawToken !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Password reset token is required',
      });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    const tokenHash = hashToken(rawToken.trim());
    const user = await User.findOne({
      passwordResetTokenHash: tokenHash,
      passwordResetExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Password reset link is invalid or has expired',
      });
    }

    user.password = password;
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.tokenVersion += 1;
    await user.save();

    res.json({
      success: true,
      message: 'Password reset successfully. Please sign in with your new password.',
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
    res.json({
      success: true,
      message: 'Logged out successfully',
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res) {
  res.json({
    success: true,
    user: sanitizeUser(req.user),
  });
}

module.exports = {
  register,
  login,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  logout,
  getMe,
};
