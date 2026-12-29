const mongoose = require('mongoose');

const parkingRecordSchema = new mongoose.Schema(
  {
    slot: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ParkingSlot',
      required: true,
    },
    slotCode: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    vehicleNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
    },
    vehicleType: {
      type: String,
      enum: ['car', 'bike', 'ev', 'other'],
      default: 'car',
    },
    ownerType: {
      type: String,
      enum: ['resident', 'visitor'],
      default: 'visitor',
    },
    unitNumber: {
      type: String,
      trim: true,
      default: '',
    },
    allocatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    releasedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'released'],
      default: 'active',
    },
    checkInAt: {
      type: Date,
      default: Date.now,
    },
    checkOutAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

parkingRecordSchema.index({ vehicleNumber: 1, status: 1 });
parkingRecordSchema.index({ unitNumber: 1, createdAt: -1 });

module.exports = mongoose.model('ParkingRecord', parkingRecordSchema);
