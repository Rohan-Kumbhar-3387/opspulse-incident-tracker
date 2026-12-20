/**
 * Operational error representing expected client or business-rule failures.
 */
export class AppError extends Error {
  /**
   * @param {string} message Human-readable error summary
   * @param {number} statusCode HTTP status code
   * @param {string} code Stable machine-readable error code
   * @param {unknown} [details] Optional structured validation or field errors
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
