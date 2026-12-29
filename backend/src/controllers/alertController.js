const Alert = require('../models/Alert');

async function listAlerts(req, res, next) {
  try {
    const { status } = req.query;
    const filter = status && status !== 'all' ? { status } : {};
    const alerts = await Alert.find(filter)
      .populate('reportedBy', 'name role')
      .populate('resolvedBy', 'name role')
      .sort({ createdAt: -1 });
    res.json({ success: true, count: alerts.length, data: alerts });
  } catch (err) {
    next(err);
  }
}

async function createAlert(req, res, next) {
  try {
    const { title, description, severity, gateLocation } = req.body;
    if (!title || !description) {
      return res.status(400).json({ success: false, message: 'Title and description are required' });
    }

    const alert = await Alert.create({
      title,
      description,
      severity: severity || 'medium',
      gateLocation: gateLocation || 'Main Gate',
      reportedBy: req.user._id,
    });

    const populated = await alert.populate('reportedBy', 'name role');
    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    next(err);
  }
}

async function resolveAlert(req, res, next) {
  try {
    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found' });
    }

    alert.status = 'resolved';
    alert.resolvedBy = req.user._id;
    alert.resolvedAt = new Date();
    await alert.save();

    res.json({ success: true, data: alert });
  } catch (err) {
    next(err);
  }
}

module.exports = { listAlerts, createAlert, resolveAlert };
