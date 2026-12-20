import { z } from 'zod';
import { ENVIRONMENTS, SERVICE_STATUSES } from '../utils/constants.js';

const optionalUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || /^https?:\/\/.+/.test(val),
    'Endpoint URL must start with http:// or https://'
  );

export const createServiceSchema = z.object({
  name: z
    .string({ required_error: 'Service name is required' })
    .trim()
    .min(2, 'Service name must be at least 2 characters')
    .max(80, 'Service name cannot exceed 80 characters'),
  environment: z.enum(ENVIRONMENTS).default('production'),
  owner: z
    .string({ required_error: 'Owner is required' })
    .trim()
    .min(2, 'Owner must be at least 2 characters')
    .max(60, 'Owner cannot exceed 60 characters'),
  uptimeTarget: z.coerce
    .number()
    .min(50, 'Uptime target must be between 50 and 100')
    .max(100, 'Uptime target must be between 50 and 100')
    .default(99.9),
  endpointUrl: optionalUrlSchema.default(''),
  description: z.string().trim().max(400).default(''),
  manualMaintenance: z.boolean().default(false),
});

export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    environment: z.enum(ENVIRONMENTS).optional(),
    owner: z.string().trim().min(2).max(60).optional(),
    uptimeTarget: z.coerce.number().min(50).max(100).optional(),
    endpointUrl: optionalUrlSchema.optional(),
    description: z.string().trim().max(400).optional(),
    manualMaintenance: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const listServicesQuerySchema = z.object({
  environment: z.enum(ENVIRONMENTS).optional(),
  status: z.enum(SERVICE_STATUSES).optional(),
  search: z.string().trim().max(80).optional(),
});
