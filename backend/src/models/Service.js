import mongoose from 'mongoose';
import { ENVIRONMENTS, SERVICE_STATUSES } from '../utils/constants.js';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name cannot exceed 80 characters'],
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    environment: {
      type: String,
      enum: ENVIRONMENTS,
      default: 'production',
      index: true,
    },
    owner: {
      type: String,
      required: [true, 'Owner team or engineer is required'],
      trim: true,
      maxlength: [60, 'Owner cannot exceed 60 characters'],
    },
    status: {
      type: String,
      enum: SERVICE_STATUSES,
      default: 'operational',
      index: true,
    },
    manualMaintenance: {
      type: Boolean,
      default: false,
    },
    uptimeTarget: {
      type: Number,
      default: 99.9,
      min: [50, 'Uptime target must be at least 50%'],
      max: [100, 'Uptime target cannot exceed 100%'],
    },
    endpointUrl: {
      type: String,
      trim: true,
      default: '',
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Description cannot exceed 400 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

export const Service = mongoose.model('Service', serviceSchema);
