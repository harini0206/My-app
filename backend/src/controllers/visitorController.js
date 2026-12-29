const VisitorLog = require('../models/VisitorLog');
const User = require('../models/User');
const { generatePassCode } = require('../utils/passCode');
const { createSingleUseToken, hashToken } = require('../utils/tokens');
const { recordGuardActivity } = require('./guardController');
const { dispatchNotification } = require('../services/notificationService');

const QR_PASS_TTL_MS = 12 * 60 * 60 * 1000;

function extractQrToken(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  if (raw.startsWith('visora://')) {
    try {
      const url = new URL(raw);
      return url.searchParams.get('token') || '';
    } catch (_err) {
      return '';
    }
  }
  return raw;
}

function issueQrForVisitor(visitor, ttlMs = QR_PASS_TTL_MS) {
  const { rawToken, tokenHash } = createSingleUseToken();
  const baseTime = Math.max(
    Date.now(),
    visitor.expectedAt ? new Date(visitor.expectedAt).getTime() : Date.now()
  );
  const expiresAt = new Date(baseTime + ttlMs);
  visitor.qrTokenHash = tokenHash;
  visitor.qrExpiresAt = expiresAt;
  return {
    qrToken: rawToken,
    qrExpiresAt: expiresAt,
    qrData: `visora://pass?code=${encodeURIComponent(visitor.passCode)}&token=${encodeURIComponent(rawToken)}`,
  };
}

const PHONE_REGEX = /^\+?[0-9\s\-()]{7,20}$/;
const VEHICLE_REGEX = /^[A-Za-z0-9\s-]{3,20}$/;
const VALID_PURPOSES = ['guest', 'delivery', 'maintenance', 'cab', 'other'];
const VALID_STATUSES = ['pending', 'approved', 'checked_in', 'checked_out', 'denied', 'expired'];
const VALID_SORT_FIELDS = ['createdAt', 'expectedAt', 'checkInAt', 'checkOutAt', 'visitorName', 'unitNumber'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function computeDurationMinutes(doc) {
  if (!doc.checkInAt) return null;
  const end = doc.checkOutAt ? new Date(doc.checkOutAt) : new Date();
  const diffMs = Math.max(0, end.getTime() - new Date(doc.checkInAt).getTime());
  return Math.round(diffMs / 60000);
}

async function createUniquePassCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const candidate = generatePassCode(6);
    const exists = await VisitorLog.exists({ passCode: candidate });
    if (!exists) return candidate;
  }
  return generatePassCode(8);
}

