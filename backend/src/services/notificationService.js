const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendMail } = require('./emailService');

let customPushTransport = null;

/**
 * Configure a custom push notification transport (e.g. FCM/APNs or test stub).
 */
function setPushTransport(transport) {
  customPushTransport = transport;
}

function isCategoryEnabled(prefs, type) {
  if (!prefs) return true;
  if (['visitor_approval', 'visitor_arrival', 'visitor_departure'].includes(type)) {
    return prefs.visitorUpdates !== false;
  }
  if (type === 'emergency_alert') {
    return prefs.emergencyAlerts !== false;
  }
  if (type === 'security_incident') {
    return prefs.securityIncidents !== false;
  }
  return true;
}

async function deliverEmailChannel(notification, user) {
  const channel = notification.channels.email;
  channel.attempts += 1;
  try {
    await sendMail({
      to: user.email,
      subject: `[Visora] ${notification.title}`,
      text: `${notification.message}\n\nOpen Visora to view details.`,
      html: `<p><strong>${notification.title}</strong></p><p>${notification.message}</p>`,
    });
    channel.status = 'sent';
    channel.lastError = '';
    channel.sentAt = new Date();
  } catch (err) {
    channel.status = 'failed';
    channel.lastError = err.message || 'Email delivery failed';
  }
}

async function deliverPushChannel(notification, user) {
  const channel = notification.channels.push;
  channel.attempts += 1;
  try {
    if (!customPushTransport) {
      throw new Error('Push notification provider is not configured');
    }
    if (!user.pushToken) {
      throw new Error('User has no registered push device token');
    }
    await customPushTransport.send({
      token: user.pushToken,
      title: notification.title,
      body: notification.message,
      data: notification.metadata || {},
    });
    channel.status = 'sent';
    channel.lastError = '';
    channel.sentAt = new Date();
  } catch (err) {
    channel.status = 'failed';
    channel.lastError = err.message || 'Push delivery failed';
  }
}

/**
 * Create and dispatch notifications to one or more users with deduplication and preference checks.
 */
async function dispatchNotification({
  recipientIds,
  type,
  title,
  message,
  dedupKey = null,
  metadata = {},
}) {
  const uniqueIds = [...new Set((recipientIds || []).map((id) => String(id)).filter(Boolean))];
  if (uniqueIds.length === 0) return [];

  const users = await User.find({ _id: { $in: uniqueIds }, isActive: true });
  const created = [];

  for (const user of users) {
    const prefs = user.notificationPreferences || {};
    if (!isCategoryEnabled(prefs, type)) continue;
    if (prefs.inApp === false && prefs.email === false && prefs.push === false) continue;

    if (dedupKey) {
      const exists = await Notification.exists({ recipient: user._id, dedupKey });
      if (exists) continue;
    }

    const notification = new Notification({
      recipient: user._id,
      type,
      title,
      message,
      dedupKey: dedupKey || null,
      metadata,
      channels: {
        inApp:
          prefs.inApp !== false
            ? { status: 'sent', attempts: 1, sentAt: new Date() }
            : { status: 'skipped', attempts: 0 },
        email: { status: prefs.email ? 'pending' : 'skipped', attempts: 0 },
        push: { status: prefs.push ? 'pending' : 'skipped', attempts: 0 },
      },
    });

    if (prefs.email) {
      await deliverEmailChannel(notification, user);
    }
    if (prefs.push) {
      await deliverPushChannel(notification, user);
    }

    try {
      await notification.save();
      created.push(notification);
    } catch (err) {
      // Ignore duplicate key race condition on dedupKey
      if (err.code !== 11000) throw err;
    }
  }

  return created;
}

async function retryNotificationDelivery(notification, user) {
  const prefs = user.notificationPreferences || {};
  let retried = false;

  if (prefs.email && notification.channels.email.status === 'failed') {
    await deliverEmailChannel(notification, user);
    retried = true;
  }
  if (prefs.push && notification.channels.push.status === 'failed') {
    await deliverPushChannel(notification, user);
    retried = true;
  }

  if (retried) {
    await notification.save();
  }
  return notification;
}

module.exports = {
  setPushTransport,
  dispatchNotification,
  retryNotificationDelivery,
};
