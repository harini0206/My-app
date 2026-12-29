const User = require('../models/User');
const GuardShift = require('../models/GuardShift');
const GuardActivity = require('../models/GuardActivity');
const { sanitizeUser } = require('../utils/sanitizeUser');

const VALID_DUTY_STATUSES = ['on_duty', 'off_duty', 'on_break'];
const VALID_SHIFT_TYPES = ['morning', 'afternoon', 'night'];
const VALID_SHIFT_STATUSES = ['scheduled', 'active', 'completed', 'cancelled'];

async function recordGuardActivity({ guardId, action, details, gateLocation = 'Main Gate', visitorLog = null }) {
  try {
    await GuardActivity.create({
      guard: guardId,
      action,
      details,
      gateLocation,
      visitorLog,
    });
  } catch (_err) {
    // Non-blocking audit log
  }
}

async function listGuards(_req, res, next) {
  try {
    const guards = await User.find({ role: 'guard' }).sort({ createdAt: -1 });
    res.json({
      success: true,
      count: guards.length,
      data: guards.map(sanitizeUser),
    });
  } catch (err) {
    next(err);
  }
}

async function manageGuard(req, res, next) {
  try {
    const guard = await User.findById(req.params.id);
    if (!guard || guard.role !== 'guard') {
      return res.status(404).json({ success: false, message: 'Security guard not found' });
    }

    const { dutyStatus, assignedGate, badgeNumber, isActive, guardPermissions } = req.body || {};

    if (dutyStatus !== undefined) {
      if (!VALID_DUTY_STATUSES.includes(dutyStatus)) {
        return res.status(400).json({ success: false, message: 'Invalid dutyStatus value' });
      }
      guard.dutyStatus = dutyStatus;
    }

    if (assignedGate !== undefined) {
      if (typeof assignedGate !== 'string' || !assignedGate.trim() || assignedGate.trim().length > 60) {
        return res.status(400).json({ success: false, message: 'Assigned gate must be 1-60 characters' });
      }
      guard.assignedGate = assignedGate.trim();
    }

    if (badgeNumber !== undefined) {
      guard.badgeNumber = String(badgeNumber).trim();
    }

    if (typeof isActive === 'boolean') {
      guard.isActive = isActive;
    }

    if (guardPermissions && typeof guardPermissions === 'object') {
      const current = guard.guardPermissions || {};
      guard.guardPermissions = {
        canVerifyPasses:
          typeof guardPermissions.canVerifyPasses === 'boolean'
            ? guardPermissions.canVerifyPasses
            : current.canVerifyPasses ?? true,
        canCheckInOut:
          typeof guardPermissions.canCheckInOut === 'boolean'
            ? guardPermissions.canCheckInOut
            : current.canCheckInOut ?? true,
        canCreateAlerts:
          typeof guardPermissions.canCreateAlerts === 'boolean'
            ? guardPermissions.canCreateAlerts
            : current.canCreateAlerts ?? true,
        canLogWalkIns:
          typeof guardPermissions.canLogWalkIns === 'boolean'
            ? guardPermissions.canLogWalkIns
            : current.canLogWalkIns ?? true,
      };
    }

    await guard.save();
    await recordGuardActivity({
      guardId: guard._id,
      action: 'permissions_updated',
      details: `Admin updated guard settings (Duty: ${guard.dutyStatus}, Gate: ${guard.assignedGate})`,
      gateLocation: guard.assignedGate,
    });

    res.json({
      success: true,
      message: 'Guard profile and permissions updated',
      data: sanitizeUser(guard),
    });
  } catch (err) {
    next(err);
  }
}

async function listShifts(req, res, next) {
  try {
    const { guardId, status } = req.query;
    const filter = {};

    if (req.user.role === 'guard') {
      filter.guard = req.user._id;
    } else if (guardId) {
      filter.guard = guardId;
    }

    if (status && status !== 'all') {
      if (!VALID_SHIFT_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid shift status filter' });
      }
      filter.status = status;
    }

    const shifts = await GuardShift.find(filter)
      .populate('guard', 'name email badgeNumber dutyStatus assignedGate')
      .populate('assignedBy', 'name')
      .sort({ startTime: -1 })
      .limit(50);

    res.json({ success: true, count: shifts.length, data: shifts });
  } catch (err) {
    next(err);
  }
}