async function listVisitors(req, res, next) {
  try {
    const {
      status,
      purpose,
      visitorName,
      visitorPhone,
      unitNumber,
      startDate,
      endDate,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
      page = '1',
      limit = '20',
    } = req.query;

    const pageNum = Number(page);
    const limitNum = Number(limit);

    if (!Number.isInteger(pageNum) || pageNum < 1) {
      return res.status(400).json({ success: false, message: 'Page must be a positive integer' });
    }
    if (!Number.isInteger(limitNum) || limitNum < 1 || limitNum > 100) {
      return res.status(400).json({ success: false, message: 'Limit must be an integer between 1 and 100' });
    }
    if (!VALID_SORT_FIELDS.includes(sortBy)) {
      return res.status(400).json({
        success: false,
        message: `Invalid sortBy field. Allowed: ${VALID_SORT_FIELDS.join(', ')}`,
      });
    }
    if (!['asc', 'desc'].includes(sortOrder)) {
      return res.status(400).json({ success: false, message: 'sortOrder must be asc or desc' });
    }
    if (status && status !== 'all' && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status filter' });
    }
    if (purpose && purpose !== 'all' && !VALID_PURPOSES.includes(purpose)) {
      return res.status(400).json({ success: false, message: 'Invalid purpose filter' });
    }

    const andConditions = [];

    if (req.user.role === 'resident') {
      const residentScope = [{ hostResident: req.user._id }];
      if (req.user.unitNumber) {
        residentScope.push({ unitNumber: req.user.unitNumber });
      }
      andConditions.push({ $or: residentScope });
    }

    if (status && status !== 'all') {
      andConditions.push({ status });
    }
    if (purpose && purpose !== 'all') {
      andConditions.push({ purpose });
    }
    if (visitorName && String(visitorName).trim()) {
      andConditions.push({ visitorName: new RegExp(escapeRegex(String(visitorName).trim()), 'i') });
    }
    if (visitorPhone && String(visitorPhone).trim()) {
      andConditions.push({ visitorPhone: new RegExp(escapeRegex(String(visitorPhone).trim()), 'i') });
    }
    if (unitNumber && String(unitNumber).trim()) {
      andConditions.push({ unitNumber: new RegExp(escapeRegex(String(unitNumber).trim()), 'i') });
    }

    if (startDate || endDate) {
      const dateQuery = {};
      if (startDate) {
        const start = new Date(startDate);
        if (Number.isNaN(start.getTime())) {
          return res.status(400).json({ success: false, message: 'Invalid startDate format' });
        }
        dateQuery.$gte = start;
      }
      if (endDate) {
        const end = new Date(endDate);
        if (Number.isNaN(end.getTime())) {
          return res.status(400).json({ success: false, message: 'Invalid endDate format' });
        }
        // If date-only string (YYYY-MM-DD), include full end day
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(endDate).trim())) {
          end.setUTCHours(23, 59, 59, 999);
        }
        dateQuery.$lte = end;
      }
      if (dateQuery.$gte && dateQuery.$lte && dateQuery.$gte > dateQuery.$lte) {
        return res.status(400).json({
          success: false,
          message: 'startDate cannot be later than endDate',
        });
      }
      andConditions.push({ createdAt: dateQuery });
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({
        $or: [
          { visitorName: regex },
          { visitorPhone: regex },
          { unitNumber: regex },
          { passCode: regex },
          { vehicleNumber: regex },
          { hostName: regex },
        ],
      });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};
    const sortSpec = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };
    const skip = (pageNum - 1) * limitNum;

    const [total, visitors, summaryAgg] = await Promise.all([
      VisitorLog.countDocuments(filter),
      VisitorLog.find(filter)
        .populate('hostResident', 'name unitNumber block')
        .populate('loggedBy', 'name role')
        .sort(sortSpec)
        .skip(skip)
        .limit(limitNum)
        .lean(),
      VisitorLog.aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            insideNow: { $sum: { $cond: [{ $eq: ['$status', 'checked_in'] }, 1, 0] } },
            pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
            approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
            checkedOut: { $sum: { $cond: [{ $eq: ['$status', 'checked_out'] }, 1, 0] } },
            denied: { $sum: { $cond: [{ $eq: ['$status', 'denied'] }, 1, 0] } },
            avgDurationMs: {
              $avg: {
                $cond: [
                  { $and: [{ $ne: ['$checkInAt', null] }, { $ne: ['$checkOutAt', null] }] },
                  { $subtract: ['$checkOutAt', '$checkInAt'] },
                  null,
                ],
              },
            },
          },
        },
      ]),
    ]);

    const enrichedVisitors = visitors.map((v) => ({
      ...v,
      durationMinutes: computeDurationMinutes(v),
    }));

    const agg = summaryAgg[0] || {};
    const totalPages = Math.max(1, Math.ceil(total / limitNum));

    res.json({
      success: true,
      count: enrichedVisitors.length,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages,
        hasNextPage: pageNum < totalPages,
        hasPrevPage: pageNum > 1,
      },
      summary: {
        total,
        insideNow: agg.insideNow || 0,
        pending: agg.pending || 0,
        approved: agg.approved || 0,
        checkedOut: agg.checkedOut || 0,
        denied: agg.denied || 0,
        avgDurationMinutes:
          typeof agg.avgDurationMs === 'number' ? Math.round(agg.avgDurationMs / 60000) : 0,
      },
      data: enrichedVisitors,
    });
  } catch (err) {
    next(err);
  }
}

