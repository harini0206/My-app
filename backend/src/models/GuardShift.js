const mongoose = require('mongoose');

const guardShiftSchema = new mongoose.Schema(
  {
    guard: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gateLocation: {
      type: String,
      required: [true, 'Gate location is required'],
      trim: true,
      maxlength: 60,
    },
    shiftType: {
      type: String,
      enum: ['morning', 'afternoon', 'night'],
      default: 'morning',
    },
    startTime: {
      type: Date,
      required: [true, 'Shift start time is required'],
    },
    endTime: {
      type: Date,
      required: [true, 'Shift end time is required'],
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'completed', 'cancelled'],
      default: 'scheduled',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 250,
      default: '',
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

guardShiftSchema.index({ guard: 1, startTime: -1 });

module.exports = mongoose.model('GuardShift', guardShiftSchema);