async function createShift(req, res, next) {
  try {
    const { guardId, gateLocation, shiftType = 'morning', startTime, endTime, notes = '' } = req.body || {};

    if (!guardId || !gateLocation || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'guardId, gateLocation, startTime, and endTime are required',
      });
    }

    if (!VALID_SHIFT_TYPES.includes(shiftType)) {
      return res.status(400).json({ success: false, message: 'Invalid shiftType' });
    }

    const start = new Date(startTime);
    const end = new Date(endTime);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ success: false, message: 'Invalid shift startTime or endTime' });
    }
    if (start >= end) {
      return res.status(400).json({ success: false, message: 'Shift endTime must be after startTime' });
    }

    const guard = await User.findById(guardId);
    if (!guard || guard.role !== 'guard') {
      return res.status(400).json({ success: false, message: 'Assigned user must be an active security guard' });
    }

    const shift = await GuardShift.create({
      guard: guard._id,
      gateLocation: gateLocation.trim(),
      shiftType,
      startTime: start,
      endTime: end,
      notes: String(notes).trim(),
      assignedBy: req.user._id,
    });

    const populated = await shift.populate('guard', 'name email badgeNumber dutyStatus assignedGate');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function updateShiftStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!VALID_SHIFT_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid shift status' });
    }

    const shift = await GuardShift.findById(req.params.id);
    if (!shift) {
      return res.status(404).json({ success: false, message: 'Shift not found' });
    }

    if (req.user.role === 'guard') {
      if (!shift.guard.equals(req.user._id)) {
        return res.status(403).json({ success: false, message: 'You can only update your own shifts' });
      }
      if (!['active', 'completed'].includes(status)) {
        return res.status(403).json({ success: false, message: 'Guards can only start or complete shifts' });
      }
    }

    shift.status = status;
    await shift.save();

    if (status === 'active') {
      await User.findByIdAndUpdate(shift.guard, {
        dutyStatus: 'on_duty',
        assignedGate: shift.gateLocation,
      });
      await recordGuardActivity({
        guardId: shift.guard,
        action: 'shift_started',
        details: `Started ${shift.shiftType} shift at ${shift.gateLocation}`,
        gateLocation: shift.gateLocation,
      });
    } else if (status === 'completed') {
      await User.findByIdAndUpdate(shift.guard, { dutyStatus: 'off_duty' });
      await recordGuardActivity({
        guardId: shift.guard,
        action: 'shift_ended',
        details: `Completed ${shift.shiftType} shift at ${shift.gateLocation}`,
        gateLocation: shift.gateLocation,
      });
    }

    const populated = await shift.populate('guard', 'name email badgeNumber dutyStatus assignedGate');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function updateMyDutyStatus(req, res, next) {
  try {
    const { dutyStatus } = req.body || {};
    if (!VALID_DUTY_STATUSES.includes(dutyStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid dutyStatus value' });
    }

    const guard = await User.findByIdAndUpdate(
      req.user._id,
      { dutyStatus },
      { new: true }
    );

    await recordGuardActivity({
      guardId: req.user._id,
      action: 'duty_status_changed',
      details: `Duty status changed to ${dutyStatus}`,
      gateLocation: guard.assignedGate || 'Main Gate',
    });

    res.json({ success: true, user: sanitizeUser(guard) });
  } catch (err) {
    next(err);
  }
}

async function listGuardActivities(req, res, next) {
  try {
    const { guardId } = req.query;
    const filter = {};

    if (req.user.role === 'guard') {
      filter.guard = req.user._id;
    } else if (guardId) {
      filter.guard = guardId;
    }

    const activities = await GuardActivity.find(filter)
      .populate('guard', 'name badgeNumber assignedGate')
      .populate('visitorLog', 'visitorName unitNumber passCode')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: activities.length, data: activities });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  recordGuardActivity,
  listGuards,
  manageGuard,
  listShifts,
  createShift,
  updateShiftStatus,
  updateMyDutyStatus,
  listGuardActivities,
};