async function getVisitorStats(req, res, next) {
  try {
    const scope = {};
    if (req.user.role === 'resident') {
      scope.$or = [{ hostResident: req.user._id }];
      if (req.user.unitNumber) {
        scope.$or.push({ unitNumber: req.user.unitNumber });
      }
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [insideNow, pendingApproval, todayTotal, checkedOut] = await Promise.all([
      VisitorLog.countDocuments({ ...scope, status: 'checked_in' }),
      VisitorLog.countDocuments({ ...scope, status: 'pending' }),
      VisitorLog.countDocuments({ ...scope, createdAt: { $gte: startOfDay } }),
      VisitorLog.countDocuments({ ...scope, status: 'checked_out' }),
    ]);

    res.json({
      success: true,
      data: { insideNow, pendingApproval, todayTotal, checkedOut },
    });
  } catch (err) {
    next(err);
  }
}

async function createVisitor(req, res, next) {
  try {
    if (req.user.role === 'guard' && req.user.guardPermissions?.canLogWalkIns === false) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to log walk-in visitors',
      });
    }

    const {
      visitorName,
      visitorPhone,
      purpose = 'guest',
      vehicleNumber = '',
      unitNumber,
      hostName = '',
      notes = '',
      expectedAt,
    } = req.body || {};

    const trimmedName = typeof visitorName === 'string' ? visitorName.trim() : '';
    const trimmedPhone = typeof visitorPhone === 'string' ? visitorPhone.trim() : '';
    const resolvedUnit = typeof unitNumber === 'string' && unitNumber.trim()
      ? unitNumber.trim()
      : (req.user.unitNumber || '').trim();
    const trimmedVehicle = typeof vehicleNumber === 'string' ? vehicleNumber.trim().toUpperCase() : '';
    const trimmedNotes = typeof notes === 'string' ? notes.trim() : '';
    const trimmedHostName = typeof hostName === 'string' ? hostName.trim() : '';

    if (!trimmedName || !trimmedPhone || !resolvedUnit) {
      return res.status(400).json({
        success: false,
        message: 'Visitor name, phone number, and apartment/unit number are required',
      });
    }

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'Visitor name must be between 2 and 120 characters',
      });
    }

    if (!PHONE_REGEX.test(trimmedPhone)) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid visitor phone number (7-20 digits)',
      });
    }

    if (!VALID_PURPOSES.includes(purpose)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid visit purpose specified',
      });
    }

    if (resolvedUnit.length > 30) {
      return res.status(400).json({
        success: false,
        message: 'Apartment/unit number must be 30 characters or fewer',
      });
    }

    if (trimmedVehicle && !VEHICLE_REGEX.test(trimmedVehicle)) {
      return res.status(400).json({
        success: false,
        message: 'Vehicle number must be 3-20 alphanumeric characters',
      });
    }

    if (trimmedNotes.length > 300) {
      return res.status(400).json({
        success: false,
        message: 'Notes must be 300 characters or fewer',
      });
    }

    let resolvedExpectedAt = new Date();
    if (expectedAt !== undefined && expectedAt !== null && expectedAt !== '') {
      const parsedDate = new Date(expectedAt);
      if (Number.isNaN(parsedDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid expected arrival date and time',
        });
      }
      if (parsedDate.getTime() < Date.now() - 15 * 60 * 1000) {
        return res.status(400).json({
          success: false,
          message: 'Expected arrival time cannot be in the past',
        });
      }
      resolvedExpectedAt = parsedDate;
    }

    const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);
    const duplicate = await VisitorLog.findOne({
      visitorPhone: trimmedPhone,
      unitNumber: resolvedUnit,
      status: { $in: ['pending', 'approved', 'checked_in'] },
      createdAt: { $gte: twelveHoursAgo },
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `An active visitor pass (${duplicate.passCode}) already exists for this phone number and apartment`,
      });
    }

    const isResident = req.user.role === 'resident';
    let hostResident = isResident ? req.user._id : null;
    let resolvedHostName = trimmedHostName || (isResident ? req.user.name : '');

    if (!hostResident) {
      const residentMatch = await User.findOne({ unitNumber: resolvedUnit, role: 'resident' });
      if (residentMatch) {
        hostResident = residentMatch._id;
        if (!resolvedHostName) {
          resolvedHostName = residentMatch.name;
        }
      }
    }

    const passCode = await createUniquePassCode();
    const entryType = isResident ? 'pre_approved' : 'walk_in';
    const initialStatus = isResident ? 'approved' : 'pending';

    const visitor = new VisitorLog({
      visitorName: trimmedName,
      visitorPhone: trimmedPhone,
      purpose,
      vehicleNumber: trimmedVehicle,
      unitNumber: resolvedUnit,
      hostResident,
      hostName: resolvedHostName,
      loggedBy: req.user._id,
      passCode,
      entryType,
      status: initialStatus,
      notes: trimmedNotes,
      expectedAt: resolvedExpectedAt,
    });

    let qrInfo = null;
    if (initialStatus === 'approved') {
      qrInfo = issueQrForVisitor(visitor);
    }

    await visitor.save();
    if (req.user.role === 'guard') {
      await recordGuardActivity({
        guardId: req.user._id,
        action: 'walk_in_logged',
        details: `Logged walk-in ${visitor.visitorName} for unit ${visitor.unitNumber}`,
        gateLocation: req.user.assignedGate || 'Main Gate',
        visitorLog: visitor._id,
      });
    }
    if (initialStatus === 'pending' && hostResident) {
      await dispatchNotification({
        recipientIds: [hostResident],
        type: 'visitor_approval',
        title: `Visitor Approval Needed: ${visitor.visitorName}`,
        message: `${visitor.visitorName} (${visitor.purpose}) is waiting at the gate for unit ${visitor.unitNumber}.`,
        dedupKey: `visitor_approval:${visitor._id}`,
        metadata: { resourceType: 'VisitorLog', resourceId: String(visitor._id) },
      });
    }
    const populated = await visitor.populate('hostResident', 'name unitNumber block');
    res.status(201).json({
      success: true,
      data: populated,
      ...(qrInfo ? { qrPass: qrInfo } : {}),
    });
  } catch (err) {
    next(err);
  }
}

