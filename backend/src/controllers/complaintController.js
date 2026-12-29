const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const User = require('../models/User');
const { generatePassCode } = require('../utils/passCode');

const VALID_TYPES = ['complaint', 'feedback'];
const VALID_CATEGORIES = [
  'maintenance',
  'security',
  'noise',
  'parking',
  'cleanliness',
  'billing',
  'suggestion',
  'other',
];
const VALID_STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const IMAGE_URL_REGEX = /^(https?:\/\/.+|data:image\/(png|jpeg|jpg|webp);base64,.+)$/i;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function createUniqueReference() {
  for (let i = 0; i < 5; i += 1) {
    const candidate = `CMP-${generatePassCode(6)}`;
    const exists = await Complaint.exists({ referenceNumber: candidate });
    if (!exists) return candidate;
  }
  return `CMP-${Date.now().toString().slice(-6)}`;
}

async function createComplaint(req, res, next) {
  try {
    const {
      type = 'complaint',
      title,
      description,
      category = 'maintenance',
      imageUrl = '',
    } = req.body || {};

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedDesc = typeof description === 'string' ? description.trim() : '';

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ success: false, message: 'Type must be complaint or feedback' });
    }
    if (trimmedTitle.length < 3 || trimmedTitle.length > 140) {
      return res.status(400).json({
        success: false,
        message: 'Title must be between 3 and 140 characters',
      });
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Description must be between 5 and 2000 characters',
      });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint category' });
    }

    let resolvedImageUrl = '';
    if (req.file) {
      resolvedImageUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else if (typeof imageUrl === 'string' && imageUrl.trim()) {
      if (!IMAGE_URL_REGEX.test(imageUrl.trim())) {
        return res.status(400).json({
          success: false,
          message: 'Image must be a valid http(s) URL or PNG/JPEG/WEBP data URI',
        });
      }
      resolvedImageUrl = imageUrl.trim();
    }

    const referenceNumber = await createUniqueReference();
    const complaint = await Complaint.create({
      referenceNumber,
      type,
      title: trimmedTitle,
      description: trimmedDesc,
      category,
      imageUrl: resolvedImageUrl,
      unitNumber: req.user.unitNumber || '',
      submittedBy: req.user._id,
      timeline: [
        {
          action: 'submitted',
          actor: req.user._id,
          actorName: req.user.name,
          note: `${type === 'feedback' ? 'Feedback' : 'Complaint'} submitted (${category})`,
          timestamp: new Date(),
        },
      ],
    });

    const populated = await complaint.populate('submittedBy', 'name role unitNumber');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function listComplaints(req, res, next) {
  try {
    const { status = 'all', category = 'all', type = 'all', search = '' } = req.query;
    const andConditions = [];

    if (req.user.role !== 'admin') {
      andConditions.push({ submittedBy: req.user._id });
    }
    if (status && status !== 'all') {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }
      andConditions.push({ status });
    }
    if (category && category !== 'all') {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid category filter' });
      }
      andConditions.push({ category });
    }
    if (type && type !== 'all') {
      if (!VALID_TYPES.includes(type)) {
        return res.status(400).json({ success: false, message: 'Invalid type filter' });
      }
      andConditions.push({ type });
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
    const complaints = await Complaint.find(filter)
      .populate('submittedBy', 'name role unitNumber')
      .populate('assignedTo', 'name role')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: complaints.length, data: complaints });
  } catch (err) {
    next(err);
  }
}

async function manageComplaint(req, res, next) {
  try {
    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    const { status, assignedTo, adminResponse } = req.body || {};

    if (assignedTo !== undefined && assignedTo !== null && assignedTo !== '') {
      if (!mongoose.Types.ObjectId.isValid(assignedTo)) {
        return res.status(400).json({ success: false, message: 'Invalid assignee ID' });
      }
      const assignee = await User.findById(assignedTo);
      if (!assignee || !['guard', 'admin'].includes(assignee.role) || !assignee.isActive) {
        return res.status(400).json({
          success: false,
          message: 'Assignee must be an active guard or administrator',
        });
      }
      complaint.assignedTo = assignee._id;
      complaint.timeline.push({
        action: 'assigned',
        actor: req.user._id,
        actorName: req.user.name,
        note: `Assigned to ${assignee.name}`,
        timestamp: new Date(),
      });
    }

    if (typeof adminResponse === 'string' && adminResponse.trim()) {
      if (adminResponse.trim().length > 1000) {
        return res.status(400).json({
          success: false,
          message: 'Admin response must be 1000 characters or fewer',
        });
      }
      complaint.adminResponse = adminResponse.trim();
      complaint.timeline.push({
        action: 'responded',
        actor: req.user._id,
        actorName: req.user.name,
        note: adminResponse.trim(),
        timestamp: new Date(),
      });
    }

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid complaint status' });
      }
      complaint.status = status;
      if (status === 'resolved' && !complaint.resolvedAt) {
        complaint.resolvedAt = new Date();
      }
      complaint.timeline.push({
        action: `status_${status}`,
        actor: req.user._id,
        actorName: req.user.name,
        note: `Status updated to ${status}`,
        timestamp: new Date(),
      });
    }

    await complaint.save();
    const populated = await complaint.populate([
      { path: 'submittedBy', select: 'name role unitNumber' },
      { path: 'assignedTo', select: 'name role' },
    ]);
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = { createComplaint, listComplaints, manageComplaint };
