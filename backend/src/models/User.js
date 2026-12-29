const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['resident', 'guard', 'admin'],
      default: 'resident',
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    unitNumber: {
      type: String,
      trim: true,
      default: '',
    },
    block: {
      type: String,
      trim: true,
      default: '',
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyContact: {
      type: String,
      trim: true,
      default: '',
    },
    badgeNumber: {
      type: String,
      trim: true,
      default: '',
    },
    dutyStatus: {
      type: String,
      enum: ['on_duty', 'off_duty', 'on_break'],
      default: 'off_duty',
    },
    assignedGate: {
      type: String,
      trim: true,
      default: 'Main Gate',
    },
    guardPermissions: {
      canVerifyPasses: { type: Boolean, default: true },
      canCheckInOut: { type: Boolean, default: true },
      canCreateAlerts: { type: Boolean, default: true },
      canLogWalkIns: { type: Boolean, default: true },
    },
    pushToken: {
      type: String,
      trim: true,
      default: '',
    },
    notificationPreferences: {
      inApp: { type: Boolean, default: true },
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: false },
      visitorUpdates: { type: Boolean, default: true },
      emergencyAlerts: { type: Boolean, default: true },
      securityIncidents: { type: Boolean, default: true },
    },
    directoryPrivacy: {
      listed: { type: Boolean, default: true },
      showPhone: { type: Boolean, default: false },
      showEmail: { type: Boolean, default: false },
      showBlock: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    emailVerificationExpires: {
      type: Date,
      select: false,
      default: null,
    },
    lastVerificationSentAt: {
      type: Date,
      select: false,
      default: null,
    },
    passwordResetTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    passwordResetExpires: {
      type: Date,
      select: false,
      default: null,
    },
    lastPasswordResetSentAt: {
      type: Date,
      select: false,
      default: null,
    },
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
