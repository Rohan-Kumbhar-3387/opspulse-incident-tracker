import { z } from 'zod';
import {
  ENVIRONMENTS,
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
} from '../utils/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createIncidentSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(4, 'Title must be at least 4 characters')
    .max(140, 'Title cannot exceed 140 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(2000, 'Description cannot exceed 2000 characters'),
  serviceId: z
    .string({ required_error: 'Service ID is required' })
    .regex(objectIdRegex, 'Invalid service ID format'),
  severity: z.enum(INCIDENT_SEVERITIES).default('P2'),
  assignee: z.string().trim().max(60).default('Unassigned'),
  reportedBy: z.string().trim().max(60).default('On-Call Monitor'),
  note: z.string().trim().max(500).optional(),
});

export const updateIncidentSchema = z
  .object({
    title: z.string().trim().min(4).max(140).optional(),
    description: z.string().trim().min(10).max(2000).optional(),
    serviceId: z.string().regex(objectIdRegex, 'Invalid service ID format').optional(),
    severity: z.enum(INCIDENT_SEVERITIES).optional(),
    assignee: z.string().trim().min(1).max(60).optional(),
    rootCause: z.string().trim().max(1000).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const transitionStatusSchema = z.object({
  status: z.enum(INCIDENT_STATUSES),
  note: z
    .string()
    .trim()
    .min(3, 'Transition note must be at least 3 characters')
    .max(500, 'Transition note cannot exceed 500 characters')
    .optional(),
  actor: z.string().trim().min(1).max(60).default('Engineer'),
  rootCause: z.string().trim().max(1000).optional(),
});

export const addNoteSchema = z.object({
  note: z
    .string({ required_error: 'Note is required' })
    .trim()
    .min(3, 'Note must be at least 3 characters')
    .max(500, 'Note cannot exceed 500 characters'),
  actor: z.string().trim().min(1).max(60).default('Engineer'),
});

export const listIncidentsQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  severity: z.enum(INCIDENT_SEVERITIES).optional(),
  status: z.enum(INCIDENT_STATUSES).optional(),
  serviceId: z.string().regex(objectIdRegex, 'Invalid service ID filter').optional(),
  environment: z.enum(ENVIRONMENTS).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});