async function generateQrPass(req, res, next) {
  try {
    const visitor = await VisitorLog.findById(req.params.id);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor log not found' });
    }

    if (req.user.role === 'resident') {
      const ownsRecord =
        (visitor.hostResident && visitor.hostResident.equals(req.user._id)) ||
        (req.user.unitNumber && visitor.unitNumber === req.user.unitNumber);
      if (!ownsRecord) {
        return res.status(403).json({
          success: false,
          message: 'You can only generate QR passes for your own unit',
        });
      }
    }

    if (visitor.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `QR pass can only be generated for approved visitors (current status: '${visitor.status}')`,
      });
    }

    const qrInfo = issueQrForVisitor(visitor);
    await visitor.save();

    res.json({
      success: true,
      data: {
        visitorId: visitor._id,
        passCode: visitor.passCode,
        ...qrInfo,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function verifyPassCode(req, res, next) {
  try {
    if (req.user.role === 'guard' && req.user.guardPermissions?.canVerifyPasses === false) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to verify visitor passes',
      });
    }

    const { passCode, qrToken, autoCheckIn = true } = req.body || {};
    const extractedToken = extractQrToken(qrToken);

    if (!passCode && !extractedToken) {
      return res.status(400).json({
        success: false,
        message: 'passCode or qrToken is required',
      });
    }

    let visitor = null;
    if (extractedToken) {
      visitor = await VisitorLog.findOne({
        qrTokenHash: hashToken(extractedToken),
      })
        .select('+qrTokenHash')
        .populate('hostResident', 'name unitNumber block');
    } else {
      visitor = await VisitorLog.findOne({
        passCode: String(passCode).toUpperCase().trim(),
      })
        .select('+qrTokenHash')
        .populate('hostResident', 'name unitNumber block');
    }

    if (!visitor) {
      return res.status(404).json({
        success: false,
        message: 'Invalid or already used visitor pass',
      });
    }

    if (['checked_in', 'checked_out', 'denied', 'expired'].includes(visitor.status)) {
      return res.status(400).json({
        success: false,
        message: `Pass cannot be used because status is '${visitor.status}'`,
      });
    }

    if (visitor.qrExpiresAt && new Date(visitor.qrExpiresAt).getTime() < Date.now()) {
      visitor.status = 'expired';
      visitor.qrTokenHash = null;
      await visitor.save();
      return res.status(400).json({
        success: false,
        message: 'Visitor pass has expired',
      });
    }

    if (visitor.status !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `Pass is '${visitor.status}' and must be approved before check-in`,
      });
    }

    if (autoCheckIn) {
      visitor.status = 'checked_in';
      visitor.checkInAt = new Date();
      visitor.verifiedBy = req.user._id;
      visitor.verifiedAt = new Date();
      // Single-use QR token: invalidate after successful verification
      visitor.qrTokenHash = null;
      await visitor.save();

      if (req.user.role === 'guard') {
        await recordGuardActivity({
          guardId: req.user._id,
          action: 'pass_verified',
          details: `Verified pass ${visitor.passCode} for ${visitor.visitorName} (${visitor.unitNumber})`,
          gateLocation: req.user.assignedGate || 'Main Gate',
          visitorLog: visitor._id,
        });
      }
      if (visitor.hostResident) {
        await dispatchNotification({
          recipientIds: [visitor.hostResident._id || visitor.hostResident],
          type: 'visitor_arrival',
          title: `Visitor Arrived: ${visitor.visitorName}`,
          message: `${visitor.visitorName} checked in for unit ${visitor.unitNumber}.`,
          dedupKey: `visitor_arrival:${visitor._id}`,
          metadata: { resourceType: 'VisitorLog', resourceId: String(visitor._id) },
        });
      }
    }

    const sanitized = visitor.toObject();
    delete sanitized.qrTokenHash;
    res.json({ success: true, data: sanitized });
  } catch (err) {
    next(err);
  }
}

