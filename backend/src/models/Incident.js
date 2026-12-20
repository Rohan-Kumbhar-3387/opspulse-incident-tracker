import mongoose from 'mongoose';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../utils/constants.js';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 1000 },
  },
  { versionKey: false }
);

const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    actor: {
      type: String,
      default: 'System',
      trim: true,
      maxlength: 60,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentCode: {
      type: String,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Incident title must be at least 4 characters'],
      maxlength: [140, 'Incident title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Affected service is required'],
      index: true,
    },
    severity: {
      type: String,
      enum: INCIDENT_SEVERITIES,
      default: 'P2',
      index: true,
    },
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      default: 'open',
      index: true,
    },
    assignee: {
      type: String,
      trim: true,
      default: 'Unassigned',
      maxlength: [60, 'Assignee cannot exceed 60 characters'],
    },
    reportedBy: {
      type: String,
      trim: true,
      default: 'On-Call Monitor',
      maxlength: [60, 'Reporter cannot exceed 60 characters'],
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
      maxlength: [1000, 'Root cause cannot exceed 1000 characters'],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

incidentSchema.index({ createdAt: -1 });

incidentSchema.pre('validate', async function assignIncidentCode(next) {
  if (this.isNew && !this.incidentCode) {
    try {
      const counter = await Counter.findByIdAndUpdate(
        'incident_code',
        { $inc: { seq: 1 } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
      this.incidentCode = `INC-${counter.seq}`;
    } catch (err) {
      return next(err);
    }
  }
  next();
});

export const Incident = mongoose.model('Incident', incidentSchema);
export { Counter };
