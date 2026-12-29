const EmergencySos = require('../models/EmergencySos');
const Alert = require('../models/Alert');
const User = require('../models/User');
const { dispatchNotification } = require('../services/notificationService');

const VALID_EMERGENCY_TYPES = ['medical', 'fire', 'security', 'intruder', 'other'];
const DUPLICATE_WINDOW_MS = 60 * 1000;

async function triggerSos(req, res, next) {
  try {
    if (req.user.role === 'guard' && req.user.guardPermissions?.canCreateAlerts === false) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to trigger emergency alerts',
      });
    }

    const { emergencyType, notes = '', location } = req.body || {};

    if (!emergencyType || !VALID_EMERGENCY_TYPES.includes(emergencyType)) {
      return res.status(400).json({
        success: false,
        message: `emergencyType must be one of: ${VALID_EMERGENCY_TYPES.join(', ')}`,
      });
    }

    if (typeof notes !== 'string' || notes.trim().length > 300) {
      return res.status(400).json({
        success: false,
        message: 'Notes must be 300 characters or fewer',
      });
    }

    // Prevent accidental duplicate SOS within 60 seconds
    const recentCutoff = new Date(Date.now() - DUPLICATE_WINDOW_MS);
    const recentDuplicate = await EmergencySos.findOne({
      triggeredBy: req.user._id,
      status: 'active',
      createdAt: { $gte: recentCutoff },
    });

    if (recentDuplicate) {
      return res.status(409).json({
        success: false,
        message: 'An active SOS alert was already triggered recently. Help has been notified.',
      });
    }

    const parsedLocation = {
      permissionGranted: Boolean(location?.permissionGranted),
      latitude: null,
      longitude: null,
      addressLabel: typeof location?.addressLabel === 'string' ? location.addressLabel.trim() : '',
    };

    if (parsedLocation.permissionGranted && location?.latitude !== undefined && location?.longitude !== undefined) {
      const lat = Number(location.latitude);
      const lng = Number(location.longitude);
      if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lng) || lng < -180 || lng > 180) {
        return res.status(400).json({
          success: false,
          message: 'Invalid GPS coordinates provided',
        });
      }
      parsedLocation.latitude = lat;
      parsedLocation.longitude = lng;
    }

    const recipients = await User.find({
      role: { $in: ['admin', 'guard'] },
      isActive: true,
      _id: { $ne: req.user._id },
    }).select('_id name role');

    const now = new Date();
    const notifiedRecipients = recipients.map((r) => ({
      user: r._id,
      name: r.name,
      role: r.role,
      deliveredAt: now,
    }));

    const sos = await EmergencySos.create({
      triggeredBy: req.user._id,
      reporterName: req.user.name,
      reporterRole: req.user.role,
      unitNumber: req.user.unitNumber || req.user.assignedGate || '',
      emergencyType,
      notes: notes.trim(),
      location: parsedLocation,
      notifiedRecipients,
      triggeredAt: now,
    });

    await Alert.create({
      title: `SOS (${emergencyType.toUpperCase()}) — ${req.user.name}`,
      description: notes.trim() || `Emergency SOS triggered by ${req.user.name} (${req.user.unitNumber || 'Gate'})`,
      severity: 'critical',
      gateLocation: req.user.unitNumber || req.user.assignedGate || 'Community',
      reportedBy: req.user._id,
    });

    await dispatchNotification({
      recipientIds: recipients.map((r) => r._id),
      type: 'emergency_alert',
      title: `Emergency SOS (${emergencyType.toUpperCase()})`,
      message: `${req.user.name} (${req.user.unitNumber || 'Gate'}) triggered an emergency alert.`,
      dedupKey: `sos:${sos._id}`,
      metadata: { resourceType: 'EmergencySos', resourceId: String(sos._id) },
    });

    res.status(201).json({
      success: true,
      message: `Emergency SOS sent to ${notifiedRecipients.length} responder(s)`,
      data: sos,
    });
  } catch (err) {
    next(err);
  }
}

async function listSosHistory(req, res, next) {
  try {
    const { status } = req.query;
    const filter = {};

    if (req.user.role === 'resident') {
      filter.triggeredBy = req.user._id;
    }

    if (status && status !== 'all') {
      if (!['active', 'acknowledged', 'resolved'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid SOS status filter' });
      }
      filter.status = status;
    }

    const history = await EmergencySos.find(filter)
      .populate('acknowledgedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: history.length, data: history });
  } catch (err) {
    next(err);
  }
}

async function updateSosStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!['acknowledged', 'resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be acknowledged or resolved',
      });
    }

    const sos = await EmergencySos.findById(req.params.id);
    if (!sos) {
      return res.status(404).json({ success: false, message: 'SOS alert not found' });
    }

    sos.status = status;
    if (status === 'acknowledged') {
      sos.acknowledgedBy = req.user._id;
      sos.acknowledgedAt = new Date();
    } else if (status === 'resolved') {
      sos.resolvedBy = req.user._id;
      sos.resolvedAt = new Date();
    }

    await sos.save();
    res.json({ success: true, data: sos });
  } catch (err) {
    next(err);
  }
}

module.exports = { triggerSos, listSosHistory, updateSosStatus };