async function updateVisitorStatus(req, res, next) {
  try {
    if (
      req.user.role === 'guard' &&
      ['checked_in', 'checked_out'].includes(req.body?.status) &&
      req.user.guardPermissions?.canCheckInOut === false
    ) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to check visitors in or out',
      });
    }

    const { status, expectedUpdatedAt } = req.body;
    const validStatuses = ['approved', 'checked_in', 'checked_out', 'denied', 'expired'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid visitor status' });
    }

    const visitor = await VisitorLog.findById(req.params.id);
    if (!visitor) {
      return res.status(404).json({ success: false, message: 'Visitor log not found' });
    }

    if (expectedUpdatedAt) {
      const clientTs = new Date(expectedUpdatedAt).getTime();
      const serverTs = new Date(visitor.updatedAt).getTime();
      if (!Number.isNaN(clientTs) && serverTs > clientTs) {
        return res.status(409).json({
          success: false,
          message: `Sync conflict: visitor status was already updated to '${visitor.status}' on the server`,
          serverRecord: visitor,
        });
      }
    }

    if (req.user.role === 'resident') {
      const ownsRecord =
        (visitor.hostResident && visitor.hostResident.equals(req.user._id)) ||
        (req.user.unitNumber && visitor.unitNumber === req.user.unitNumber);
      if (!ownsRecord || !['approved', 'denied'].includes(status)) {
        return res.status(403).json({
          success: false,
          message: 'Residents can only approve or deny visitors for their own unit',
        });
      }
    }

    visitor.status = status;
    if (status === 'checked_in' && !visitor.checkInAt) {
      visitor.checkInAt = new Date();
    }
    if (status === 'checked_out') {
      visitor.checkOutAt = new Date();
    }

    await visitor.save();
    if (req.user.role === 'guard' && ['checked_in', 'checked_out'].includes(status)) {
      await recordGuardActivity({
        guardId: req.user._id,
        action: status === 'checked_in' ? 'visitor_checked_in' : 'visitor_checked_out',
        details: `${status === 'checked_in' ? 'Checked in' : 'Checked out'} ${visitor.visitorName} (${visitor.unitNumber})`,
        gateLocation: req.user.assignedGate || 'Main Gate',
        visitorLog: visitor._id,
      });
    }
    if (visitor.hostResident && ['checked_in', 'checked_out'].includes(status)) {
      const isArrival = status === 'checked_in';
      await dispatchNotification({
        recipientIds: [visitor.hostResident],
        type: isArrival ? 'visitor_arrival' : 'visitor_departure',
        title: isArrival
          ? `Visitor Arrived: ${visitor.visitorName}`
          : `Visitor Departed: ${visitor.visitorName}`,
        message: `${visitor.visitorName} ${isArrival ? 'checked in at' : 'checked out from'} unit ${visitor.unitNumber}.`,
        dedupKey: `${isArrival ? 'visitor_arrival' : 'visitor_departure'}:${visitor._id}`,
        metadata: { resourceType: 'VisitorLog', resourceId: String(visitor._id) },
      });
    }
    res.json({ success: true, data: visitor });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listVisitors,
  getVisitorStats,
  createVisitor,
  generateQrPass,
  verifyPassCode,
  updateVisitorStatus,
};
