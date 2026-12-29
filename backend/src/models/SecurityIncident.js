const mongoose = require('mongoose');

const auditEntrySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    actorName: { type: String, required: true },
    note: { type: String, default: '' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const securityIncidentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: 5,
      maxlength: 1000,
    },
    category: {
      type: String,
      enum: [
        'unauthorized_entry',
        'parking_violation',
        'property_damage',
        'noise_disturbance',
        'suspicious_activity',
        'safety_hazard',
        'other',
      ],
      default: 'suspicious_activity',
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    location: {
      type: String,
      trim: true,
      maxlength: 80,
      default: 'Main Gate',
    },
    photoUrl: {
      type: String,
      trim: true,
      default: '',
    },
    visitorRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'VisitorLog',
      default: null,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'investigating', 'resolved', 'dismissed'],
      default: 'open',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    incidentAt: {
      type: Date,
      default: Date.now,
    },
    auditTrail: {
      type: [auditEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

securityIncidentSchema.index({ status: 1, createdAt: -1 });
securityIncidentSchema.index({ reportedBy: 1, createdAt: -1 });

module.exports = mongoose.model('SecurityIncident', securityIncidentSchema);
