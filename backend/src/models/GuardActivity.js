const mongoose = require('mongoose');

const guardActivitySchema = new mongoose.Schema(
  {
    guard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'shift_started',
        'shift_ended',
        'pass_verified',
        'visitor_checked_in',
        'visitor_checked_out',
        'walk_in_logged',
        'duty_status_changed',
        'permissions_updated',
      ],
      required: true,
    },
    details: {
      type: String,
      required: true,
      trim: true,
      maxlength: 300,
    },
    gateLocation: {
      type: String,
      trim: true,
      default: 'Main Gate',
    },
    visitorLog: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitorLog',
      default: null,
    },
  },
  { timestamps: true }
);

guardActivitySchema.index({ guard: 1, createdAt: -1 });

module.exports = mongoose.model('GuardActivity', guardActivitySchema);
