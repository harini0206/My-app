const mongoose = require('mongoose');

const channelDeliverySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['pending', 'sent', 'failed', 'skipped'],
      default: 'skipped',
    },
    attempts: { type: Number, default: 0 },
    lastError: { type: String, default: '' },
    sentAt: { type: Date, default: null },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    type: {
      type: String,
      enum: [
        'visitor_approval',
        'visitor_arrival',
        'visitor_departure',
        'emergency_alert',
        'security_incident',
        'system',
      ],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    dedupKey: {
      type: String,
      trim: true,
      default: null,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
    metadata: {
      resourceType: { type: String, default: '' },
      resourceId: { type: String, default: '' },
    },
    channels: {
      inApp: {
        type: channelDeliverySchema,
        default: () => ({ status: 'sent', attempts: 1, sentAt: new Date() }),
      },
      email: {
        type: channelDeliverySchema,
        default: () => ({ status: 'skipped', attempts: 0 }),
      },
      push: {
        type: channelDeliverySchema,
        default: () => ({ status: 'skipped', attempts: 0 }),
      },
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index(
  { recipient: 1, dedupKey: 1 },
  { unique: true, partialFilterExpression: { dedupKey: { $type: 'string' } } }
);

module.exports = mongoose.model('Notification', notificationSchema);
