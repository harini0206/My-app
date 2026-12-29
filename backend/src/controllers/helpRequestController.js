const HelpRequest = require('../models/HelpRequest');
const { generatePassCode } = require('../utils/passCode');

const VALID_KINDS = ['request', 'offer'];
const VALID_CATEGORIES = [
  'errands',
  'elderly_care',
  'pet_care',
  'tutoring',
  'tools_lending',
  'medical_aid',
  'transport',
  'other',
];
const VALID_STATUSES = ['open', 'in_progress', 'completed', 'cancelled'];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createUniqueReference() {
  for (let i = 0; i < 5; i += 1) {
    const candidate = `HLP-${generatePassCode(6)}`;
    const exists = await HelpRequest.exists({ referenceNumber: candidate });
    if (!exists) return candidate;
  }
  return `HLP-${Date.now().toString().slice(-6)}`;
}

async function createHelpRequest(req, res, next) {
  try {
    const {
      kind = 'request',
      title,
      description,
      category = 'errands',
      unitNumber,
      availability = 'Flexible',
    } = req.body || {};

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedDesc = typeof description === 'string' ? description.trim() : '';
    const resolvedUnit =
      typeof unitNumber === 'string' && unitNumber.trim()
        ? unitNumber.trim()
        : (req.user.unitNumber || '').trim();
    const trimmedAvailability =
      typeof availability === 'string' && availability.trim()
        ? availability.trim()
        : 'Flexible';

    if (!VALID_KINDS.includes(kind)) {
      return res.status(400).json({ success: false, message: 'Kind must be request or offer' });
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 140) {
      return res.status(400).json({
        success: false,
        message: 'Title must be between 3 and 140 characters',
      });
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 1500) {
      return res.status(400).json({
        success: false,
        message: 'Description must be between 5 and 1500 characters',
      });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid help request category' });
    }
    if (!resolvedUnit || resolvedUnit.length > 30) {
      return res.status(400).json({
        success: false,
        message: 'Apartment/unit reference is required (max 30 characters)',
      });
    }
    if (trimmedAvailability.length > 120) {
      return res.status(400).json({
        success: false,
        message: 'Availability must be 120 characters or fewer',
      });
    }

    const referenceNumber = await createUniqueReference();
    const helpRequest = await HelpRequest.create({
      referenceNumber,
      kind,
      title: trimmedTitle,
      description: trimmedDesc,
      category,
      unitNumber: resolvedUnit,
      availability: trimmedAvailability,
      createdBy: req.user._id,
    });

    // Privacy-safe populate: only name and unitNumber (no email/phone)
    const populated = await helpRequest.populate('createdBy', 'name unitNumber');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function listHelpRequests(req, res, next) {
  try {
    const { kind = 'all', category = 'all', status = 'all', search = '' } = req.query;
    const andConditions = [];

    if (kind && kind !== 'all') {
      if (!VALID_KINDS.includes(kind)) {
        return res.status(400).json({ success: false, message: 'Invalid kind filter' });
      }
      andConditions.push({ kind });
    }
    if (category && category !== 'all') {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid category filter' });
      }
      andConditions.push({ category });
    }
    if (status && status !== 'all') {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }
      andConditions.push({ status });
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({
        $or: [
          { referenceNumber: regex },
          { title: regex },
          { description: regex },
          { unitNumber: regex },
        ],
      });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};
    const items = await HelpRequest.find(filter)
      .populate('createdBy', 'name unitNumber')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
}

async function respondToHelpRequest(req, res, next) {
  try {
    const { message } = req.body || {};
    const trimmedMsg = typeof message === 'string' ? message.trim() : '';
    if (trimmedMsg.length < 2 || trimmedMsg.length > 500) {
      return res.status(400).json({
        success: false,
        message: 'Response message must be between 2 and 500 characters',
      });
    }

    const helpRequest = await HelpRequest.findById(req.params.id);
    if (!helpRequest) {
      return res.status(404).json({ success: false, message: 'Help request not found' });
    }

    if (['completed', 'cancelled'].includes(helpRequest.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot respond to a request that is '${helpRequest.status}'`,
      });
    }

    helpRequest.responses.push({
      responder: req.user._id,
      responderName: req.user.name,
      unitNumber: req.user.unitNumber || '',
      message: trimmedMsg,
      createdAt: new Date(),
    });

    if (helpRequest.status === 'open') {
      helpRequest.status = 'in_progress';
    }

    await helpRequest.save();
    const populated = await helpRequest.populate('createdBy', 'name unitNumber');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function updateHelpRequestStatus(req, res, next) {
  try {
    const { status } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid help request status' });
    }

    const helpRequest = await HelpRequest.findById(req.params.id);
    if (!helpRequest) {
      return res.status(404).json({ success: false, message: 'Help request not found' });
    }

    const isOwner = helpRequest.createdBy.equals(req.user._id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only the request creator or an administrator can update status',
      });
    }

    helpRequest.status = status;
    await helpRequest.save();
    const populated = await helpRequest.populate('createdBy', 'name unitNumber');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createHelpRequest,
  listHelpRequests,
  respondToHelpRequest,
  updateHelpRequestStatus,
};
