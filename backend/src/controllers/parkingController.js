const ParkingSlot = require('../models/ParkingSlot');
const ParkingRecord = require('../models/ParkingRecord');

const VEHICLE_REGEX = /^[A-Z0-9\s-]{3,20}$/;
const VALID_SLOT_TYPES = ['visitor', 'resident', 'ev', 'accessible'];
const VALID_VEHICLE_TYPES = ['car', 'bike', 'ev', 'other'];
const VALID_OWNER_TYPES = ['resident', 'visitor'];

async function listSlots(req, res, next) {
  try {
    const { slotType, status, zone } = req.query;
    const filter = {};
    if (slotType && slotType !== 'all') {
      if (!VALID_SLOT_TYPES.includes(slotType)) {
        return res.status(400).json({ success: false, message: 'Invalid slotType filter' });
      }
      filter.slotType = slotType;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (zone && String(zone).trim()) {
      filter.zone = new RegExp(String(zone).trim(), 'i');
    }

    const [slots, total, available, occupied, maintenance] = await Promise.all([
      ParkingSlot.find(filter).sort({ slotCode: 1 }),
      ParkingSlot.countDocuments(),
      ParkingSlot.countDocuments({ status: 'available' }),
      ParkingSlot.countDocuments({ status: 'occupied' }),
      ParkingSlot.countDocuments({ status: 'maintenance' }),
    ]);

    res.json({
      success: true,
      count: slots.length,
      summary: { total, available, occupied, maintenance },
      data: slots,
    });
  } catch (err) {
    next(err);
  }
}

async function createSlot(req, res, next) {
  try {
    const { slotCode, zone = 'Visitor Bay', slotType = 'visitor' } = req.body || {};
    const normalizedCode = typeof slotCode === 'string' ? slotCode.toUpperCase().trim() : '';

    if (!normalizedCode || normalizedCode.length < 2 || normalizedCode.length > 20) {
      return res.status(400).json({
        success: false,
        message: 'slotCode must be between 2 and 20 characters',
      });
    }
    if (!VALID_SLOT_TYPES.includes(slotType)) {
      return res.status(400).json({ success: false, message: 'Invalid slotType' });
    }

    const slot = await ParkingSlot.create({
      slotCode: normalizedCode,
      zone: typeof zone === 'string' && zone.trim() ? zone.trim() : 'Visitor Bay',
      slotType,
    });

    res.status(201).json({ success: true, data: slot });
  } catch (err) {
    next(err);
  }
}

async function allocateSlot(req, res, next) {
  try {
    const {
      slotId,
      slotCode,
      vehicleNumber,
      vehicleType = 'car',
      ownerType = 'visitor',
      unitNumber = '',
    } = req.body || {};

    const normalizedVehicle =
      typeof vehicleNumber === 'string' ? vehicleNumber.toUpperCase().trim() : '';
    const resolvedUnit =
      typeof unitNumber === 'string' && unitNumber.trim()
        ? unitNumber.trim()
        : (req.user.unitNumber || '').trim();

    if (!VEHICLE_REGEX.test(normalizedVehicle)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid vehicle number (3-20 alphanumeric characters)',
      });
    }
    if (!VALID_VEHICLE_TYPES.includes(vehicleType)) {
      return res.status(400).json({ success: false, message: 'Invalid vehicleType' });
    }
    if (!VALID_OWNER_TYPES.includes(ownerType)) {
      return res.status(400).json({ success: false, message: 'Invalid ownerType' });
    }
    if (!slotId && !slotCode) {
      return res.status(400).json({ success: false, message: 'slotId or slotCode is required' });
    }

    // Prevent duplicate active parking for the same vehicle
    const duplicateVehicle = await ParkingRecord.exists({
      vehicleNumber: normalizedVehicle,
      status: 'active',
    });
    if (duplicateVehicle) {
      return res.status(409).json({
        success: false,
        message: `Vehicle ${normalizedVehicle} is already parked in an active slot`,
      });
    }

    const slotLookup = slotId
      ? { _id: slotId }
      : { slotCode: String(slotCode).toUpperCase().trim() };

    const existingSlot = await ParkingSlot.findOne(slotLookup);
    if (!existingSlot) {
      return res.status(404).json({ success: false, message: 'Parking slot not found' });
    }

    if (req.user.role === 'resident' && existingSlot.slotType === 'resident' && ownerType !== 'resident') {
      return res.status(403).json({
        success: false,
        message: 'Invalid ownerType for resident parking slot',
      });
    }

    // Atomic conditional update prevents simultaneous double-allocation race conditions
    const allocatedSlot = await ParkingSlot.findOneAndUpdate(
      { _id: existingSlot._id, status: 'available' },
      {
        $set: {
          status: 'occupied',
          currentVehicle: {
            vehicleNumber: normalizedVehicle,
            vehicleType,
            ownerType,
            unitNumber: resolvedUnit,
            allocatedBy: req.user._id,
            allocatedAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!allocatedSlot) {
      return res.status(409).json({
        success: false,
        message: `Parking slot ${existingSlot.slotCode} is no longer available`,
      });
    }

    const record = await ParkingRecord.create({
      slot: allocatedSlot._id,
      slotCode: allocatedSlot.slotCode,
      vehicleNumber: normalizedVehicle,
      vehicleType,
      ownerType,
      unitNumber: resolvedUnit,
      allocatedBy: req.user._id,
      status: 'active',
      checkInAt: new Date(),
    });

    res.status(201).json({
      success: true,
      data: { slot: allocatedSlot, record },
    });
  } catch (err) {
    next(err);
  }
}

async function releaseSlot(req, res, next) {
  try {
    const slot = await ParkingSlot.findById(req.params.slotId);
    if (!slot) {
      return res.status(404).json({ success: false, message: 'Parking slot not found' });
    }

    if (slot.status !== 'occupied') {
      return res.status(400).json({
        success: false,
        message: `Parking slot ${slot.slotCode} is not currently occupied`,
      });
    }

    if (
      req.user.role === 'resident' &&
      (!slot.currentVehicle?.allocatedBy || !slot.currentVehicle.allocatedBy.equals(req.user._id))
    ) {
      return res.status(403).json({
        success: false,
        message: 'You can only release parking allocations you created',
      });
    }

    const releasedSlot = await ParkingSlot.findOneAndUpdate(
      { _id: slot._id, status: 'occupied' },
      {
        $set: {
          status: 'available',
          currentVehicle: {
            vehicleNumber: '',
            vehicleType: '',
            ownerType: '',
            unitNumber: '',
            allocatedBy: null,
            allocatedAt: null,
          },
        },
      },
      { new: true }
    );

    const record = await ParkingRecord.findOneAndUpdate(
      { slot: slot._id, status: 'active' },
      {
        $set: {
          status: 'released',
          releasedBy: req.user._id,
          checkOutAt: new Date(),
        },
      },
      { new: true, sort: { createdAt: -1 } }
    );

    res.json({
      success: true,
      message: `Slot ${slot.slotCode} released`,
      data: { slot: releasedSlot, record },
    });
  } catch (err) {
    next(err);
  }
}

async function listParkingHistory(req, res, next) {
  try {
    const { status = 'all', vehicleNumber = '' } = req.query;
    const filter = {};

    if (req.user.role === 'resident') {
      filter.$or = [{ allocatedBy: req.user._id }];
      if (req.user.unitNumber) {
        filter.$or.push({ unitNumber: req.user.unitNumber });
      }
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (vehicleNumber && String(vehicleNumber).trim()) {
      filter.vehicleNumber = new RegExp(String(vehicleNumber).trim(), 'i');
    }

    const history = await ParkingRecord.find(filter)
      .populate('allocatedBy', 'name role')
      .populate('releasedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: history.length, data: history });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listSlots,
  createSlot,
  allocateSlot,
  releaseSlot,
  listParkingHistory,
};
