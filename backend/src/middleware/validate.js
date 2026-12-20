import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

/**
 * Strips empty-string query values so optional filters like `?status=` are treated as omitted.
 */
function sanitizeQuery(query) {
  const cleaned = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== '' && value !== undefined && value !== null) {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * Validates req.body or req.query against a Zod schema and stores parsed output on req.validated.
 *
 * @param {'body' | 'query'} source
 * @param {import('zod').ZodSchema} schema
 */
export function validate(source, schema) {
  return (req, _res, next) => {
    const raw = source === 'query' ? sanitizeQuery(req.query) : req.body;
    const result = schema.safeParse(raw);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError('Validation failed', 400, 'VALIDATION_ERROR', details));
    }

    req.validated = req.validated || {};
    req.validated[source] = result.data;
    return next();
  };
}

/**
 * Rejects malformed MongoDB ObjectIds early with a consistent 400 error.
 * @param {string} [paramName='id']
 */
export function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return next(new AppError(`Invalid ${paramName} format`, 400, 'INVALID_ID'));
    }
    return next();
  };
}
