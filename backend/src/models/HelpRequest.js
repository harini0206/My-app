const mongoose = require('mongoose');

const helpResponseSchema = new mongoose.Schema(
  {
    responder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    responderName: {
      type: String,
      required: true,
      trim: true,
    },
    unitNumber: {
      type: String,
      trim: true,
      default: '',
    },
    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const helpRequestSchema = new mongoose.Schema(
  {
    referenceNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    kind: {
      type: String,
      enum: ['request', 'offer'],
      default: 'request',
    },
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: 3,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: 5,
      maxlength: 1500,
    },
    category: {
      type: String,
      enum: [
        'errands',
        'elderly_care',
        'pet_care',
        'tutoring',
        'tools_lending',
        'medical_aid',
        'transport',
        'other',
      ],
      default: 'errands',
    },
    unitNumber: {
      type: String,
      required: [true, 'Apartment/unit reference is required'],
      trim: true,
      maxlength: 30,
    },
    availability: {
      type: String,
      trim: true,
      maxlength: 120,
      default: 'Flexible',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'completed', 'cancelled'],
      default: 'open',
    },
    responses: {
      type: [helpResponseSchema],
      default: [],
    },
  },
  { timestamps: true }
);

helpRequestSchema.index({ status: 1, createdAt: -1 });
helpRequestSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('HelpRequest', helpRequestSchema);
