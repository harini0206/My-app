const mongoose = require('mongoose');

const parkingSlotSchema = new mongoose.Schema(
  {
    slotCode: {
      type: String,
      required: [true, 'Slot code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
    zone: {
      type: String,
      trim: true,
      maxlength: 50,
      default: 'Visitor Bay',
    },
    slotType: {
      type: String,
      enum: ['visitor', 'resident', 'ev', 'accessible'],
      default: 'visitor',
    },
    status: {
      type: String,
      enum: ['available', 'occupied', 'maintenance'],
      default: 'available',
    },
    currentVehicle: {
      vehicleNumber: { type: String, default: '' },
      vehicleType: { type: String, default: '' },
      ownerType: { type: String, default: '' },
      unitNumber: { type: String, default: '' },
      allocatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
      allocatedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

parkingSlotSchema.index({ status: 1, slotType: 1 });

module.exports = mongoose.model('ParkingSlot', parkingSlotSchema);
