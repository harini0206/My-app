const mongoose = require('mongoose');

const visitorLogSchema = new mongoose.Schema(
  {
    visitorName: {
      type: String,
      required: [true, 'Visitor name is required'],
      trim: true,
      maxlength: 120,
    },
    visitorPhone: {
      type: String,
      required: [true, 'Visitor phone is required'],
      trim: true,
    },
    purpose: {
      type: String,
      enum: ['guest', 'delivery', 'maintenance', 'cab', 'other'],
      default: 'guest',
    },
    vehicleNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    unitNumber: {
      type: String,
      required: [true, 'Target unit number is required'],
      trim: true,
    },
    hostResident: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    hostName: {
      type: String,
      trim: true,
      maxlength: 100,
      default: '',
    },
    loggedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    passCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    entryType: {
      type: String,
      enum: ['pre_approved', 'walk_in'],
      default: 'pre_approved',
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'checked_in', 'checked_out', 'denied', 'expired'],
      default: 'approved',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    expectedAt: {
      type: Date,
      default: Date.now,
    },
    checkInAt: {
      type: Date,
      default: null,
    },
    checkOutAt: {
      type: Date,
      default: null,
    },
    qrTokenHash: {
      type: String,
      select: false,
      default: null,
    },
    qrExpiresAt: {
      type: Date,
      default: null,
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

visitorLogSchema.index({ unitNumber: 1, createdAt: -1 });
visitorLogSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('VisitorLog', visitorLogSchema);
