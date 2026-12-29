const mongoose = require('mongoose');
const SecurityIncident = require('../models/SecurityIncident');
const VisitorLog = require('../models/VisitorLog');
const User = require('../models/User');
const { dispatchNotification } = require('../services/notificationService');

const VALID_CATEGORIES = [
  'unauthorized_entry',
  'parking_violation',
  'property_damage',
  'noise_disturbance',
  'suspicious_activity',
  'safety_hazard',
  'other',
];
const VALID_SEVERITIES = ['low', 'medium', 'high', 'critical'];
const VALID_STATUSES = ['open', 'investigating', 'resolved', 'dismissed'];
const PHOTO_URL_REGEX = /^(https?:\/\/.+|data:image\/(png|jpeg|jpg|webp);base64,.+)$/i;

async function createIncident(req, res, next) {
  try {
    if (req.user.role === 'guard' && req.user.guardPermissions?.canCreateAlerts === false) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to report security incidents',
      });
    }

    const {
      title,
      description,
      category = 'suspicious_activity',
      severity = 'medium',
      location = 'Main Gate',
      visitorRef,
      photoUrl = '',
      incidentAt,
    } = req.body || {};

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';
    const trimmedDesc = typeof description === 'string' ? description.trim() : '';

    if (trimmedTitle.length < 3 || trimmedTitle.length > 140) {
      return res.status(400).json({
        success: false,
        message: 'Incident title must be between 3 and 140 characters',
      });
    }
    if (trimmedDesc.length < 5 || trimmedDesc.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Incident description must be between 5 and 1000 characters',
      });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ success: false, message: 'Invalid incident category' });
    }
    if (!VALID_SEVERITIES.includes(severity)) {
      return res.status(400).json({ success: false, message: 'Invalid incident severity' });
    }

    let resolvedVisitorRef = null;
    if (visitorRef) {
      if (!mongoose.Types.ObjectId.isValid(visitorRef)) {
        return res.status(400).json({ success: false, message: 'Invalid visitor reference ID' });
      }
      const visitorExists = await VisitorLog.exists({ _id: visitorRef });
      if (!visitorExists) {
        return res.status(404).json({ success: false, message: 'Referenced visitor log not found' });
      }
      resolvedVisitorRef = visitorRef;
    }

    let resolvedPhotoUrl = '';
    if (req.file) {
      resolvedPhotoUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
    } else if (typeof photoUrl === 'string' && photoUrl.trim()) {
      if (!PHOTO_URL_REGEX.test(photoUrl.trim())) {
        return res.status(400).json({
          success: false,
          message: 'Photo must be a valid http(s) URL or PNG/JPEG/WEBP data URI',
        });
      }
      resolvedPhotoUrl = photoUrl.trim();
    }

    let resolvedIncidentAt = new Date();
    if (incidentAt) {
      const parsed = new Date(incidentAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({ success: false, message: 'Invalid incidentAt timestamp' });
      }
      resolvedIncidentAt = parsed;
    }

    const incident = await SecurityIncident.create({
      title: trimmedTitle,
      description: trimmedDesc,
      category,
      severity,
      location: typeof location === 'string' && location.trim() ? location.trim() : 'Main Gate',
      photoUrl: resolvedPhotoUrl,
      visitorRef: resolvedVisitorRef,
      reportedBy: req.user._id,
      incidentAt: resolvedIncidentAt,
      auditTrail: [
        {
          action: 'created',
          actor: req.user._id,
          actorName: req.user.name,
          note: `Incident reported (${category}, ${severity})`,
          timestamp: new Date(),
        },
      ],
    });

    const populated = await incident.populate([
      { path: 'reportedBy', select: 'name role unitNumber' },
      { path: 'visitorRef', select: 'visitorName unitNumber passCode' },
    ]);

    const responders = await User.find({
      role: { $in: ['admin', 'guard'] },
      isActive: true,
      _id: { $ne: req.user._id },
    }).select('_id');

    await dispatchNotification({
      recipientIds: responders.map((r) => r._id),
      type: 'security_incident',
      title: `Security Incident: ${incident.title}`,
      message: `${req.user.name} reported a ${severity} incident at ${incident.location}.`,
      dedupKey: `incident:${incident._id}`,
      metadata: { resourceType: 'SecurityIncident', resourceId: String(incident._id) },
    });

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function listIncidents(req, res, next) {
  try {
    const { status, category, severity } = req.query;
    const filter = {};

    if (req.user.role === 'resident') {
      filter.reportedBy = req.user._id;
    }
    if (status && status !== 'all') {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid status filter' });
      }
      filter.status = status;
    }
    if (category && category !== 'all') {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid category filter' });
      }
      filter.category = category;
    }
    if (severity && severity !== 'all') {
      if (!VALID_SEVERITIES.includes(severity)) {
        return res.status(400).json({ success: false, message: 'Invalid severity filter' });
      }
      filter.severity = severity;
    }

    const incidents = await SecurityIncident.find(filter)
      .populate('reportedBy', 'name role unitNumber')
      .populate('assignedTo', 'name role assignedGate')
      .populate('visitorRef', 'visitorName unitNumber passCode')
      .sort({ createdAt: -1 })
      .limit(50);

    res.json({ success: true, count: incidents.length, data: incidents });
  } catch (err) {
    next(err);
  }
}

async function assignIncident(req, res, next) {
  try {
    const { assigneeId, note = '' } = req.body || {};
    if (!assigneeId || !mongoose.Types.ObjectId.isValid(assigneeId)) {
      return res.status(400).json({ success: false, message: 'Valid assigneeId is required' });
    }

    const assignee = await User.findById(assigneeId);
    if (!assignee || !['guard', 'admin'].includes(assignee.role) || !assignee.isActive) {
      return res.status(400).json({
        success: false,
        message: 'Assignee must be an active guard or administrator',
      });
    }

    const incident = await SecurityIncident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Security incident not found' });
    }

    incident.assignedTo = assignee._id;
    if (incident.status === 'open') {
      incident.status = 'investigating';
    }
    incident.auditTrail.push({
      action: 'assigned',
      actor: req.user._id,
      actorName: req.user.name,
      note: note.trim() || `Assigned to ${assignee.name} (${assignee.role})`,
      timestamp: new Date(),
    });

    await incident.save();
    const populated = await incident.populate([
      { path: 'reportedBy', select: 'name role unitNumber' },
      { path: 'assignedTo', select: 'name role assignedGate' },
      { path: 'visitorRef', select: 'visitorName unitNumber passCode' },
    ]);
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function updateIncidentStatus(req, res, next) {
  try {
    const { status, resolutionNotes = '' } = req.body || {};
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid incident status' });
    }

    const incident = await SecurityIncident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Security incident not found' });
    }

    incident.status = status;
    if (typeof resolutionNotes === 'string' && resolutionNotes.trim()) {
      incident.resolutionNotes = resolutionNotes.trim();
    }
    incident.auditTrail.push({
      action: status === 'resolved' ? 'resolved' : 'status_updated',
      actor: req.user._id,
      actorName: req.user.name,
      note: resolutionNotes.trim() || `Status changed to ${status}`,
      timestamp: new Date(),
    });

    await incident.save();
    const populated = await incident.populate([
      { path: 'reportedBy', select: 'name role unitNumber' },
      { path: 'assignedTo', select: 'name role assignedGate' },
      { path: 'visitorRef', select: 'visitorName unitNumber passCode' },
    ]);
    res.json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createIncident,
  listIncidents,
  assignIncident,
  updateIncidentStatus,
};
