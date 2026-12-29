const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    url: { type: String, required: true, trim: true },
    mimeType: { type: String, default: '' },
  },
  { _id: false }
);

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Announcement title is required'],
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    body: {
      type: String,
      required: [true, 'Announcement body is required'],
      trim: true,
      minlength: 5,
      maxlength: 2000,
    },
    category: {
      type: String,
      enum: ['general', 'maintenance', 'security', 'event', 'billing'],
      default: 'general',
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
    },
    publishedAt: {
      type: Date,
      default: Date.now,
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    attachments: {
      type: [attachmentSchema],
      default: [],
    },
    publishedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

announcementSchema.index({ status: 1, pinned: -1, publishedAt: -1 });

module.exports = mongoose.model('Announcement', announcementSchema);
