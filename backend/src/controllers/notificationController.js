const Notification = require('../models/Notification');
const User = require('../models/User');
const { sanitizeUser } = require('../utils/sanitizeUser');
const { retryNotificationDelivery } = require('../services/notificationService');

async function listNotifications(req, res, next) {
  try {
    const { unreadOnly } = req.query;
    const filter = { recipient: req.user._id };
    if (unreadOnly === 'true') {
      filter.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(filter).sort({ createdAt: -1 }).limit(50),
      Notification.countDocuments({ recipient: req.user._id, isRead: false }),
    ]);

    res.json({
      success: true,
      count: notifications.length,
      unreadCount,
      data: notifications,
    });
  } catch (err) {
    next(err);
  }
}

async function getUnreadCount(req, res, next) {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });
    res.json({ success: true, unreadCount });
  } catch (err) {
    next(err);
  }
}

async function markAsRead(req, res, next) {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    if (!notification.recipient.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to access this notification',
      });
    }

    if (!notification.isRead) {
      notification.isRead = true;
      notification.readAt = new Date();
      await notification.save();
    }

    res.json({ success: true, data: notification });
  } catch (err) {
    next(err);
  }
}

async function markAllAsRead(req, res, next) {
  try {
    const result = await Notification.updateMany(
      { recipient: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );
    res.json({
      success: true,
      modifiedCount: result.modifiedCount,
      unreadCount: 0,
    });
  } catch (err) {
    next(err);
  }
}

async function retryNotification(req, res, next) {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }
    if (!notification.recipient.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You do not have permission to retry this notification',
      });
    }

    const recipient = await User.findById(notification.recipient);
    if (!recipient) {
      return res.status(404).json({ success: false, message: 'Recipient user not found' });
    }

    const updated = await retryNotificationDelivery(notification, recipient);
    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function updatePreferences(req, res, next) {
  try {
    const allowedKeys = [
      'inApp',
      'email',
      'push',
      'visitorUpdates',
      'emergencyAlerts',
      'securityIncidents',
    ];
    const updates = req.body || {};

    for (const key of allowedKeys) {
      if (updates[key] !== undefined && typeof updates[key] !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: `Preference '${key}' must be a boolean`,
        });
      }
    }

    const user = await User.findById(req.user._id);
    const current = user.notificationPreferences || {};

    for (const key of allowedKeys) {
      if (typeof updates[key] === 'boolean') {
        current[key] = updates[key];
      }
    }
    user.notificationPreferences = current;

    if (typeof updates.pushToken === 'string') {
      user.pushToken = updates.pushToken.trim();
    }

    await user.save();
    res.json({
      success: true,
      message: 'Notification preferences updated',
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  retryNotification,
  updatePreferences,
};
