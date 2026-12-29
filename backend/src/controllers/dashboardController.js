const Announcement = require('../models/Announcement');
const Alert = require('../models/Alert');
const VisitorLog = require('../models/VisitorLog');

const VALID_CATEGORIES = ['general', 'maintenance', 'security', 'event', 'billing'];
const VALID_ANN_STATUSES = ['active', 'archived'];
const ATTACHMENT_URL_REGEX = /^(https?:\/\/.+|data:(image\/(png|jpeg|jpg|webp)|application\/pdf);base64,.+)$/i;

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildVisitorScope(user) {
  if (user.role !== 'resident') return {};
  const scope = { $or: [{ hostResident: user._id }] };
  if (user.unitNumber) {
    scope.$or.push({ unitNumber: user.unitNumber });
  }
  return scope;
}

async function getDashboard(req, res, next) {
  try {
    const scope = buildVisitorScope(req.user);
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [
      insideNow,
      pendingCount,
      todayTotal,
      checkedOut,
      pendingApprovals,
      activeVisitors,
      recentActivity,
      announcements,
      alerts,
    ] = await Promise.all([
      VisitorLog.countDocuments({ ...scope, status: 'checked_in' }),
      VisitorLog.countDocuments({ ...scope, status: 'pending' }),
      VisitorLog.countDocuments({ ...scope, createdAt: { $gte: startOfDay } }),
      VisitorLog.countDocuments({ ...scope, status: 'checked_out' }),
      VisitorLog.find({ ...scope, status: 'pending' })
        .populate('hostResident', 'name unitNumber block')
        .sort({ createdAt: -1 })
        .limit(10),
      VisitorLog.find({ ...scope, status: { $in: ['approved', 'checked_in'] } })
        .populate('hostResident', 'name unitNumber block')
        .sort({ updatedAt: -1 })
        .limit(10),
      VisitorLog.find(scope)
        .populate('hostResident', 'name unitNumber block')
        .sort({ updatedAt: -1 })
        .limit(15),
      Announcement.find({ status: 'active' })
        .populate('publishedBy', 'name role')
        .sort({ pinned: -1, publishedAt: -1, createdAt: -1 })
        .limit(10),
      Alert.find({ status: 'active' })
        .populate('reportedBy', 'name role')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    res.json({
      success: true,
      data: {
        role: req.user.role,
        stats: {
          insideNow,
          pendingApproval: pendingCount,
          todayTotal,
          checkedOut,
        },
        pendingApprovals,
        activeVisitors,
        recentActivity,
        announcements,
        alerts,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listAnnouncements(req, res, next) {
  try {
    const { search = '', category = 'all', status } = req.query;
    const andConditions = [];

    if (req.user.role !== 'admin') {
      andConditions.push({ status: 'active' });
    } else if (status && status !== 'all') {
      if (!VALID_ANN_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid announcement status filter' });
      }
      andConditions.push({ status });
    }

    if (category && category !== 'all') {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid announcement category' });
      }
      andConditions.push({ category });
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(escapeRegex(String(search).trim()), 'i');
      andConditions.push({ $or: [{ title: regex }, { body: regex }] });
    }

    const filter = andConditions.length > 0 ? { $and: andConditions } : {};
    const items = await Announcement.find(filter)
      .populate('publishedBy', 'name role')
      .sort({ pinned: -1, publishedAt: -1, createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: items.length, data: items });
  } catch (err) {
    next(err);
  }
}

async function createAnnouncement(req, res, next) {
  try {
    const {
      title,
      body,
      category = 'general',
      status = 'active',
      publishedAt,
      pinned = false,
      attachments,
    } = req.body || {};

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedBody = typeof body === 'string' ? body.trim() : '';

    if (trimmedTitle.length < 3 || trimmedTitle.length > 140) {
      return res.status(400).json({
        success: false,
        message: 'Announcement title must be between 3 and 140 characters',
      });
    }
    if (trimmedBody.length < 5 || trimmedBody.length > 2000) {
      return res.status(400).json({
        success: false,
        message: 'Announcement description must be between 5 and 2000 characters',
      });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid announcement category' });
    }
    if (!VALID_ANN_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid announcement status' });
    }

    let resolvedPublishedAt = new Date();
    if (publishedAt) {
      const parsed = new Date(publishedAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid publishedAt date' });
      }
      resolvedPublishedAt = parsed;
    }

    const resolvedAttachments = [];
    if (req.file) {
      resolvedAttachments.push({
        name: req.file.originalname || 'attachment',
        url: `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`,
        mimeType: req.file.mimetype,
      });
    }

    if (attachments !== undefined) {
      let parsedList = attachments;
      if (typeof attachments === 'string') {
        try {
          parsedList = JSON.parse(attachments);
        } catch (_err) {
          return res.status(400).json({ success: false, message: 'Invalid attachments format' });
        }
      }
      if (!Array.isArray(parsedList)) {
        return res.status(400).json({ success: false, message: 'Attachments must be an array' });
      }
      for (const att of parsedList) {
        if (!att || typeof att.name !== 'string' || typeof att.url !== 'string' || !ATTACHMENT_URL_REGEX.test(att.url.trim())) {
          return res.status(400).json({
            success: false,
            message: 'Each attachment must have a valid name and http(s) or image/PDF data URL',
          });
        }
        resolvedAttachments.push({
          name: att.name.trim(),
          url: att.url.trim(),
          mimeType: typeof att.mimeType === 'string' ? att.mimeType : '',
        });
      }
    }

    const announcement = await Announcement.create({
      title: trimmedTitle,
      body: trimmedBody,
      category,
      status,
      publishedAt: resolvedPublishedAt,
      pinned: pinned === true || pinned === 'true',
      attachments: resolvedAttachments,
      publishedBy: req.user._id,
    });

    const populated = await announcement.populate('publishedBy', 'name role');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function updateAnnouncement(req, res, next) {
  try {
    const announcement = await Announcement.findById(req.params.id);
    if (!announcement) {
      return res.status(404).json({ success: false, message: 'Announcement not found' });
    }

    const { title, body, category, status, pinned } = req.body || {};
    if (title !== undefined) {
      if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 140) {
        return res.status(400).json({ success: false, message: 'Invalid announcement title' });
      }
      announcement.title = title.trim();
    }
    if (body !== undefined) {
      if (typeof body !== 'string' || body.trim().length < 5 || body.trim().length > 2000) {
        return res.status(400).json({ success: false, message: 'Invalid announcement description' });
      }
      announcement.body = body.trim();
    }
    if (category !== undefined) {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid announcement category' });
      }
      announcement.category = category;
    }
    if (status !== undefined) {
      if (!VALID_ANN_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid announcement status' });
      }
      announcement.status = status;
    }
    if (typeof pinned === 'boolean') {
      announcement.pinned = pinned;
    }

    await announcement.save();
    const populated = await announcement.populate('publishedBy', 'name role');
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDashboard, listAnnouncements, createAnnouncement, updateAnnouncement };
