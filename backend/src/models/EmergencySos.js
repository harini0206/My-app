const mongoose = require('mongoose');

const emergencySosSchema = new mongoose.Schema(
  {
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reporterName: {
      type: String,
      required: true,
      trim: true,
    },
    reporterRole: {
      type: String,
      enum: ['resident', 'guard', 'admin'],
      required: true,
    },
    unitNumber: {
      type: String,
      trim: true,
      default: '',
    },
    emergencyType: {
      type: String,
      enum: ['medical', 'fire', 'security', 'intruder', 'other'],
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    location: {
      permissionGranted: { type: Boolean, default: false },
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      addressLabel: { type: String, trim: true, default: '' },
    },
    status: {
      type: String,
      enum: ['active', 'acknowledged', 'resolved'],
      default: 'active',
    },
    notifiedRecipients: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        name: { type: String },
        role: { type: String },
        deliveredAt: { type: Date, default: Date.now },
      },
    ],
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    acknowledgedAt: {
      type: Date,
      default: null,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    triggeredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

emergencySosSchema.index({ triggeredBy: 1, createdAt: -1 });
emergencySosSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('EmergencySos', emergencySosSchema);
