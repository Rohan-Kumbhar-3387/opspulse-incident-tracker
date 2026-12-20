const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  constructor(message, { status = 500, code = 'API_ERROR', details = [] } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

/**
 * Performs an HTTP JSON request against the OpsPulse API and unwraps `{ success, data }`.
 */
export async function apiRequest(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new ApiError('Unable to reach OpsPulse API server. Ensure the backend is running.', {
      status: 0,
      code: 'NETWORK_ERROR',
    });
  }

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    throw new ApiError('Received invalid JSON response from server', {
      status: response.status,
      code: 'INVALID_RESPONSE',
    });
  }

  if (!response.ok || !payload?.success) {
    const err = payload?.error || {};
    throw new ApiError(err.message || `Request failed with status ${response.status}`, {
      status: response.status,
      code: err.code || 'API_ERROR',
      details: Array.isArray(err.details) ? err.details : [],
    });
  }

  return payload;
}

export function buildQueryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const str = search.toString();
  return str ? `?${str}` : '';
}
